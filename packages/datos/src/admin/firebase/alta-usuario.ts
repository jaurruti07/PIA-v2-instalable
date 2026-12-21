// Alta de usuarios desde el panel: llama a la función `crearUsuario` (functions/src/index.ts), que crea
// la cuenta con el Admin SDK. El registro público sigue CERRADO (A02-07): el navegador nunca crea
// cuentas. Diseño y modelo de amenazas: docs/alta-de-usuarios.md.
//
// La función recibe el token de la sesión (callable: https://firebase.google.com/docs/functions/callable)
// y exige administración activa y contraseña escrita hace ≤ 5 min; aquí solo se valida antes con las
// MISMAS reglas (validarUsuarioNuevo) para mostrar los errores por campo sin llamar.
import { sendPasswordResetEmail, type Auth } from 'firebase/auth';
import { connectFunctionsEmulator, getFunctions, httpsCallable, type Functions } from 'firebase/functions';
import { ErrorDatos, MENSAJES } from '../errores';
import { MENSAJES_ALTA } from '../mensajes-alta';
import { validarUsuarioNuevo, type EntradaUsuarioNuevo } from '../validacion';
import type { ResultadoAltaUsuario } from '../admin-data';
import type { ServiciosFirebase } from './app';

/** Lo que devuelve la función (el enlace va SOLO en esta respuesta: no se guarda ni se registra). */
export interface RespuestaCrearUsuario { uid: string; email: string; indice: number; enlace: string | null }

const MENSAJES_ALTA_PANEL = Object.freeze({
  noDisponible: 'El alta de usuarios desde el panel no está disponible en este entorno: la función «crearUsuario» no está desplegada (requiere el plan Blaze). ' +
    'Mientras tanto, la persona de TI crea la cuenta con el procedimiento de respaldo: npm run usuarios:crear (docs/alta-de-usuarios.md).',
  sinConexion: 'No hay conexión, así que no se creó el usuario. Lo que escribió se conserva: cuando vuelva la conexión, pulse «Crear usuario» de nuevo.',
  reautenticar: 'Por seguridad, escriba de nuevo su contraseña para crear el usuario.',
  // 5xx sin respuesta de la función (conexión cortada, tiempo límite): el alta pudo quedar o no.
  sinRespuesta: 'No llegó la respuesta del servidor, así que no se sabe si el usuario se creó. Actualice la lista de usuarios: si la cuenta ' +
    'aparece, se creó; use «Restablecer contraseña» para enviarle un enlace. Si no aparece, intente de nuevo. Si esto se repite siempre, ' +
    'la función «crearUsuario» puede no estar desplegada (procedimiento de respaldo: npm run usuarios:crear, docs/alta-de-usuarios.md).'
});

/** Nombre de la función desplegada. */
const FUNCION_ALTA = 'crearUsuario';

