// Resúmenes de la pantalla «Visitas» del panel, calculados en el navegador a partir de los eventos
// de los días elegidos (la base no agrega: solo guarda eventos). Funciones puras.
//
// Definiciones (las mismas que explica la pantalla y docs/auditoria-de-visitas.md):
// - Vista: un evento `vista` (abrir una página o cambiar de página dentro del sitio).
// - Sesión: una pestaña del navegador (identificador en sessionStorage).
// - Visitante: un navegador (identificador en localStorage). No es una persona. Se cuentan TODOS los
//   identificadores distintos de los eventos: si el identificador cambia a mitad de una sesión (se borró
//   el almacenamiento del sitio, modo privado), cuenta como otro visitante, igual que en los datos crudos.
//   Nuevo/volvió y la lista de sesiones usan el identificador con que empezó la sesión.
// - Visitante nuevo: tiene en el rango una sesión marcada como su primera visita en ese navegador.
// - Visitante que volvió: tiene en el rango al menos una sesión NO marcada como primera visita (ya había
//   entrado antes, dentro o fuera del rango). Un visitante que llegó por primera vez y volvió dentro del
//   rango cuenta en los dos grupos; por eso las dos cifras no suman el total de visitantes.
// - Tablas de procedencia y equipos: la procedencia, la campaña, el equipo, el navegador y el sistema
//   son de la SESIÓN (los da su primera vista); cada fila cuenta sus sesiones y las vistas de esas
//   sesiones. El idioma es de cada VISTA (una sesión puede cambiarlo): cuenta vistas y sesiones que
//   vieron alguna página en ese idioma.
// - Tiempo en una página: lo que midió el navegador para esa vista, tomado del evento `salida` que la
//   cierra o, si ese evento no llegó, del `ms_anterior` de la vista siguiente de la misma sesión (el mismo
//   valor, guardado en la pestaña). Cada vista cuenta una sola vez. La última página de una sesión puede
//   quedar sin tiempo: al cerrar la pestaña o salir del sitio el navegador no siempre entrega la salida.
import { construirCsv } from '../csv';
import {
  CAMPOS_EVENTO, ORIGENES_BUSQUEDA, fechaHoraGuatemala, numeroDia, type EventoVisita, type OrigenBusqueda,
  type ResultadoBusqueda
} from './esquema';

/** Evento con su clave y su día (como se leyó de la base). */
export interface EventoLeido extends EventoVisita {
  id: string;
  dia: string;
}

/** Fila de una tabla de vistas: vistas de página y sesiones distintas. */
export interface Cuenta {
  clave: string;
  vistas: number;
  sesiones: number;
}

export interface CuentaPagina extends Cuenta {
  /** Promedio de milisegundos en la página entre las vistas con tiempo medido; null si ninguna lo tiene. */
  msPromedio: number | null;
  /** Vistas con tiempo medido (las demás son, sobre todo, últimas páginas de una sesión). */
  conTiempo: number;
}

/** Fila de la tabla de acciones: veces que ocurrió y sesiones distintas. */
export interface CuentaAccion {
  clave: string;
  veces: number;
  sesiones: number;
}

/** Origen de una búsqueda; «sin_dato» para eventos guardados sin él. */
export type OrigenLeido = OrigenBusqueda | 'sin_dato';

export interface PlacaConsultada {
  placa: string;
  consultas: number;
  sesiones: number;
  encontrada: number;
  noEncontrada: number;
  error: number;
  /** Consultas por origen (escrita, ejemplo, voz, escáner). */
  porOrigen: Partial<Record<OrigenLeido, number>>;
  /** Resultado de la última consulta. */
  ultimoResultado: ResultadoBusqueda;
  ultima: number;
}

export interface PlacaDenunciada {
  placa: string;
  /** Clics en «Reportar» en el resultado de esa placa. */
  clics: number;
  sesiones: number;
  /** Clics en un canal de denuncia (teléfono, correo, formulario) después de «Reportar», en la misma sesión. */
  canales: number;
  /** Clics hacia «Vigilando la Integridad» después de «Reportar», en la misma sesión. */
  vigilando: number;
  /** Resultado de la búsqueda cuando se pulsó «Reportar» (la última vez). */
  resultado: ResultadoBusqueda;
  ultima: number;
}

