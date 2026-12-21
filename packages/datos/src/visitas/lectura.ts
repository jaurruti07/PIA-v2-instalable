// Lectura y mantenimiento de las visitas desde el panel, por la API REST de Realtime Database con el
// token de sesión de Firebase Authentication (`?auth=<ID token>`, como indica
// https://firebase.google.com/docs/database/rest/auth). Sin SDK: el panel solo necesita leer días
// completos, listar los días guardados, borrar días viejos y mantener la lista de lectores.
//
// Todo lo leído pasa por coerceEvento: lo que no tenga la forma del esquema se descarta.
import { type PerfilParaVisitas, type RolVisitas, diferenciaAcceso } from './acceso';
import type { EventoLeido } from './agregacion';
import { PATRONES, coerceEvento, numeroDeClave } from './esquema';
import type { ConfigRtdb } from './registro';

/** Máximo de días que se leen de una vez (≈ un trimestre). */
export const DIAS_MAXIMOS_CONSULTA = 92;
/** Días más recientes que nadie puede borrar (database.rules.json). */
export const DIAS_PROTEGIDOS = 30;

export type CodigoErrorVisitas = 'sin-configurar' | 'sin-permiso' | 'red' | 'validacion';

export class ErrorVisitas extends Error {
  constructor(readonly codigo: CodigoErrorVisitas, mensaje: string) {
    super(mensaje);
    this.name = 'ErrorVisitas';
  }
}

export interface AvanceLectura {
  hechos: number;
  total: number;
  bytes: number;
}

/** Marca que deja cada día depurado (database.rules.json la exige en la misma escritura que lo borra). */
export interface Depuracion {
  /** Día borrado («d20500»). */
  dia: string;
  /** uid de la cuenta que lo borró. */
  por: string;
  /** Hora del servidor del borrado. */
  ts: number;
}

export interface DatosVisitas {
  /** Hay base de visitas configurada para este entorno. */
  readonly configurada: boolean;
  /** Rol en la lista de lectores (null: sin acceso). */
  miAcceso(): Promise<RolVisitas | null>;
  /** Eventos de los días [desde, hasta] (números de día). Lee hasta 4 días a la vez. */
  leerDias(desde: number, hasta: number, opciones?: { alAvanzar?: (a: AvanceLectura) => void; senal?: AbortSignal }): Promise<{ eventos: EventoLeido[]; bytes: number }>;
  /** Claves de los días guardados (lectura «shallow»: solo las claves). */
  diasGuardados(): Promise<string[]>;
  /** Borra los días anteriores a `dia` (solo administradores; nunca los últimos 30). Devuelve los borrados. */
  purgarAntesDe(dia: number): Promise<string[]>;
  /** Días depurados, con quién y cuándo (solo administradores). */
  depuraciones(): Promise<Depuracion[]>;
  /** Escribe o quita la entrada de un usuario en la lista de lectores (solo administradores). */
  ponerAcceso(uid: string, rol: RolVisitas | null): Promise<void>;
  /** Iguala la lista de lectores a los roles del panel (solo administradores). */
  reconciliarAcceso(perfiles: readonly PerfilParaVisitas[], uidPropio: string): Promise<{ puestos: number; quitados: number }>;
}

export interface OpcionesLector {
  rtdb: ConfigRtdb | null;
  /** ID token de la sesión actual (null sin sesión). */
  token(): Promise<string | null>;
  /** uid de la sesión actual ('' sin sesión). */
  uid(): string;
  fetch?: typeof fetch;
}

const MENSAJES = Object.freeze({
  'sin-configurar': 'Este entorno no tiene base de visitas configurada (databaseURL).',
  'sin-permiso': 'Su cuenta no está en la lista de lectores de visitas o la operación no está permitida.',
  red: 'No se pudo conectar con la base de visitas. Revise la conexión e intente de nuevo.',
  validacion: 'Los datos no son válidos.'
});

