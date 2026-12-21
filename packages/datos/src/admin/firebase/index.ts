// Implementación Firebase del panel: sesión (Firebase Authentication) y AdminData (Firestore).
// Solo la importa apps/admin/src/lib/datos.ts; las pantallas no conocen Firebase.
export { createFirebaseSesion, mensajeAuth, MENSAJES_SESION, momentoInicioSesion } from './sesion';
export type { EstadoSesion, SesionAdmin, UsuarioConToken } from './sesion';
export { createFirebaseAdminData } from './datos';
export { createFirebaseLecturasPanel } from './lecturas-panel';
export { serviciosFirebase } from './app';
export type { ConfigAdminFirebase, Emulador } from './app';