export interface ResumenSesion {
  sesion: string;
  visitante: string;
  inicio: number;
  fin: number;
  eventos: number;
  paginas: number;
  /** Primera visita de este navegador. */
  nuevo: boolean;
  dispositivo: string;
  referente: string;
  /** «fuente / medio / campaña» de los parámetros utm de la primera vista; '' sin campaña. */
  campana: string;
  placas: string[];
}

export interface ResumenVisitas {
  eventos: number;
  vistas: number;
  sesiones: number;
  visitantes: number;
  /** Visitantes con una sesión de primera visita en el rango. */
  nuevos: number;
  /** Visitantes con al menos una sesión que no es su primera visita. */
  recurrentes: number;
  /** Sesiones de primera visita / sesiones de regreso. */
  sesionesNuevas: number;
  sesionesRegreso: number;
  vistasHoy: number;
  /** Todas las búsquedas, incluidas las de placas de ejemplo. */
  busquedas: number;
  /** Búsquedas hechas pulsando una placa de ejemplo de la página. */
  busquedasEjemplo: number;
  denuncias: number;
  porDia: { dia: string; vistas: number; sesiones: number }[];
  porPagina: CuentaPagina[];
  porReferente: Cuenta[];
  porCampana: Cuenta[];
  porDispositivo: Cuenta[];
  porNavegador: Cuenta[];
  porSistema: Cuenta[];
  porIdioma: Cuenta[];
  porAccion: CuentaAccion[];
  /** Placas consultadas sin contar las búsquedas de ejemplo. */
  placas: PlacaConsultada[];
  /** Placas consultadas contando también las de ejemplo. */
  placasConEjemplos: PlacaConsultada[];
  placasDenunciadas: PlacaDenunciada[];
  sesionesLista: ResumenSesion[];
}

/** Clave de la fila «sin procedencia» (entrada directa, marcador o procedencia no informada). */
export const SIN_PROCEDENCIA = '';

/** Ruta sin el idioma (/es/vehiculos/ → /vehiculos/). */
export function rutaSinIdioma(ruta: string): string {
  const m = /^\/[a-z]{2,3}(\/.*)?$/.exec(ruta);
  return m ? (m[1] ?? '/') : ruta;
}

class Contador {
  private readonly m = new Map<string, { n: number; sesiones: Set<string> }>();
  sumar(clave: string, sesion: string): void {
    const x = this.m.get(clave) ?? { n: 0, sesiones: new Set<string>() };
    x.n += 1;
    x.sesiones.add(sesion);
    this.m.set(clave, x);
  }
  filas(): { clave: string; n: number; sesiones: number }[] {
    return [...this.m].map(([clave, x]) => ({ clave, n: x.n, sesiones: x.sesiones.size }))
      .sort((a, b) => b.n - a.n || b.sesiones - a.sesiones || a.clave.localeCompare(b.clave));
  }
  vistas(): Cuenta[] {
    return this.filas().map(({ clave, n, sesiones }) => ({ clave, vistas: n, sesiones }));
  }
  acciones(): CuentaAccion[] {
    return this.filas().map(({ clave, n, sesiones }) => ({ clave, veces: n, sesiones }));
  }
}

const porOrden = (a: EventoLeido, b: EventoLeido) => a.n - b.n || a.ts - b.ts;

function campanaDe(e: EventoLeido): string {
  return e.utm_fuente || e.utm_medio || e.utm_campana
    ? [e.utm_fuente ?? '—', e.utm_medio ?? '—', e.utm_campana ?? '—'].join(' / ')
    : '';
}

/**
 * Milisegundos de cada vista (por id de evento), según la definición del encabezado: la `salida` que la
 * cierra o el `ms_anterior` de la vista siguiente de la sesión. Vistas sin tiempo no aparecen.
 */
