// Textos editables desde el panel encima de los catálogos de mensajes del sitio.
//
// Dos fuentes, ambas escritas por el panel:
// - `texts_<módulo>`: clave del texto -> nuevo texto EN ESPAÑOL (el panel solo edita español).
// - `multilingual.i18n[<idioma heredado>]`: diccionario "término en español" -> traducción
//   (js/pia-i18n.js, EXACT_DICTIONARY; claves de idioma heredadas: en, kiche, qeqchi…).
//
// Regla (resolverTexto):
// - En español: el texto editado si lo hay; si no, el del catálogo.
// - En otro idioma:
//   1. si el diccionario del panel tiene el texto en español (editado o del catálogo), esa traducción;
//   2. si el catálogo del idioma tiene una traducción propia, esa;
//   3. si no (el catálogo cae al español), el español editado si lo hay, o el del catálogo.
//   Así, una edición en español nunca reemplaza una traducción existente, pero sí se ve donde el
//   idioma todavía muestra español.

export interface FuentesTexto {
  /** Idioma de la página ('es', 'en', 'quc'…). */
  idioma: string;
  /** Texto del catálogo en español. */
  es: string;
  /** Texto del catálogo en el idioma de la página (igual a `es` si no hay traducción). */
  traducido: string;
  /** Texto en español editado en el panel (`texts_*`, o un dato en español de un paquete). */
  editadoEs?: string | null;
  /** Diccionario del panel para el idioma de la página (término en español -> traducción). */
  diccionario?: Readonly<Record<string, string>> | null | undefined;
}

const PROHIBIDAS = new Set(['__proto__', 'constructor', 'prototype']);

function noVacio(v: string | null | undefined): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function buscar(diccionario: Readonly<Record<string, string>> | null | undefined, termino: string): string {
  if (!diccionario || !termino) return '';
  const clave = termino.trim();
  if (!Object.prototype.hasOwnProperty.call(diccionario, clave)) return '';
  const v = diccionario[clave];
  return noVacio(v) ? v : '';
}

export function resolverTexto(f: FuentesTexto): string {
  const espanol = noVacio(f.editadoEs) ? f.editadoEs : f.es;
  if (f.idioma === 'es') return espanol;
  const delPanel = buscar(f.diccionario, espanol) || buscar(f.diccionario, f.es);
  if (delPanel) return delPanel;
  if (f.traducido !== f.es) return f.traducido;
  return espanol;
}

/**
 * Diccionario del panel para un idioma (clave heredada: 'en', 'kiche'…), o null si no hay.
 * Acepta el payload del paquete `multilingual` ya validado (coerceBundle) o cualquier valor.
 */
export function diccionarioMultilingue(paquete: unknown, claveHeredada: string): Readonly<Record<string, string>> | null {
  if (typeof paquete !== 'object' || paquete === null) return null;
  const i18n = (paquete as { i18n?: unknown }).i18n;
  if (typeof i18n !== 'object' || i18n === null || !Object.prototype.hasOwnProperty.call(i18n, claveHeredada)) return null;
  const dic = (i18n as Record<string, unknown>)[claveHeredada];
  if (typeof dic !== 'object' || dic === null || Array.isArray(dic)) return null;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(dic)) {
    const clave = k.trim();
    if (PROHIBIDAS.has(clave) || typeof v !== 'string' || v.trim() === '') continue;
    out[clave] = v;
  }
  return Object.keys(out).length > 0 ? out : null;
}

/** Valor de texto en una ruta con puntos ('hero.title_prefix') dentro de un objeto de mensajes. */
export function valorEnRuta(obj: unknown, ruta: string): string | undefined {
  let actual: unknown = obj;
  for (const parte of ruta.split('.')) {
    if (typeof actual !== 'object' || actual === null || !Object.prototype.hasOwnProperty.call(actual, parte)) return undefined;
    actual = (actual as Record<string, unknown>)[parte];
  }
  return typeof actual === 'string' ? actual : undefined;
}