/** Traduce el error de la función (FunctionsError: code «functions/…», details). */
export function errorDeFuncion(err: unknown): ErrorDatos {
  if (err instanceof ErrorDatos) return err;
  const e = (err && typeof err === 'object' ? err : {}) as { code?: unknown; details?: unknown };
  const codigo = typeof e.code === 'string' ? e.code.replace(/^functions\//, '') : '';
  // El mensaje sale del CÓDIGO y de MENSAJES_ALTA, nunca del texto que trae el error. Los errores por
  // campo son los de validarUsuarioNuevo (textos, recortados).
  const detalles = e.details && typeof e.details === 'object' ? (e.details as { campos?: unknown }).campos : undefined;
  const campos = detalles && typeof detalles === 'object'
    ? Object.fromEntries(Object.entries(detalles).filter(([, v]) => typeof v === 'string' && v.length <= 400)) as Record<string, string>
    : {};
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return new ErrorDatos('sin-conexion', MENSAJES_ALTA_PANEL.sinConexion);
  switch (codigo) {
    case 'unauthenticated': return new ErrorDatos('sesion', MENSAJES_ALTA.sinSesion);
    case 'permission-denied': return new ErrorDatos('permiso', MENSAJES_ALTA.sinPermiso);
    case 'failed-precondition': return new ErrorDatos('reautenticar', MENSAJES_ALTA.reautenticar);
    case 'invalid-argument': {
      // Como validarUsuarioNuevo: un campo, su texto; varios, cuántos. Sin campos: solicitud mal formada.
      const claves = Object.keys(campos);
      const m = claves.length === 1 ? (campos[claves[0] ?? ''] ?? MENSAJES_ALTA.interno) : claves.length > 1 ? `Revise los ${claves.length} campos marcados.` : MENSAJES_ALTA.interno;
      return new ErrorDatos('validacion', m, campos);
    }
    case 'already-exists': {
      // La función distingue «ya es usuario», «cuenta sin rol» y «alta en curso» con el texto del campo correo.
      const m = campos.email === MENSAJES_ALTA.duplicadoSinRol || campos.email === MENSAJES_ALTA.enCurso ? campos.email : MENSAJES_ALTA.duplicadoConRol;
      return new ErrorDatos('duplicado', m, { email: m });
    }
    case 'resource-exhausted': return new ErrorDatos('limite', MENSAJES_ALTA.limite);
    // Se agotaron los N.º de operador (no se reutilizan): no es un fallo pasajero; lo resuelve TI.
    case 'out-of-range': return new ErrorDatos('interno', MENSAJES_ALTA.agotado);
    // 404 (no desplegada) llega como not-found; CORS bloqueado o plan sin funciones, como internal sin
    // detalles (los errores propios de la función traen `details`).
    case 'not-found': return new ErrorDatos('no-disponible', MENSAJES_ALTA_PANEL.noDisponible);
    // «ocupado» de la función (trae `details`): no se creó nada. Sin `details`: la red o la plataforma.
    case 'unavailable': return e.details === undefined || e.details === null
      ? new ErrorDatos('sin-conexion', MENSAJES_ALTA_PANEL.sinRespuesta)
      : new ErrorDatos('ocupado', MENSAJES_ALTA.ocupado);
    case 'deadline-exceeded': return new ErrorDatos('sin-conexion', MENSAJES_ALTA_PANEL.sinRespuesta);
    // Un 500 sin `details` es la ejecución cortada o la conexión perdida (el alta pudo confirmarse), o
    // la función inaccesible (CORS, plan sin funciones): el mensaje cubre los dos casos.
    case 'internal': return e.details === undefined || e.details === null
      ? new ErrorDatos('no-disponible', MENSAJES_ALTA_PANEL.sinRespuesta)
      : new ErrorDatos('interno', MENSAJES_ALTA.interno);
    default: return new ErrorDatos('interno', MENSAJES.interno);
  }
}

/**
 * Alta de un usuario. Lanza ErrorDatos ('validacion', 'duplicado', 'permiso', 'reautenticar', 'limite',
 * 'no-disponible', 'sin-conexion', 'sesion', 'interno'). `bitacora` anota el correo de restablecimiento.
 */
export function crearAltaUsuario(s: ServiciosFirebase, bitacora: (e: { action: string; module: string; target: string; recordId: string; details: string }) => Promise<boolean>) {
  const region = s.config.regionFunciones ?? '';
  let funciones: Functions | null = null;
  const servicio = () => {
    if (!funciones) {
      funciones = getFunctions(s.app, region);
      if (s.emulador?.puertoFunciones) connectFunctionsEmulator(funciones, s.emulador.host, s.emulador.puertoFunciones);
    }
    return funciones;
  };

  return {
    /** ¿Este entorno tiene la función? (sin región configurada, el panel no ofrece «Nuevo usuario»). */
    disponible: () => Boolean(region),

    async crear(entrada: EntradaUsuarioNuevo): Promise<ResultadoAltaUsuario> {
      validarUsuarioNuevo(entrada); // los mismos errores por campo que la función, sin llamarla
      if (!region) throw new ErrorDatos('no-disponible', MENSAJES_ALTA_PANEL.noDisponible);
      if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new ErrorDatos('sin-conexion', MENSAJES_ALTA_PANEL.sinConexion);
      let r: RespuestaCrearUsuario;
      try {
        const llamar = httpsCallable<EntradaUsuarioNuevo, RespuestaCrearUsuario>(servicio(), FUNCION_ALTA, { timeout: 30_000 });
        r = (await llamar({
          email: entrada.email, nombre: entrada.nombre, rol: entrada.rol, modulos: [...entrada.modulos],
          ...(entrada.todosLosModulos ? { todosLosModulos: true } : {})
        })).data;
      } catch (err) {
        throw errorDeFuncion(err);
      }
      return { ...r, correoEnviado: await enviarCorreo(s.auth, r.email, bitacora) };
    }
  };
}

/** Correo estándar de restablecimiento (además del enlace): si falla, el alta ya está hecha y se dice. */
async function enviarCorreo(auth: Auth, email: string, bitacora: Parameters<typeof crearAltaUsuario>[1]): Promise<boolean> {
  try {
    await sendPasswordResetEmail(auth, email);
  } catch {
    return false;
  }
  await bitacora({
    action: 'RESTABLECIMIENTO DE CONTRASEÑA', module: 'usuarios', target: email, recordId: email,
    details: `Correo para definir la contraseña enviado a ${email} al darle de alta.`
  });
  return true;
}