export function tiemposPorVista(eventos: readonly EventoLeido[]): Map<string, number> {
  const porSesion = new Map<string, EventoLeido[]>();
  for (const e of eventos) {
    if (e.tipo !== 'vista' && e.tipo !== 'salida') continue;
    const l = porSesion.get(e.sesion) ?? [];
    l.push(e);
    porSesion.set(e.sesion, l);
  }
  const tiempos = new Map<string, number>();
  for (const lista of porSesion.values()) {
    lista.sort(porOrden);
    for (let i = 0; i < lista.length; i++) {
      const v = lista[i];
      if (v?.tipo !== 'vista') continue;
      let salida: EventoLeido | undefined;
      let siguiente: EventoLeido | undefined;
      for (let j = i + 1; j < lista.length; j++) {
        const x = lista[j];
        if (x?.tipo === 'vista') { siguiente = x; break; }
        if (x?.tipo === 'salida' && x.ruta === v.ruta && !salida) salida = x;
      }
      const ms = typeof salida?.ms === 'number' ? salida.ms : siguiente?.ms_anterior;
      if (typeof ms === 'number') tiempos.set(v.id, ms);
    }
  }
  return tiempos;
}

function placasConsultadas(eventos: readonly EventoLeido[], conEjemplos: boolean): PlacaConsultada[] {
  const placas = new Map<string, PlacaConsultada & { s: Set<string> }>();
  for (const e of eventos) {
    if (e.tipo !== 'busqueda' || !e.placa || !e.resultado) continue;
    if (!conEjemplos && e.origen === 'ejemplo') continue;
    const p = placas.get(e.placa) ?? {
      placa: e.placa, consultas: 0, sesiones: 0, encontrada: 0, noEncontrada: 0, error: 0, porOrigen: {},
      ultimoResultado: e.resultado, ultima: e.ts, s: new Set<string>()
    };
    p.consultas += 1;
    p.s.add(e.sesion);
    if (e.resultado === 'encontrada') p.encontrada += 1; else if (e.resultado === 'no_encontrada') p.noEncontrada += 1; else p.error += 1;
    const origen: OrigenLeido = e.origen && (ORIGENES_BUSQUEDA as readonly string[]).includes(e.origen) ? e.origen : 'sin_dato';
    p.porOrigen[origen] = (p.porOrigen[origen] ?? 0) + 1;
    if (e.ts >= p.ultima) { p.ultimoResultado = e.resultado; p.ultima = e.ts; }
    placas.set(e.placa, p);
  }
  return [...placas.values()].map(({ s, ...p }) => ({ ...p, sesiones: s.size }))
    .sort((a, b) => b.consultas - a.consultas || b.ultima - a.ultima);
}

