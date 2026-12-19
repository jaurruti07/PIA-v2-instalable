'use client';
// Punto único de acceso al motor del panel. Las pantallas usan sesion() y datos() y nunca importan
// Firebase: la rama autoalojada reemplaza solo este archivo (y src/config/firebase.ts).
import type { AdminData } from '@pia/datos/admin';
import { createFirebaseAdminData, createFirebaseSesion, type SesionAdmin } from '@pia/datos/admin/firebase';
import { CONFIG_ADMIN, ENTORNO, URL_SITIO_PUBLICO } from '@/config/firebase';

let sesionActual: SesionAdmin | null = null;
let datosActuales: AdminData | null = null;

export function sesion(): SesionAdmin {
  sesionActual ??= createFirebaseSesion(CONFIG_ADMIN);
  return sesionActual;
}

export function datos(): AdminData {
  datosActuales ??= createFirebaseAdminData(CONFIG_ADMIN, sesion());
  return datosActuales;
}

/** Texto del entorno para el pie del panel (p. ej. «emulador», «dev»). */
export const NOMBRE_ENTORNO = ENTORNO || 'sin entorno';

/** Origen del sitio público de este entorno ('' si no se declaró): enlaces «Ver en el sitio público». */
export { URL_SITIO_PUBLICO };

export type { EstadoSesion, SesionAdmin } from '@pia/datos/admin/firebase';
