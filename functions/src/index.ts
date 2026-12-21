// Cloud Functions del PIA (rama Firebase). Una sola: `crearUsuario`, el alta de usuarios que usa el
// panel (Usuarios > Nuevo usuario). Diseño, modelo de amenazas y despliegue: docs/alta-de-usuarios.md.
//
// Es una función «callable» de 2.ª generación: el SDK del panel envía el token de la sesión y aquí
// llega verificado en request.auth (https://firebase.google.com/docs/functions/callable). Toda la
// lógica (autorización, validación, escritura con bitácora) está en @pia/datos/admin/servidor, la
// misma que usa el script de respaldo scripts/firebase/crear-usuario.mjs.
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { HttpsError, onCall } from 'firebase-functions/https';
import { CODIGO_HTTPS, ErrorAlta, MENSAJES_ALTA, atenderAlta, baseAltaAdmin } from '@pia/datos/admin/servidor';
import { opcionesDeProyecto, type EntornoFunciones } from './opciones';

/** Incrustado por scripts/compilar.mjs desde scripts/firebase/entornos/*.config.js. */
declare const PIA_ENTORNOS_FUNCIONES: Readonly<Record<string, EntornoFunciones>>;

const app = initializeApp();
const { region, cors } = opcionesDeProyecto(process.env.GCLOUD_PROJECT, PIA_ENTORNOS_FUNCIONES);

export const crearUsuario = onCall({
  region,
  cors,
  // Pocas instancias: es una tarea administrativa (decenas de altas al año). Limita también el costo
  // de un abuso; el límite por administrador lo pone el código (MAX_ALTAS_POR_HORA).
  // Una petición por instancia (con más, Cloud Run exige 1 vCPU completa y cobra más).
  maxInstances: 2,
  concurrency: 1,
  memory: '256MiB',
  // El alta se da por vencida a los 20 s (PLAZO_ALTA_MS) y deshace lo hecho; el límite de la plataforma
  // queda muy por encima para que esa limpieza nunca se corte (7.ª ronda, R7-B1).
  timeoutSeconds: 60
}, async (request) => {
  try {
    return await atenderAlta({ auth: request.auth ?? null, data: request.data }, {
      auth: getAuth(app),
      base: baseAltaAdmin(getFirestore(app), () => FieldValue.serverTimestamp()),
      // Solo identificadores y motivos: nunca el enlace, el token ni datos del formulario.
      registrar: (evento, datos) => logger.info(evento, datos)
    });
  } catch (err) {
    if (err instanceof ErrorAlta) throw new HttpsError(CODIGO_HTTPS[err.motivo], err.message, { campos: err.campos });
    logger.error('alta-error-inesperado', { tipo: err instanceof Error ? err.name : typeof err });
    throw new HttpsError('internal', MENSAJES_ALTA.interno, { campos: {} });
  }
});