/** Resumen de todos los eventos dados. `ahora` decide qué es «hoy» (hora de Guatemala). */
export function resumirVisitas(eventos: readonly EventoLeido[], ahora: number): ResumenVisitas {
  const ordenados = [...eventos].sort((a, b) => a.ts - b.ts || a.n - b.n);
  const hoy = `d${numeroDia(ahora)}`;
  const tiempos = tiemposPorVista(ordenados);

  // Primera pasada: datos de cada sesión (los da su primera vista, en el orden de la sesión).
  const porSesion = new Map<string, ResumenSesion & { navegador: string; sistema: string; rutas: Set<string>; placasSet: Set<string>; conVista: boolean }>();
  const visitantes = new Set<string>();
  for (const e of [...ordenados].sort(porOrden)) {
    visitantes.add(e.visitante);
    let s = porSesion.get(e.sesion);
    if (!s) {
      s = {
        sesion: e.sesion, visitante: e.visitante, inicio: e.ts, fin: e.ts, eventos: 0, paginas: 0, nuevo: false,
        dispositivo: '', navegador: '', sistema: '', referente: '', campana: '', placas: [], rutas: new Set(), placasSet: new Set(), conVista: false
      };
      porSesion.set(e.sesion, s);
    }
    s.inicio = Math.min(s.inicio, e.ts);
    s.fin = Math.max(s.fin, e.ts);
    s.eventos += 1;
    if (e.tipo === 'busqueda' && e.placa) s.placasSet.add(e.placa);
    if (e.tipo !== 'vista') continue;
    s.paginas += 1;
    s.rutas.add(rutaSinIdioma(e.ruta));
    if (!s.conVista) {
      // La primera vista de la sesión lleva la procedencia, la campaña y si es la primera visita.
      s.conVista = true;
      s.nuevo = e.nuevo === true;
      s.referente = e.referente ?? SIN_PROCEDENCIA;
      s.campana = campanaDe(e);
    }
    if (!s.dispositivo && e.dispositivo) {
      s.dispositivo = e.dispositivo;
      s.navegador = e.navegador ?? 'otro';
      s.sistema = e.sistema ?? 'otro';
    }
  }

  const nuevos = new Set<string>();
  const recurrentes = new Set<string>();
  let sesionesNuevas = 0;
  let sesionesRegreso = 0;
  for (const s of porSesion.values()) {
    if (!s.conVista) continue; // sesión sin vista guardada: no se sabe si era la primera visita
    if (s.nuevo) { nuevos.add(s.visitante); sesionesNuevas += 1; } else { recurrentes.add(s.visitante); sesionesRegreso += 1; }
  }

  // Segunda pasada: vistas y acciones.
  let vistas = 0;
  let vistasHoy = 0;
  let busquedas = 0;
  let busquedasEjemplo = 0;
  let denuncias = 0;
  const dias = new Map<string, { vistas: number; sesiones: Set<string> }>();
  const paginas = new Contador();
  const tiempoPagina = new Map<string, { suma: number; n: number }>();
  const referentes = new Contador();
  const campanas = new Contador();
  const dispositivos = new Contador();
  const navegadores = new Contador();
  const sistemas = new Contador();
  const idiomas = new Contador();
  const acciones = new Contador();
  const denunciadas = new Map<string, PlacaDenunciada & { s: Set<string> }>();

  for (const e of ordenados) {
    const s = porSesion.get(e.sesion);
    switch (e.tipo) {
      case 'vista': {
        vistas += 1;
        if (e.dia === hoy) vistasHoy += 1;
        const d = dias.get(e.dia) ?? { vistas: 0, sesiones: new Set<string>() };
        d.vistas += 1;
        d.sesiones.add(e.sesion);
        dias.set(e.dia, d);
        const ruta = rutaSinIdioma(e.ruta);
        paginas.sumar(ruta, e.sesion);
        const ms = tiempos.get(e.id);
        if (typeof ms === 'number') {
          const t = tiempoPagina.get(ruta) ?? { suma: 0, n: 0 };
          t.suma += ms;
          t.n += 1;
          tiempoPagina.set(ruta, t);
        }
        idiomas.sumar(e.idioma, e.sesion);
        if (s) {
          referentes.sumar(s.referente, e.sesion);
          if (s.campana) campanas.sumar(s.campana, e.sesion);
          if (s.dispositivo) {
            dispositivos.sumar(s.dispositivo, e.sesion);
            navegadores.sumar(s.navegador, e.sesion);
            sistemas.sumar(s.sistema, e.sesion);
          }
        }
        break;
      }
      case 'salida':
        break;
      case 'busqueda':
        busquedas += 1;
        if (e.origen === 'ejemplo') busquedasEjemplo += 1;
        break;
      case 'denuncia': {
        denuncias += 1;
        acciones.sumar(e.tipo, e.sesion);
        if (!e.placa || !e.resultado) break;
        const d = denunciadas.get(e.placa) ?? { placa: e.placa, clics: 0, sesiones: 0, canales: 0, vigilando: 0, resultado: e.resultado, ultima: e.ts, s: new Set<string>() };
        d.clics += 1;
        d.s.add(e.sesion);
        d.resultado = e.resultado;
        d.ultima = e.ts;
        denunciadas.set(e.placa, d);
        break;
      }
      case 'canal':
      case 'enlace_denuncia': {
        acciones.sumar(e.tipo === 'canal' ? `canal:${e.detalle ?? 'otro'}` : e.tipo, e.sesion);
        const d = e.placa ? denunciadas.get(e.placa) : undefined;
        if (d) {
          if (e.tipo === 'canal') d.canales += 1; else d.vigilando += 1;
          d.ultima = Math.max(d.ultima, e.ts);
        }
        break;
      }
      case 'recorrido':
      case 'instalar':
      case 'descarga':
      case 'idioma':
        acciones.sumar(e.detalle ? `${e.tipo}:${e.detalle}` : e.tipo, e.sesion);
        break;
    }
  }

  const porPagina: CuentaPagina[] = paginas.vistas().map((c) => {
    const t = tiempoPagina.get(c.clave);
    return { ...c, msPromedio: t?.n ? Math.round(t.suma / t.n) : null, conTiempo: t?.n ?? 0 };
  });

  return {
    eventos: ordenados.length,
    vistas,
    sesiones: porSesion.size,
    visitantes: visitantes.size,
    nuevos: nuevos.size,
    recurrentes: recurrentes.size,
    sesionesNuevas,
    sesionesRegreso,
    vistasHoy,
    busquedas,
    busquedasEjemplo,
    denuncias,
    porDia: [...dias].map(([dia, d]) => ({ dia, vistas: d.vistas, sesiones: d.sesiones.size })).sort((a, b) => a.dia.localeCompare(b.dia)),
    porPagina,
    porReferente: referentes.vistas(),
    porCampana: campanas.vistas(),
    porDispositivo: dispositivos.vistas(),
    porNavegador: navegadores.vistas(),
    porSistema: sistemas.vistas(),
    porIdioma: idiomas.vistas(),
    porAccion: acciones.acciones(),
    placas: placasConsultadas(ordenados, false),
    placasConEjemplos: placasConsultadas(ordenados, true),
    placasDenunciadas: [...denunciadas.values()].map(({ s, ...p }) => ({ ...p, sesiones: s.size }))
      .sort((a, b) => b.clics - a.clics || b.ultima - a.ultima),
    sesionesLista: [...porSesion.values()]
      .map(({ rutas, placasSet, navegador: _n, sistema: _s, conVista: _c, ...x }) => ({ ...x, paginas: x.paginas || rutas.size, placas: [...placasSet] }))
      .sort((a, b) => b.inicio - a.inicio)
  };
}

