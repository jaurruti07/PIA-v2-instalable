// Registro de visitas desde el navegador (sitio público). Manda cada evento con un POST al servidor del
// portal (`/api/publico/visitas`, mismo origen), sin esperar la respuesta, sin bloquear ni romper la
// página y sin mostrar errores: si algo falla, el evento se pierde y la página sigue igual.
//
// - Al salir de la página (`pagehide`) se usa navigator.sendBeacon. En la práctica el navegador la pierde
//   a menudo en una navegación completa (verificado con Chrome: la deja en cola y no la envía), así que:
//   a) un clic en un enlace del sitio que va a recargar la página envía la salida en el mismo clic, con la
//      página todavía viva (`salirAntesDeNavegar`), y
//   b) el tiempo medido queda en la pestaña y la vista siguiente lo lleva en `ms_anterior`; el panel lo
//      usa cuando la salida no llegó.
// - La hora, el día (de Guatemala), el identificador del evento y la dirección IP los pone el servidor:
//   el reloj del equipo no cuenta.
// - Identificadores: `visitante` (al azar, en localStorage: distingue visitante nuevo de recurrente) y
//   `sesion` (al azar, en sessionStorage: dura lo que la pestaña). No se usan cookies.
import {
  EVENTOS_MAXIMOS_PAGINA, EVENTOS_MAXIMOS_SESION, MS_MAXIMO, PATRONES, esEventoValido, type EventoNuevo, type OrigenBusqueda, type ResultadoBusqueda, type TipoEvento
} from './esquema';
import {
  campana, claseDispositivo, familiaNavegador, familiaSistema, hostReferente, lengua, medida, rutaLimpia, zonaHoraria
} from './contexto';

/** Dónde se registran (mismo origen). */
const RUTA_VISITAS = '/api/publico/visitas';

/** Datos propios de un evento (además del contexto que agrega el registro). */
export interface DatosEvento {
  placa?: string | undefined;
  resultado?: ResultadoBusqueda | undefined;
  origen?: OrigenBusqueda | undefined;
  detalle?: string | undefined;
}

export interface RegistroVisitas {
  /** Vista de página (al cargar o al cambiar de ruta sin recargar). */
  vista(ruta: string, idioma: string): void;
  /** Cualquier otro evento de la página actual. */
  evento(tipo: Exclude<TipoEvento, 'vista' | 'salida'>, datos?: DatosEvento): void;
  /**
   * Placa del último «Reportar» de esta sesión (si fue hace menos de 30 minutos): los clics en canales
   * de denuncia que vienen después la llevan.
   */
  placaEnSeguimiento(): string | undefined;
  /**
   * La página se va a dejar con una navegación completa (clic en un enlace del sitio que recarga):
   * envía ya la salida, con la página viva. Si la navegación no ocurre, la página sigue registrando
   * eventos y no se envía otra salida por `pagehide`.
   */
  salirAntesDeNavegar(): void;
}

/** Lo que el registro toma del navegador (inyectable para las pruebas). */
export interface EntornoRegistro {
  ahora(): number;
  /** Milisegundos monótonos (performance.now). */
  reloj(): number;
  aleatorio(bytes: number): Uint8Array;
  local: Pick<Storage, 'getItem' | 'setItem'> | null;
  sesion: Pick<Storage, 'getItem' | 'setItem'> | null;
  /** Manda un evento; false (o rechazo) si no se guardó. */
  enviar(cuerpo: string): Promise<boolean>;
  baliza(cuerpo: string): boolean;
  ua: string;
  pantalla: { ancho: number; alto: number };
  ventana: { ancho: number; alto: number };
  tactil: boolean;
  zona: string | undefined;
  lengua: string | undefined;
  referente: string;
  host: string;
  busqueda: string;
  alSalir(f: () => void): void;
  /** La página volvió de la caché de atrás/adelante (bfcache) sin recargarse. */
  alVolver(f: () => void): void;
}

const CLAVE_VISITANTE = 'pia_visitante_v1';
const CLAVE_SESION = 'pia_visitas_sesion_v1';
const MS_SEGUIMIENTO = 30 * 60_000;

