// Mensaje para mostrar a partir de cualquier error. Los de @pia/datos (ErrorDatos) ya vienen en
// español y sin detalles internos; cualquier otro se reemplaza por un mensaje genérico.
import { ErrorDatos } from '@pia/datos/admin';

export function mensajeError(e: unknown): string {
  if (e instanceof ErrorDatos) return e.message;
  return 'No fue posible completar la operación. Intente de nuevo.';
}

export function camposError(e: unknown): Record<string, string> {
  return e instanceof ErrorDatos ? e.campos : {};
}

export function esConflicto(e: unknown): boolean {
  return e instanceof ErrorDatos && (e.codigo === 'conflicto' || e.codigo === 'no-encontrado');
}
