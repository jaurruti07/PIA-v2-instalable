// Utilidades puras de exportación (sin DOM ni librerías): protección contra inyección de fórmulas,
// CSV según RFC 4180 y nombres de archivo seguros. Se pueden probar en Node.

/** Caracteres que hacen que Excel, LibreOffice o Sheets interpreten una celda como fórmula. */
const INICIO_FORMULA = /^[=+\-@\t\r]/;

/**
 * Neutraliza la inyección de fórmulas (OWASP "CSV Injection"): si el texto empieza con = + - @,
 * tabulador o retorno de carro, se antepone un apóstrofo para que se muestre como texto.
 * Los números se exportan como números y no pasan por aquí.
 */
export function protegerCelda(valor: string): string {
  return INICIO_FORMULA.test(valor) ? `'${valor}` : valor;
}

export type ValorCelda = string | number;

function celdaCsv(valor: ValorCelda): string {
  const texto = typeof valor === 'number' ? String(valor) : protegerCelda(valor);
  // RFC 4180: siempre entre comillas dobles, duplicando las comillas internas.
  return `"${texto.replace(/"/g, '""')}"`;
}

/**
 * Contenido CSV: BOM UTF-8 (para que Excel reconozca las tildes), separador coma, fin de línea
 * CRLF (RFC 4180), todas las celdas entre comillas y protegidas contra fórmulas.
 */
export function construirCsv(filas: readonly (readonly ValorCelda[])[], encabezados: readonly string[]): string {
  const lineas = [encabezados, ...filas].map((fila) => fila.map(celdaCsv).join(','));
  return `\uFEFF${lineas.join('\r\n')}\r\n`;
}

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
