// Utilidades puras de exportación (sin DOM ni librerías): CSV según RFC 4180 con protección contra
// inyección de fórmulas (regla compartida con el panel, @pia/datos) y nombres de archivo seguros.

export { construirCsv, protegerCelda, type ValorCelda } from '@pia/datos';

/**
 * Nombre de archivo seguro: `<base>_<parte>_<AAAA-MM-DD>.<ext>`, solo [a-z0-9_-] (sin tildes, sin
 * rutas). `fecha` se inyecta para poder probarlo.
 */
export function nombreArchivo(partes: readonly string[], extension: string, fecha: Date = new Date()): string {
  const limpio = partes
    .map((p) => p.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, ''))
    .filter(Boolean)
    .join('_')
    .slice(0, 100);
  return `${limpio || 'exportacion'}_${fecha.toISOString().slice(0, 10)}.${extension}`;
}

/** Porcentaje con dos decimales y signo %, como en el sitio heredado (p. ej. "42.86%"). */
export function porcentaje(valor: number): string {
  return `${valor.toFixed(2)}%`;
}
