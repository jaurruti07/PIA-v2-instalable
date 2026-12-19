// Conversión de valores para los documentos de Firestore (lado de escritura).
//
// Misma semántica que las utilidades internas del modelo heredado (js/firebase/model.js, ya borrado):
// `str` aplica String() a cualquier valor (un número o un booleano se guardan como texto) y `int`
// usa parseInt con límites. Es deliberadamente distinta de `toText`/`coerce*` del lado público
// (../texto.ts, ../validacion.ts), que descartan lo que no es texto: aquí se conserva el formato de
// los documentos que ya existen. Las pruebas de paridad (test/admin/*) lo fijan contra el oráculo
// del modelo heredado.

export type Obj = Record<string, unknown>;

/** String() de cualquier valor, recortado; `fallback` para null/undefined. */
export function str(v: unknown, maxLen = 4000, fallback = ''): string {
  if (v === null || v === undefined) return fallback;
  // eslint-disable-next-line @typescript-eslint/no-base-to-string -- formato de los documentos existentes: String() de cualquier valor
  return String(v).slice(0, maxLen);
}

/** Entero con límites (parseInt sobre str(v)); `fallback` si no es número. */
export function int(v: unknown, min = 0, max = 1000000000, fallback = 0): number {
  const n = Number.parseInt(str(v), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

/** Número con límites; `fallback` si no es finito. */
export function num(v: unknown, min = -180, max = 180, fallback = 0): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

/** true para true, 1, '1', 'true', 'sí', 'si' (sin distinguir mayúsculas). */
export function bool(v: unknown): boolean {
  if (typeof v === 'boolean') return v;
  const s = str(v).trim().toLowerCase();
  return v === 1 || s === '1' || s === 'true' || s === 'sí' || s === 'si';
}

export function esObjeto(v: unknown): v is Obj {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

/** Orden numérico por un campo (los no numéricos cuentan como 0). */
export function porNumero(campo: string): (a: Obj, b: Obj) => number {
  return (a, b) => (Number(a[campo]) || 0) - (Number(b[campo]) || 0);
}

/** Agrupa por el valor crudo del campo ('' si falta). */
export function agruparPor(lista: readonly Obj[], campo: string): Map<unknown, Obj[]> {
  const m = new Map<unknown, Obj[]>();
  for (const x of lista) {
    const k = x[campo] ?? '';
    const grupo = m.get(k);
    if (grupo) grupo.push(x);
    else m.set(k, [x]);
  }
  return m;
}
