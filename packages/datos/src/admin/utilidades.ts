// Utilidades puras del panel: huella de versión (control de concurrencia), exportación CSV, nombres
// de archivo y búsqueda en las listas.

import { NOMBRES_PANTALLA, type Pantalla } from './permisos';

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
// CSV (regla compartida con el sitio público: ../csv.ts)
// ---------------------------------------------------------------------------

export { construirCsv, protegerCelda, type ValorCelda } from '../csv';

/** Nombre de archivo seguro `<partes>_<AAAA-MM-DD>.<ext>` (solo [a-z0-9_-]). */
export function nombreArchivo(partes: readonly string[], extension: string, fecha: Date = new Date()): string {
  const limpio = partes
    .map((p) => p.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, ''))
    .filter(Boolean)
    .join('_') || 'pia';
  return `${limpio}_${fecha.toISOString().slice(0, 10)}.${extension.replace(/[^a-z0-9]/gi, '')}`;
}

/**
 * Archivo exportado desde una pantalla, con el nombre del menú y la fecha: «Canales» ->
 * `canales_2026-12-20.csv`; «Tu Gobierno en Números» -> `tu_gobierno_en_numeros_2026-12-20.json`.
 */
export function nombreArchivoPantalla(pantalla: Pantalla, extension: string, extra: readonly string[] = [], fecha: Date = new Date()): string {
  return nombreArchivo([NOMBRES_PANTALLA[pantalla], ...extra], extension, fecha);
}

// ---------------------------------------------------------------------------
// Búsqueda en las listas del panel
// ---------------------------------------------------------------------------

/** Texto para comparar en búsquedas: sin tildes ni diéresis, en minúsculas y con espacios simples. */
export function normalizarBusqueda(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Búsqueda de las listas del panel (Directorio, Canales, Tableros, Riesgo, Usuarios, Bitácora…): sin
 * distinguir tildes ni mayúsculas y con varias palabras en cualquier orden. «educacion» encuentra
 * «Educación» y «Ministerio Finanzas» encuentra «Ministerio de Finanzas Públicas». Consulta vacía:
 * todo coincide.
 */
export function coincideBusqueda(consulta: string, campos: readonly unknown[]): boolean {
  const palabras = normalizarBusqueda(consulta).split(' ').filter(Boolean);
  if (!palabras.length) return true;
  const texto = normalizarBusqueda(campos.map((c) => (typeof c === 'string' || typeof c === 'number' ? String(c) : '')).join(' '));
  return palabras.every((p) => texto.includes(p));
}