interface EstadoSesion {
  id: string;
  n: number;
  /** El visitante se creó en esta sesión (primera visita en este navegador). */
  nuevo: boolean;
  msAnterior?: number | undefined;
  placa?: string | undefined;
  placaTs?: number | undefined;
}

function base64url(b: Uint8Array): string {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function leerJson(alm: EntornoRegistro['sesion'], clave: string): unknown {
  try {
    const t = alm?.getItem(clave);
    return t ? JSON.parse(t) : null;
  } catch {
    return null;
  }
}

function guardar(alm: EntornoRegistro['sesion'], clave: string, valor: string): void {
  try { alm?.setItem(clave, valor); } catch { /* almacenamiento lleno o bloqueado: se sigue sin él */ }
}

/** Registro que no hace nada (fuera del navegador). */
const NULO: RegistroVisitas = Object.freeze({
  vista: () => undefined, evento: () => undefined, placaEnSeguimiento: () => undefined, salirAntesDeNavegar: () => undefined
});

export function crearRegistroVisitas(entorno: EntornoRegistro | null): RegistroVisitas {
  if (!entorno) return NULO;
  const e = entorno;

  let visitante = '';
  let estado: EstadoSesion;
  {
    const v = leerJson(e.local, CLAVE_VISITANTE);
    const s = leerJson(e.sesion, CLAVE_SESION) as Partial<EstadoSesion> | null;
    let creado = false;
    if (typeof v === 'string' && PATRONES.id.test(v)) visitante = v;
    else { visitante = base64url(e.aleatorio(16)); creado = true; guardar(e.local, CLAVE_VISITANTE, JSON.stringify(visitante)); }
    estado = s && typeof s.id === 'string' && PATRONES.id.test(s.id) && typeof s.n === 'number'
      ? { id: s.id, n: s.n, nuevo: s.nuevo === true, msAnterior: s.msAnterior, placa: s.placa, placaTs: s.placaTs }
      : { id: base64url(e.aleatorio(16)), n: 0, nuevo: creado };
  }
  const persistir = () => guardar(e.sesion, CLAVE_SESION, JSON.stringify(estado));

  let pagina: { ruta: string; idioma: string; inicio: number; salidaEnviada?: boolean } | null = null;
  let enviados = 0;
  let fallos = 0;

  const contexto = () => ({
    dispositivo: claseDispositivo(e.ua, e.pantalla.ancho, e.tactil),
    navegador: familiaNavegador(e.ua),
    sistema: familiaSistema(e.ua),
    pantalla: medida(e.pantalla.ancho, e.pantalla.alto),
    ventana: medida(e.ventana.ancho, e.ventana.alto),
    zona_horaria: zonaHoraria(e.zona),
    lengua: lengua(e.lengua)
  });

  function armar(tipo: TipoEvento, extra: Partial<EventoNuevo>): EventoNuevo | null {
    if (!pagina || enviados >= EVENTOS_MAXIMOS_PAGINA || estado.n >= EVENTOS_MAXIMOS_SESION) return null;
    estado.n += 1;
    const ev: EventoNuevo = { tipo, visitante, sesion: estado.id, n: estado.n, ruta: pagina.ruta, idioma: pagina.idioma, ...extra };
    // Sin campos vacíos y nada que el servidor rechazaría.
    for (const k of Object.keys(ev) as (keyof EventoNuevo)[]) if (ev[k] === undefined) delete ev[k];
    persistir();
    if (!esEventoValido(ev, { sinTs: true })) return null;
    enviados += 1;
    return ev;
  }

  // Nunca lanza ni escribe en la consola. Tras 3 eventos fallidos seguidos deja de enviar en esta carga
  // de la página.
  async function enviar(ev: EventoNuevo): Promise<void> {
    if (fallos >= 3) return;
    const guardado = await e.enviar(JSON.stringify(ev)).catch(() => false);
    fallos = guardado ? 0 : fallos + 1;
  }

  function salida(conBaliza: boolean): void {
    if (!pagina) return;
    if (pagina.salidaEnviada) { pagina = null; return; }
    const ms = Math.min(MS_MAXIMO, Math.max(0, Math.round(e.reloj() - pagina.inicio)));
    const ev = armar('salida', { ms });
    estado.msAnterior = ms;
    persistir();
    pagina = null;
    if (!ev) return;
    if (conBaliza) {
      try { e.baliza(JSON.stringify(ev)); } catch { /* sin baliza: se pierde */ }
    } else {
      void enviar(ev);
    }
  }

  e.alSalir(() => salida(true));
  let ultima: { ruta: string; idioma: string } | null = null;

  const registro: RegistroVisitas = {
    vista(ruta, idioma) {
      // La misma página otra vez (efecto repetido de React, re-render): no es otra vista.
      if (pagina?.ruta === rutaLimpia(ruta) && pagina.idioma === idioma) return;
      if (pagina) salida(false);
      pagina = { ruta: rutaLimpia(ruta), idioma, inicio: e.reloj() };
      ultima = { ruta, idioma };
      enviados = 0;
      const primera = estado.n === 0;
      const ev = armar('vista', {
        ...contexto(),
        nuevo: estado.nuevo,
        ms_anterior: estado.msAnterior,
        // Procedencia y campaña solo en la primera página de la sesión (después son pasos internos).
        ...(primera ? { referente: hostReferente(e.referente, e.host), ...campana(e.busqueda) } : {})
      });
      estado.msAnterior = undefined;
      persistir();
      if (ev) void enviar(ev);
    },
    evento(tipo, datos = {}) {
      const ev = armar(tipo, datos);
      if (tipo === 'denuncia' && datos.placa) {
        estado.placa = datos.placa;
        estado.placaTs = e.ahora();
        persistir();
      }
      if (ev) void enviar(ev);
    },
    placaEnSeguimiento() {
      const { placa, placaTs } = estado;
      return placa && typeof placaTs === 'number' && e.ahora() - placaTs < MS_SEGUIMIENTO ? placa : undefined;
    },
    salirAntesDeNavegar() {
      if (!pagina || pagina.salidaEnviada) return;
      const actual = pagina;
      salida(false); // fetch con keepalive: la petición sale ya, antes de que empiece la navegación
      pagina = { ...actual, salidaEnviada: true };
    }
  };
  e.alVolver(() => { if (!pagina && ultima) registro.vista(ultima.ruta, ultima.idioma); });
  return registro;
}

/** Entorno real del navegador; null fuera de él (compilación estática, Node). */
export function entornoNavegador(): EntornoRegistro | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  const almacen = (f: () => Storage): Storage | null => { try { return f(); } catch { return null; } };
  let zona: string | undefined;
  try { zona = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { zona = undefined; }
  return {
    ahora: () => Date.now(),
    reloj: () => performance.now(),
    aleatorio: (n) => crypto.getRandomValues(new Uint8Array(n)),
    local: almacen(() => window.localStorage),
    sesion: almacen(() => window.sessionStorage),
    enviar: async (body) => {
      const r = await fetch(RUTA_VISITAS, {
        method: 'POST', body, headers: { 'Content-Type': 'application/json' },
        keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store'
      });
      return r.ok;
    },
    // Un texto sin Blob viaja como `text/plain`, que el servidor también acepta.
    baliza: (body) => typeof navigator.sendBeacon === 'function' && navigator.sendBeacon(RUTA_VISITAS, body),
    ua: navigator.userAgent,
    pantalla: { ancho: window.screen.width, alto: window.screen.height },
    ventana: { ancho: window.innerWidth, alto: window.innerHeight },
    tactil: navigator.maxTouchPoints > 1,
    zona,
    lengua: navigator.language,
    referente: document.referrer,
    host: window.location.hostname,
    busqueda: window.location.search,
    alSalir: (f) => window.addEventListener('pagehide', f),
    alVolver: (f) => window.addEventListener('pageshow', (ev) => { if (ev.persisted) f(); })
  };
}