export function crearLectorVisitas(o: OpcionesLector): DatosVisitas {
  const f = o.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const cfg = o.rtdb;

  async function url(ruta: string, extra: Record<string, string> = {}): Promise<string> {
    if (!cfg?.url) throw new ErrorVisitas('sin-configurar', MENSAJES['sin-configurar']);
    const t = await o.token();
    if (!t) throw new ErrorVisitas('sin-permiso', MENSAJES['sin-permiso']);
    const q = new URLSearchParams({ ...extra, auth: t });
    if (cfg.ns) q.set('ns', cfg.ns);
    return `${cfg.url.replace(/\/+$/, '')}/${ruta}.json?${q.toString()}`;
  }

  async function pedir(ruta: string, init: RequestInit = {}, extra: Record<string, string> = {}): Promise<{ datos: unknown; bytes: number }> {
    let r: Response;
    try {
      r = await f(await url(ruta, extra), { credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', ...init });
    } catch (e) {
      if (e instanceof ErrorVisitas) throw e;
      if (e instanceof DOMException && e.name === 'AbortError') throw e;
      throw new ErrorVisitas('red', MENSAJES.red);
    }
    if (r.status === 401 || r.status === 403) throw new ErrorVisitas('sin-permiso', MENSAJES['sin-permiso']);
    if (!r.ok) throw new ErrorVisitas('red', `${MENSAJES.red} (HTTP ${r.status})`);
    const texto = await r.text();
    return { datos: texto ? JSON.parse(texto) as unknown : null, bytes: texto.length };
  }

  const uidValido = (uid: string) => /^[A-Za-z0-9]{1,128}$/.test(uid);
  const entrada = (rol: RolVisitas) => ({ rol, por: o.uid(), ts: { '.sv': 'timestamp' } });

  /** Días depurados, del más reciente al más antiguo (por fecha del día borrado). */
  async function depuraciones(): Promise<Depuracion[]> {
    const { datos } = await pedir('visitas/depuraciones');
    if (!datos || typeof datos !== 'object') return [];
    const lista: Depuracion[] = [];
    for (const [dia, v] of Object.entries(datos as Record<string, { por?: unknown; ts?: unknown } | null>)) {
      if (numeroDeClave(dia) !== null && typeof v?.por === 'string' && typeof v.ts === 'number') lista.push({ dia, por: v.por, ts: v.ts });
    }
    // Por el día borrado (la clave dNNNNN tiene ancho fijo), no por cuándo se borró: un lote no queda
    // mezclado con un borrado anterior (2.ª ronda de pruebas).
    return lista.sort((a, b) => b.dia.localeCompare(a.dia));
  }

  async function diasGuardados(): Promise<string[]> {
    const { datos } = await pedir('visitas/eventos', {}, { shallow: 'true' });
    if (!datos || typeof datos !== 'object') return [];
    return Object.keys(datos).filter((k) => numeroDeClave(k) !== null).sort();
  }

  return {
    configurada: Boolean(cfg?.url),

    async miAcceso() {
      const uid = o.uid();
      if (!uidValido(uid)) return null;
      const { datos } = await pedir(`visitas_acceso/${uid}`);
      const rol = (datos as { rol?: unknown } | null)?.rol;
      return rol === 'admin' || rol === 'lector' ? rol : null;
    },

    async leerDias(desde, hasta, opciones = {}) {
      if (!Number.isInteger(desde) || !Number.isInteger(hasta) || hasta < desde) throw new ErrorVisitas('validacion', 'El rango de fechas no es válido.');
      if (hasta - desde + 1 > DIAS_MAXIMOS_CONSULTA) throw new ErrorVisitas('validacion', `El rango no puede pasar de ${DIAS_MAXIMOS_CONSULTA} días.`);
      const dias: string[] = [];
      for (let d = desde; d <= hasta; d++) dias.push(`d${d}`);
      const eventos: EventoLeido[] = [];
      let bytes = 0;
      let hechos = 0;
      let i = 0;
      const trabajador = async () => {
        while (i < dias.length) {
          const dia = dias[i++] as string;
          opciones.senal?.throwIfAborted();
          const r = await pedir(`visitas/eventos/${dia}`, opciones.senal ? { signal: opciones.senal } : {});
          bytes += r.bytes;
          if (r.datos && typeof r.datos === 'object' && !Array.isArray(r.datos)) {
            for (const [id, v] of Object.entries(r.datos as Record<string, unknown>)) {
              const e = PATRONES.clave.test(id) ? coerceEvento(v) : null;
              if (e) eventos.push({ ...e, id, dia });
            }
          }
          hechos += 1;
          opciones.alAvanzar?.({ hechos, total: dias.length, bytes });
        }
      };
      await Promise.all([trabajador(), trabajador(), trabajador(), trabajador()]);
      return { eventos, bytes };
    },

    diasGuardados,

    async purgarAntesDe(dia) {
      const dias = (await diasGuardados()).filter((k) => (numeroDeClave(k) ?? Infinity) < dia);
      if (!dias.length) return [];
      // Una sola escritura de varias rutas: cada día se borra junto con su marca de depuración
      // (visitas/depuraciones/{día} = quién y cuándo). Las reglas rechazan el borrado sin la marca, así
      // que también un borrado hecho a mano por la API deja rastro.
      // Un día ya marcado (p. ej. un borrado por la API que no terminó) conserva su marca: las reglas no
      // dejan reescribirla. Si la marca es de esta cuenta, solo se borran sus eventos; si es de otra,
      // las reglas lo rechazarían, así que se avisa con los días en lugar de un error genérico.
      const marcas = await depuraciones();
      const marcadas = new Map(marcas.map((m) => [m.dia, m.por]));
      const ajenos = dias.filter((d) => marcadas.has(d) && marcadas.get(d) !== o.uid());
      if (ajenos.length) {
        throw new ErrorVisitas('validacion', `Estos días ya tienen una marca de depuración de otra cuenta y solo esa cuenta puede terminar de borrarlos: ${ajenos.join(', ')}.`);
      }
      const cambios: Record<string, unknown> = {};
      for (const d of dias) {
        cambios[`eventos/${d}`] = null;
        if (!marcadas.has(d)) cambios[`depuraciones/${d}`] = { por: o.uid(), ts: { '.sv': 'timestamp' } };
      }
      await pedir('visitas', { method: 'PATCH', body: JSON.stringify(cambios) });
      return dias;
    },

    depuraciones,

    async ponerAcceso(uid, rol) {
      if (!uidValido(uid)) throw new ErrorVisitas('validacion', 'Identificador de usuario no válido.');
      await pedir(`visitas_acceso/${uid}`, rol ? { method: 'PUT', body: JSON.stringify(entrada(rol)) } : { method: 'DELETE' });
    },

    async reconciliarAcceso(perfiles, uidPropio) {
      const { datos } = await pedir('visitas_acceso');
      const actual: Record<string, RolVisitas> = {};
      if (datos && typeof datos === 'object') {
        for (const [uid, v] of Object.entries(datos as Record<string, { rol?: unknown } | null>)) {
          if (v?.rol === 'admin' || v?.rol === 'lector') actual[uid] = v.rol;
        }
      }
      const { poner, quitar } = diferenciaAcceso(actual, perfiles.filter((p) => uidValido(p.uid)), uidPropio);
      const cambios: Record<string, unknown> = {};
      for (const [uid, rol] of Object.entries(poner)) cambios[uid] = entrada(rol);
      for (const uid of quitar) cambios[uid] = null;
      if (Object.keys(cambios).length) await pedir('visitas_acceso', { method: 'PATCH', body: JSON.stringify(cambios) });
      return { puestos: Object.keys(poner).length, quitados: quitar.length };
    }
  };
}
