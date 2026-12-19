// CSV seguro para las exportaciones del sitio público y del panel (una sola regla para ambos).

/** Caracteres que hacen que Excel, LibreOffice o Sheets interpreten una celda como fórmula. */
const INICIO_FORMULA = /^[=+\-@\t\r]/;

/**
 * Neutraliza la inyección de fórmulas (OWASP «CSV Injection»): si el texto empieza con = + - @,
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