/** Eventos de una sesión en orden (su recorrido por el sitio). */
export function recorridoSesion(eventos: readonly EventoLeido[], sesion: string): EventoLeido[] {
  return eventos.filter((e) => e.sesion === sesion).sort(porOrden);
}

/**
 * Columnas del CSV de eventos: fecha legible, día, ruta del evento en la base y todos los campos del
 * esquema. La ruta («visitas/eventos/d20807/-Nx…») reemplaza a la clave sola: las claves de Firebase
 * empiezan con «-», que Excel lee como fórmula y la protección anteponía un apóstrofo en cada fila.
 */
const COLUMNAS_CSV = ['fecha_guatemala', 'dia', 'ruta_evento', ...CAMPOS_EVENTO] as const;

/** CSV de los eventos (seguro contra fórmulas: construirCsv). */
export function csvEventos(eventos: readonly EventoLeido[]): string {
  const filas = [...eventos].sort((a, b) => a.ts - b.ts || a.n - b.n).map((e) => {
    const o = e as unknown as Record<string, unknown>;
    return COLUMNAS_CSV.map((c) => {
      if (c === 'fecha_guatemala') return fechaHoraGuatemala(e.ts);
      if (c === 'ruta_evento') return `visitas/eventos/${e.dia}/${e.id}`;
      const v = o[c];
      if (v === undefined || v === null) return '';
      if (typeof v === 'number') return v;
      if (typeof v === 'boolean') return v ? 'sí' : 'no';
      return typeof v === 'string' ? v : '';
    });
  });
  return construirCsv(filas, COLUMNAS_CSV);
}
