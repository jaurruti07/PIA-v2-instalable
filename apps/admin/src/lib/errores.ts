// Mensaje para mostrar a partir de cualquier error. Los de @pia/datos (ErrorDatos) ya vienen en
// español y sin detalles internos; cualquier otro se reemplaza por un mensaje genérico.
import { ErrorDatos, MENSAJES } from '@pia/datos/admin';

export function mensajeError(e: unknown): string {
  if (e instanceof ErrorDatos) return e.message;
  return 'No fue posible completar la operación. Intente de nuevo.';
}

/**
 * Mensaje para un formulario que sigue abierto tras el error: si la petición no llegó a salir, se aclara que
 * lo escrito no se perdió y que basta con volver a guardar. Si lo que faltó fue la respuesta, no se sabe si
 * se guardó, y eso es lo que dice el mensaje del error.
 */
export function mensajeErrorFormulario(e: unknown): string {
  if (e instanceof ErrorDatos && e.codigo === 'sin-conexion' && e.message === MENSAJES.sinConexion) {
    return 'No hay conexión con el servidor del panel, así que no se guardó. Lo que escribió se conserva en este formulario: cuando vuelva la conexión, pulse «Guardar» de nuevo.';
  }
  return mensajeError(e);
}

/** Aviso de «Guardar» sin cambios (Dialogo lo detecta antes; la capa de datos lo confirma con 'sin-cambios'). */
export const SIN_CAMBIOS = 'No hay cambios que guardar: el registro sigue igual.';

/** La capa de datos no escribió nada porque el formulario es igual a lo guardado (no es un error). */
export function esSinCambios(e: unknown): boolean {
  return e instanceof ErrorDatos && e.codigo === 'sin-cambios';
}

export function camposError(e: unknown): Record<string, string> {
  return e instanceof ErrorDatos ? e.campos : {};
}

export function esConflicto(e: unknown): boolean {
  return e instanceof ErrorDatos && (e.codigo === 'conflicto' || e.codigo === 'no-encontrado');
}
