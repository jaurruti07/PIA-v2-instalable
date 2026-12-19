// Utilidades puras del panel: huella de versión (control de concurrencia) y exportación CSV.

/** JSON estable: claves ordenadas, sin `updatedAt` (lo pone el servidor). */
export function jsonEstable(valor: unknown, omitir: ReadonlySet<string> = new Set(['updatedAt'])): string {
  if (Array.isArray(valor)) return `[${valor.map((v) => jsonEstable(v, omitir)).join(',')}]`;
  if (valor && typeof valor === 'object') {
    const obj = valor as Record<string, unknown>;
    return `{${Object.keys(obj).filter((k) => !omitir.has(k)).sort().map((k) => `${JSON.stringify(k)}:${jsonEstable(obj[k], omitir)}`).join(',')}}`;
  }
  return JSON.stringify(valor ?? null);
}

/**
 * Huella corta de un texto (cyrb53, 53 bits, en base 36). Sirve para detectar cambios entre la
 * lectura y la escritura (control de concurrencia optimista); NO es una función criptográfica.
 */
export function huella(texto: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** Versión de un registro: huella de sus datos más la marca de tiempo de su última escritura. */
export function versionDe(datos: unknown, marcaTiempo = ''): string {
  return `${huella(jsonEstable(datos))}.${marcaTiempo}`;
}

// ---------------------------------------------------------------------------
// CSV (misma regla que apps/publico/src/features/vehiculos/exportar/texto.ts; se duplica aquí
// porque el panel no puede importar del sitio público. Si se unifica, mover ambos a @pia/datos.)
// ---------------------------------------------------------------------------

const INICIO_FORMULA = /^[=+\-@\t\r]/;

/** Neutraliza la inyección de fórmulas (OWASP «CSV Injection») anteponiendo un apóstrofo. */
export function protegerCelda(valor: string): string {
  return INICIO_FORMULA.test(valor) ? `'${valor}` : valor;
}

export type ValorCelda = string | number;

function celdaCsv(valor: ValorCelda): string {
  const t = typeof valor === 'number' ? String(valor) : protegerCelda(valor);
  return `"${t.replace(/"/g, '""')}"`;
}

/** CSV con BOM UTF-8, comas, CRLF y todas las celdas entre comillas y protegidas. */
export function construirCsv(filas: readonly (readonly ValorCelda[])[], encabezados: readonly string[]): string {
  return `\uFEFF${[encabezados, ...filas].map((f) => f.map(celdaCsv).join(',')).join('\r\n')}\r\n`;
}

/** Nombre de archivo seguro `<partes>_<AAAA-MM-DD>.<ext>` (solo [a-z0-9_-]). */
export function nombreArchivo(partes: readonly string[], extension: string, fecha: Date = new Date()): string {
  const limpio = partes
    .map((p) => p.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, ''))
    .filter(Boolean)
    .join('_') || 'pia';
  return `${limpio}_${fecha.toISOString().slice(0, 10)}.${extension.replace(/[^a-z0-9]/gi, '')}`;
}
