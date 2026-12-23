// Ingreso, sesiones y contraseñas de las cuentas del panel (docs/arquitectura-autoalojada.md §6).
//
// - La sesión vive en la base; el navegador solo tiene un identificador al azar en una cookie HttpOnly.
// - Cada solicitud relee la cuenta: cambiarle el rol o desactivarla surte efecto en la siguiente.
// - Un ingreso fallido responde igual, y tarda lo mismo, si el correo no existe, la contraseña no es, la
//   cuenta está inactiva o está bloqueada.
// - La hora la pone `ahora` (las pruebas la adelantan); a la base siempre va como parámetro.
import { isIP } from 'node:net';
import { setTimeout as esperar } from 'node:timers/promises';
import {
  ErrorDatos, HORAS_SESION, MENSAJES, MENSAJES_SESION, MINUTOS_INACTIVIDAD, docAPerfil, normalizarCorreo, problemaContrasena,
  type CausaCierre, type PerfilOperador, type SesionServidor
} from '@pia/datos/admin';
import type pg from 'pg';
import { errorDeBase } from '../bd/conexion';
import { transaccionConSql } from '../bd/documentos';
import { anotar, firma } from './bitacora';
import { calcularHash, verificarContrasena } from './contrasenas';
import type { Fila } from './fila';
import type { Registro } from './registro';
import { esToken, huellaToken, tokenNuevo } from './tokens';

const MINUTO_MS = 60_000;
const INACTIVIDAD_MS = MINUTOS_INACTIVIDAD * MINUTO_MS;
const DURACION_MS = HORAS_SESION * 60 * MINUTO_MS;
/** Una acción sobre cuentas exige haber escrito la contraseña hace a lo sumo esto. */
export const REAUTENTICACION_MS = 5 * MINUTO_MS;
export const FALLOS_PARA_BLOQUEAR = 5;
const MINUTOS_BLOQUEO = 15;
/** Lo que se tarda en rechazar un ingreso después de comprobar la contraseña, haya o no algo que anotar. */
const PAUSA_RECHAZO_MS = 50;
/** `ultima_actividad` no se reescribe en cada solicitud. */
const PRECISION_ACTIVIDAD_MS = 30_000;

const DETALLE_CIERRE: Readonly<Record<CausaCierre, { action: string; details: string }>> = Object.freeze({
  manual: { action: 'CIERRE DE SESIÓN', details: 'Sesión cerrada por el usuario.' },
  inactividad: { action: 'CIERRE POR INACTIVIDAD', details: `Sesión cerrada: Su sesión se cerró después de ${MINUTOS_INACTIVIDAD} minutos sin actividad.` },
  duracion: { action: 'CIERRE POR 12 HORAS', details: `Sesión cerrada: Su sesión se cerró porque pasaron ${HORAS_SESION} horas desde que ingresó.` }
});
export function esCausaCierre(v: unknown): v is CausaCierre {
  return typeof v === 'string' && Object.hasOwn(DETALLE_CIERRE, v);
}

/** La cuenta como está en la base en este momento. */
interface Cuenta {
  perfil: PerfilOperador;
  /** null mientras la persona no define su contraseña. */
  hash: string | null;
  intentosFallidos: number;
  bloqueadaHasta: Date | null;
}

export interface SesionAbierta extends Cuenta {
  huella: Buffer;
  creada: Date;
  autenticada: Date;
  ultimaActividad: Date;
  vence: Date;
}

/** Sesión recién abierta o renovada: el identificador nuevo va a la cookie. */
export interface SesionNueva { token: string; sesion: SesionServidor }

/** De dónde viene la solicitud. */
export interface Origen { ip: string; agente: string }

interface FilaCuenta {
  uid: string; correo: string; hash: string | null; intentos_fallidos: number; bloqueada_hasta: Date | null;
  display_name: string; role: string; modules: unknown; status: string; operator_index: number; updated_at_iso: string;
}
const CAMPOS_CUENTA = `c.uid, c.correo, c.hash, c.intentos_fallidos, c.bloqueada_hasta,
  r.display_name, r.role, r.modules, r.status, r.operator_index, r.updated_at_iso`;
const CUENTAS = 'pia_cuentas c JOIN pia_users_roles r ON r.doc_id = c.uid';

