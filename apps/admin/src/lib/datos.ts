'use client';
// Punto único de acceso al motor del panel. Las pantallas usan sesion() y datos() y nunca importan
// Firebase: la rama autoalojada reemplaza solo este archivo (y src/config/firebase.ts).
import type { AdminData, LecturasPanel } from '@pia/datos/admin';
import { createFirebaseAdminData, createFirebaseLecturasPanel, createFirebaseSesion, serviciosFirebase, type SesionAdmin } from '@pia/datos/admin/firebase';
import type { DatosVisitas } from '@pia/datos/visitas';
import { crearLectorVisitas } from '@pia/datos/visitas/firebase';
import { BASE_VISITAS, CONFIG_ADMIN, ENTORNO, URL_SITIO_PUBLICO } from '@/config/firebase';

let sesionActual: SesionAdmin | null = null;
let datosActuales: AdminData | null = null;
let lecturasActuales: LecturasPanel | null = null;

export function sesion(): SesionAdmin {
  sesionActual ??= createFirebaseSesion(CONFIG_ADMIN);
  return sesionActual;
}

export function datos(): AdminData {
  datosActuales ??= createFirebaseAdminData(CONFIG_ADMIN, sesion());
  return datosActuales;
}

/** Lecturas baratas de solo lectura (paquetes públicos, total de una búsqueda de vehículos). */
export function lecturas(): LecturasPanel {
  lecturasActuales ??= createFirebaseLecturasPanel(CONFIG_ADMIN);
  return lecturasActuales;
}

/**
 * Etiqueta del entorno para la pastilla del menú ('' en producción: no se muestra). Producción es un
 * entorno cuyo nombre empieza por «prod» (p. ej. `--entorno produccion`).
 */
export const ETIQUETA_ENTORNO = /^prod/i.test(ENTORNO) ? ''
  : ENTORNO === 'dev' ? 'DESARROLLO'
    : ENTORNO === 'emulador' ? 'PRUEBAS LOCALES'
      : ENTORNO ? ENTORNO.toUpperCase() : 'DEMOSTRACIÓN';

/** Origen del sitio público de este entorno ('' si no se declaró): enlaces «Ver en el sitio público». */
export { URL_SITIO_PUBLICO };

export type { EstadoSesion, SesionAdmin } from '@pia/datos/admin/firebase';

let visitasActuales: DatosVisitas | null = null;

/**
 * Auditoría de visitas (Realtime Database por REST, con el token de la sesión del panel). Las reglas
 * (database.rules.json) deciden quién lee: la lista /visitas_acceso, no los roles de Firestore.
 */
export function visitas(): DatosVisitas {
  visitasActuales ??= crearLectorVisitas({
    rtdb: BASE_VISITAS,
    token: async () => (await serviciosFirebase(CONFIG_ADMIN).auth.currentUser?.getIdToken()) ?? null,
    uid: () => serviciosFirebase(CONFIG_ADMIN).auth.currentUser?.uid ?? ''
  });
  return visitasActuales;
}
