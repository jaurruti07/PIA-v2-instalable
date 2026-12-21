// Caché de «Mi trabajo» en sessionStorage (dura lo que la pestaña, como la sesión): volver al inicio no
// lee nada. Se olvida después de cada escritura que avisa con useAvisarResultado (los números del
// inicio cambian) y con «Actualizar». Solo cifras y nombres de instituciones: nada que no vea la cuenta.
import type { LecturaMiTrabajo } from './miTrabajo';

// v3: la lectura lleva `paquetesConError` y `actividadError` (una caché anterior se descarta).
const CLAVE = 'pia_admin_mi_trabajo_v3';

export interface CacheMiTrabajo { uid: string; leido: string; lectura: LecturaMiTrabajo }

export function leerCacheMiTrabajo(uid: string): CacheMiTrabajo | null {
  try {
    const c = JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null') as CacheMiTrabajo | null;
    return c?.uid === uid ? c : null;
  } catch {
    return null;
  }
}

export function guardarCacheMiTrabajo(c: CacheMiTrabajo): void {
  try { sessionStorage.setItem(CLAVE, JSON.stringify(c)); } catch { /* sin almacenamiento: se vuelve a leer la próxima vez */ }
}

export function olvidarMiTrabajo(): void {
  try { sessionStorage.removeItem(CLAVE); } catch { /* nada que olvidar */ }
}