function aCuenta({ uid, correo, hash, intentos_fallidos, bloqueada_hasta, ...rol }: FilaCuenta): Cuenta {
  return { perfil: docAPerfil({ ...rol, docId: uid, email: correo }), hash, intentosFallidos: intentos_fallidos, bloqueadaHasta: bloqueada_hasta };
}

export interface OpcionesSesiones { pool: pg.Pool; registro: Registro; ahora: () => number; enFila: Fila }

export function crearSesiones({ pool, registro, ahora, enFila }: OpcionesSesiones) {
  async function consultar<F extends pg.QueryResultRow>(texto: string, valores: unknown[]): Promise<F[]> {
    try {
      return (await pool.query<F>(texto, valores)).rows;
    } catch (err) {
      throw errorDeBase(err);
    }
  }

  const bloqueada = (c: Pick<Cuenta, 'bloqueadaHasta'>) => c.bloqueadaHasta !== null && c.bloqueadaHasta.getTime() > ahora();

  function vigente(s: SesionAbierta): boolean {
    const t = ahora();
    return t < s.vence.getTime() && t < s.ultimaActividad.getTime() + INACTIVIDAD_MS;
  }

  function aSesionServidor({ perfil }: Pick<Cuenta, 'perfil'>, creada: Date, autenticada: Date): SesionServidor {
    return {
      perfil, correo: perfil.email, inicio: creada.toISOString(), autenticada: autenticada.toISOString(), ahora: new Date(ahora()).toISOString()
    };
  }

  /** La sesión de un identificador, vigente o no; null si no existe. */
  async function buscar(token: string): Promise<SesionAbierta | null> {
    if (!esToken(token)) return null;
    const huella = huellaToken(token);
    const [f] = await consultar<FilaCuenta & { creada: Date; autenticada: Date; ultima_actividad: Date; vence: Date }>(
      `SELECT ${CAMPOS_CUENTA}, s.creada, s.autenticada, s.ultima_actividad, s.vence
       FROM ${CUENTAS} JOIN pia_sesiones s ON s.uid = c.uid WHERE s.token_hash = $1`, [huella]);
    if (!f) return null;
    const { creada, autenticada, ultima_actividad, vence, ...cuenta } = f;
    return { ...aCuenta(cuenta), huella, creada, autenticada, ultimaActividad: ultima_actividad, vence };
  }

  /** ¿A la cuenta que muestra el panel la desactivaron o la quitaron? (Sus sesiones se borran con ella.) */
  async function accesoRetirado(uid: string): Promise<boolean> {
    if (!uid || uid.length > 128) return false;
    return !(await consultar("SELECT 1 FROM pia_users_roles WHERE doc_id = $1 AND status = 'active'", [uid])).length;
  }

  /**
   * Anota un intento con contraseña incorrecta y, al quinto seguido, bloquea la cuenta. Con la cuenta ya
   * bloqueada no escribe nada: la bitácora no se puede borrar y nadie debe poder llenarla desde fuera.
   */
  async function anotarFallo(uid: string, que: string, { ip }: Origen): Promise<void> {
    const resultado = await enFila(() => transaccionConSql(pool, async (t, sql) => {
      const { rows: [f] } = await sql.query<FilaCuenta>(`SELECT ${CAMPOS_CUENTA} FROM ${CUENTAS} WHERE c.uid = $1 FOR UPDATE OF c`, [uid]);
      if (!f) return 'sin-cuenta';
      const c = aCuenta(f);
      if (bloqueada(c)) return 'ya-bloqueada';
      const bloquear = c.intentosFallidos + 1 >= FALLOS_PARA_BLOQUEAR;
      await sql.query('UPDATE pia_cuentas SET intentos_fallidos = $2, bloqueada_hasta = $3 WHERE uid = $1',
        [uid, bloquear ? 0 : c.intentosFallidos + 1, bloquear ? new Date(ahora() + MINUTOS_BLOQUEO * MINUTO_MS) : null]);
      anotar(t, firma(c.perfil), {
        action: 'INGRESO FALLIDO', module: 'sesion', target: 'Panel de administración', recordId: uid,
        details: `${que}${ip ? ` Dirección: ${ip}.` : ''}${bloquear ? ` Van ${FALLOS_PARA_BLOQUEAR} seguidos: la cuenta queda bloqueada ${MINUTOS_BLOQUEO} minutos.` : ''}`
      });
      return bloquear ? 'bloqueada' : 'anotado';
    }));
    registro('aviso', 'ingreso-fallido', { uid, ip, resultado });
  }

  /** Guarda la sesión nueva de una cuenta con la contraseña ya comprobada; null si en ese momento no puede entrar. */
  function abrir(uid: string, hash: string, anterior: string, { ip, agente }: Origen): Promise<SesionNueva | null> {
    const { token, hash: huella } = tokenNuevo();
    return enFila(() => transaccionConSql(pool, async (t, sql) => {
      const { rows: [f] } = await sql.query<FilaCuenta>(`SELECT ${CAMPOS_CUENTA} FROM ${CUENTAS} WHERE c.uid = $1 FOR UPDATE OF c`, [uid]);
      const c = f ? aCuenta(f) : null;
      if (c?.hash !== hash || c.perfil.estado !== 'active' || bloqueada(c)) return null;
      const inicio = new Date(ahora());
      await sql.query('UPDATE pia_cuentas SET intentos_fallidos = 0, bloqueada_hasta = NULL WHERE uid = $1', [uid]);
      // El navegador reemplaza su cookie: la sesión que tenía ya nadie la puede usar ni cerrar.
      if (esToken(anterior)) await sql.query('DELETE FROM pia_sesiones WHERE token_hash = $1', [huellaToken(anterior)]);
      await sql.query(
        `INSERT INTO pia_sesiones (token_hash, uid, creada, autenticada, ultima_actividad, vence, ip, agente)
         VALUES ($1, $2, $3, $3, $3, $4, $5, $6)`,
        [huella, uid, inicio, new Date(inicio.getTime() + DURACION_MS), isIP(ip) ? ip : null, agente.slice(0, 500)]);
      anotar(t, firma(c.perfil), {
        action: 'INICIO DE SESIÓN', module: 'sesion', target: 'Panel de administración', recordId: uid,
        details: `Ingreso al panel con correo y contraseña (${c.perfil.rol === 'admin' ? 'administrador' : 'operador'}).`
      });
      return { token, sesion: aSesionServidor(c, inicio, inicio) };
    }));
  }

  async function ingresar(correo: string, contrasena: string, anterior: string, origen: Origen): Promise<SesionNueva> {
    const [f] = await consultar<FilaCuenta>(`SELECT ${CAMPOS_CUENTA} FROM ${CUENTAS} WHERE c.correo = $1`, [normalizarCorreo(correo)]);
    const cuenta = f ? aCuenta(f) : null;
    const correcta = await verificarContrasena(contrasena, cuenta?.hash ?? null);
    if (cuenta?.hash && correcta && cuenta.perfil.estado === 'active') {
      const abierta = await abrir(cuenta.perfil.uid, cuenta.hash, anterior, origen);
      if (abierta) return abierta;
    }
    const motivo = !cuenta?.hash ? 'la cuenta todavía no define su contraseña' : correcta ? 'la cuenta no puede entrar (inactiva o bloqueada)' : 'contraseña incorrecta';
    await Promise.all([
      esperar(PAUSA_RECHAZO_MS),
      cuenta ? anotarFallo(cuenta.perfil.uid, `Intento de ingreso rechazado: ${motivo}.`, origen) : registro('aviso', 'ingreso-fallido', { ip: origen.ip, resultado: 'sin-cuenta' })
    ]);
    throw new ErrorDatos('sesion', MENSAJES_SESION.credenciales);
  }

  /** Comprueba la contraseña de quien ya tiene sesión; el fallo cuenta para el bloqueo igual que al ingresar. */
  async function comprobarPropia(s: SesionAbierta, contrasena: string, campo: string, mensaje: string, origen: Origen): Promise<string> {
    if (bloqueada(s)) throw new ErrorDatos('limite', MENSAJES_SESION.intentos);
    if (s.hash && await verificarContrasena(contrasena, s.hash)) return s.hash;
    await anotarFallo(s.perfil.uid, 'Contraseña incorrecta al confirmar una acción con la sesión abierta.', origen);
    throw new ErrorDatos('validacion', mensaje, { [campo]: mensaje });
  }

  /** Cambia el identificador de la sesión y la deja con contraseña recién escrita. `hash`: el que se comprobó. */
  async function renovar(sql: pg.ClientBase, s: SesionAbierta, hash: string, huella: Buffer, momento: Date): Promise<void> {
    const c = await sql.query(
      `UPDATE pia_cuentas SET intentos_fallidos = 0, bloqueada_hasta = NULL
       WHERE uid = $1 AND hash = $2 AND (bloqueada_hasta IS NULL OR bloqueada_hasta <= $3)`, [s.perfil.uid, hash, momento]);
    if (!c.rowCount) throw new ErrorDatos('limite', MENSAJES_SESION.intentos);
    const r = await sql.query('UPDATE pia_sesiones SET token_hash = $2, autenticada = $3, ultima_actividad = $3 WHERE token_hash = $1', [s.huella, huella, momento]);
    if (!r.rowCount) throw new ErrorDatos('sesion', MENSAJES.sesion);
  }

  /** La cuenta de un enlace que se puede usar en este momento; lanza el mismo error si no existe, venció o ya se usó. */
  async function cuentaDeEnlace(token: unknown): Promise<{ cuenta: Cuenta; huella: Buffer }> {
    const huella = esToken(token) ? huellaToken(token) : null;
    const [f] = huella ? await consultar<FilaCuenta>(
      `SELECT ${CAMPOS_CUENTA} FROM ${CUENTAS} JOIN pia_enlaces_contrasena e ON e.uid = c.uid
       WHERE e.token_hash = $1 AND e.usado IS NULL AND e.vence > $2 AND r.status = 'active'`, [huella, new Date(ahora())]) : [];
    if (!f || !huella) throw new ErrorDatos('no-encontrado', MENSAJES_SESION.enlace);
    return { cuenta: aCuenta(f), huella };
  }

  function exigirPolitica(nueva: string, correo: string): void {
    const problema = problemaContrasena(nueva, { correo });
    if (problema) throw new ErrorDatos('validacion', problema, { nueva: problema });
  }

  return {
    ingresar,

    /** La sesión vigente de una cookie; null si no hay. Lanza 'sesion' si a la cuenta le quitaron el acceso. */
    async leer(token: string, cuentaPanel: string): Promise<SesionAbierta | null> {
      const s = await buscar(token);
      if (s && s.perfil.estado !== 'active') throw new ErrorDatos('sesion', MENSAJES_SESION.accesoRetirado);
      if (s && vigente(s)) {
        // La cookie es del navegador: si en otra pestaña entró otra cuenta, esta no debe actuar con ella.
        if (cuentaPanel && cuentaPanel !== s.perfil.uid) throw new ErrorDatos('sesion', MENSAJES.sesion);
        return s;
      }
      if (!s && token && await accesoRetirado(cuentaPanel)) throw new ErrorDatos('sesion', MENSAJES_SESION.accesoRetirado);
      return null;
    },

    describir: (s: SesionAbierta): SesionServidor => aSesionServidor(s, s.creada, s.autenticada),

    async registrarActividad(s: SesionAbierta): Promise<void> {
      if (ahora() - s.ultimaActividad.getTime() < PRECISION_ACTIVIDAD_MS) return;
      await consultar('UPDATE pia_sesiones SET ultima_actividad = $2 WHERE token_hash = $1', [s.huella, new Date(ahora())]);
    },

    exigirReciente(s: SesionAbierta): void {
      if (ahora() - s.autenticada.getTime() > REAUTENTICACION_MS) {
        throw new ErrorDatos('reautenticar', 'Por seguridad, escriba de nuevo su contraseña para cambiar cuentas del panel.');
      }
    },

    /** Cierra la sesión y lo anota, aunque ya hubiera vencido. Sin sesión no hace nada. */
    async cerrar(token: string, cuentaPanel: string, causa: CausaCierre): Promise<void> {
      const s = await buscar(token);
      if (!s) return;
      if (cuentaPanel && cuentaPanel !== s.perfil.uid) throw new ErrorDatos('sesion', MENSAJES.sesion);
      await enFila(() => transaccionConSql(pool, async (t, sql) => {
        const { rowCount } = await sql.query('DELETE FROM pia_sesiones WHERE token_hash = $1', [s.huella]);
        if (rowCount) anotar(t, firma(s.perfil), { module: 'sesion', target: 'Panel de administración', recordId: s.perfil.uid, ...DETALLE_CIERRE[causa] });
      }));
    },

    async reautenticar(s: SesionAbierta, contrasena: string, origen: Origen): Promise<SesionNueva> {
      const hash = await comprobarPropia(s, contrasena, 'contrasena', MENSAJES_SESION.confirmacionIncorrecta, origen);
      const { token, hash: huella } = tokenNuevo();
      const momento = new Date(ahora());
      await enFila(() => transaccionConSql(pool, (_t, sql) => renovar(sql, s, hash, huella, momento)));
      return { token, sesion: aSesionServidor(s, s.creada, momento) };
    },

    /** Cambia la contraseña propia: las demás sesiones y los enlaces de la cuenta dejan de servir. */
    async cambiarContrasena(s: SesionAbierta, actual: string, nueva: string, origen: Origen): Promise<SesionNueva> {
      exigirPolitica(nueva, s.perfil.email);
      if (nueva === actual) {
        throw new ErrorDatos('validacion', 'La nueva contraseña debe ser distinta de la actual.', { nueva: 'Debe ser distinta de la actual.' });
      }
      const hashActual = await comprobarPropia(s, actual, 'actual', MENSAJES_SESION.actualIncorrecta, origen);
      const hash = await calcularHash(nueva);
      const { token, hash: huella } = tokenNuevo();
      const momento = new Date(ahora());
      const { uid, email } = s.perfil;
      await enFila(() => transaccionConSql(pool, async (t, sql) => {
        await renovar(sql, s, hashActual, huella, momento);
        await sql.query('UPDATE pia_cuentas SET hash = $2, contrasena_cambiada = $3 WHERE uid = $1', [uid, hash, momento]);
        await sql.query('DELETE FROM pia_sesiones WHERE uid = $1 AND token_hash <> $2', [uid, huella]);
        await sql.query('DELETE FROM pia_enlaces_contrasena WHERE uid = $1', [uid]);
        anotar(t, firma(s.perfil), {
          action: 'CAMBIO DE CONTRASEÑA', module: 'sesion', target: email, recordId: uid,
          details: 'Cambió su contraseña desde «Mi cuenta». Se cerraron las demás sesiones de la cuenta.'
        });
      }));
      return { token, sesion: aSesionServidor(s, s.creada, momento) };
    },

    /** Define la contraseña con un enlace de un solo uso y cierra todas las sesiones de la cuenta. */
    async definirContrasena(tokenEnlace: unknown, nueva: string): Promise<void> {
      const { cuenta: { perfil }, huella } = await cuentaDeEnlace(tokenEnlace);
      exigirPolitica(nueva, perfil.email);
      const hash = await calcularHash(nueva);
      const momento = new Date(ahora());
      await enFila(() => transaccionConSql(pool, async (t, sql) => {
        // Se vuelve a comprobar aquí: dos usos a la vez del mismo enlace no pueden pasar los dos.
        const { rowCount } = await sql.query(
          'UPDATE pia_enlaces_contrasena SET usado = $2 WHERE token_hash = $1 AND usado IS NULL AND vence > $2', [huella, momento]);
        if (!rowCount) throw new ErrorDatos('no-encontrado', MENSAJES_SESION.enlace);
        await sql.query(
          'UPDATE pia_cuentas SET hash = $2, contrasena_cambiada = $3, intentos_fallidos = 0, bloqueada_hasta = NULL WHERE uid = $1',
          [perfil.uid, hash, momento]);
        await sql.query('DELETE FROM pia_sesiones WHERE uid = $1', [perfil.uid]);
        anotar(t, firma(perfil), {
          action: 'CAMBIO DE CONTRASEÑA', module: 'sesion', target: perfil.email, recordId: perfil.uid,
          details: 'Definió su contraseña con un enlace de un solo uso. Se cerraron todas las sesiones de la cuenta.'
        });
      }));
    },

    /** Al desactivar una cuenta: sin esto, sus sesiones y enlaces revivirían si se reactiva pronto. */
    async revocarSiInactiva(uid: unknown): Promise<void> {
      const inactiva = "uid = $1 AND EXISTS (SELECT 1 FROM pia_users_roles WHERE doc_id = $1 AND status = 'inactive')";
      await consultar(`DELETE FROM pia_sesiones WHERE ${inactiva}`, [uid]);
      await consultar(`DELETE FROM pia_enlaces_contrasena WHERE ${inactiva}`, [uid]);
    }
  };
}
