// Utilidades compartidas por los ports de Directorio y Canales (./directorio.ts, ./canales.ts):
// la misma semántica que las funciones internas de js/firebase/model.js (str, int, num, bool,
// byNumber) y la validación de contacto por campo (correo, teléfono, URL) del panel.

import { canalNoDisponible } from '../canales';
import { safeHref } from '../seguridad';
import { limpiarTexto } from './validacion';

export type Obj = Record<string, unknown>;
export type Campos = Record<string, string>;

/** str() de model.js: String() de cualquier valor, recortado (solo para la conversión de documentos). */
export function str(v: unknown, maxLen = 4000, fallback = ''): string {
  if (v === null || v === undefined) return fallback;
  // eslint-disable-next-line @typescript-eslint/no-base-to-string -- misma conversión que model.js
  return String(v).slice(0, maxLen);
}

/** int() de model.js (Number.parseInt sobre String(v)). */
export function int(v: unknown, min = 0, max = 1000000000, fallback = 0): number {
  const n = Number.parseInt(str(v), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

/** num() de model.js. */
export function num(v: unknown, min = -180, max = 180, fallback = 0): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

/** bool() de model.js. */
export function bool(v: unknown): boolean {
  if (typeof v === 'boolean') return v;
  const s = str(v).trim().toLowerCase();
  return v === 1 || s === '1' || s === 'true' || s === 'sí' || s === 'si';
}

export function esObjeto(v: unknown): v is Obj {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

/** byNumber() de model.js: orden numérico por un campo (los no numéricos cuentan como 0). */
export function porNumero(campo: string): (a: Obj, b: Obj) => number {
  return (a, b) => (Number(a[campo]) || 0) - (Number(b[campo]) || 0);
}

/** groupBy() de model.js: agrupa por el valor crudo del campo ('' si falta). */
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

// ---------------------------------------------------------------------------
// Validación por campo (mensajes listos para mostrar; las reglas siguen siendo la barrera real)
// ---------------------------------------------------------------------------

export function textoCampo(campos: Campos, nombre: string, valor: unknown, etiqueta: string, { min = 0, max }: { min?: number; max: number }): string {
  const t = limpiarTexto(valor);
  if (min > 0 && t.length < min) {
    campos[nombre] = min === 1 ? `${etiqueta} es obligatorio.` : `${etiqueta} debe tener al menos ${min} caracteres.`;
  } else if (t.length > max) {
    campos[nombre] = `${etiqueta} admite como máximo ${max} caracteres (tiene ${t.length}).`;
  }
  return t;
}

/** Dirección web absoluta http(s) aceptada por safeHref (sin espacios, comillas ni ángulos). */
export function esUrlWeb(t: string): boolean {
  const segura = safeHref(t);
  return Boolean(segura) && /^https?:\/\//i.test(segura) && /^https?:\/\//i.test(t);
}

/** URL opcional: vacía o http(s) absoluta de hasta `max` caracteres. */
export function urlCampo(campos: Campos, nombre: string, valor: unknown, etiqueta: string, { max, permitirNoDisponible = false }: { max: number; permitirNoDisponible?: boolean }): string {
  const t = limpiarTexto(valor);
  if (!t) return '';
  if (t.length > max) {
    campos[nombre] = `${etiqueta} admite como máximo ${max} caracteres (tiene ${t.length}).`;
  } else if (!(permitirNoDisponible && canalNoDisponible(t)) && !esUrlWeb(t)) {
    campos[nombre] = `${etiqueta} debe ser una sola dirección que empiece con http:// o https:// (sin espacios).`;
  }
  return t;
}

const CORREO_RE = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,24}$/;

/**
 * Correo opcional: uno o varios separados por coma o punto y coma («a@x.gob.gt, b@x.gob.gt»), cada
 * uno con formato válido. Con `permitirNoDisponible`, también «No disponible», «N/A»… (Canales).
 */
export function correoCampo(campos: Campos, nombre: string, valor: unknown, etiqueta: string, { max, permitirNoDisponible = false }: { max: number; permitirNoDisponible?: boolean }): string {
  const t = limpiarTexto(valor);
  if (!t) return '';
  if (t.length > max) {
    campos[nombre] = `${etiqueta} admite como máximo ${max} caracteres (tiene ${t.length}).`;
    return t;
  }
  if (permitirNoDisponible && canalNoDisponible(t)) return t;
  const partes = t.split(/[,;]/).map((p) => p.trim());
  const malos = partes.filter((p) => !CORREO_RE.test(p));
  if (malos.length) {
    campos[nombre] = partes.length > 1
      ? `${etiqueta}: «${malos[0] ?? ''}» no es un correo válido. Separe varios correos con coma.`
      : `${etiqueta} no tiene un formato válido (por ejemplo uip@institucion.gob.gt).`;
  }
  return t;
}

/** Teléfono opcional: texto libre con al menos un dígito («2374-3000 ext. 100», «PBX 1514»). */
export function telefonoCampo(campos: Campos, nombre: string, valor: unknown, etiqueta: string, { max, permitirNoDisponible = false }: { max: number; permitirNoDisponible?: boolean }): string {
  const t = limpiarTexto(valor);
  if (!t) return '';
  if (t.length > max) campos[nombre] = `${etiqueta} admite como máximo ${max} caracteres (tiene ${t.length}).`;
  else if (!(permitirNoDisponible && canalNoDisponible(t)) && !/\d/.test(t)) campos[nombre] = `${etiqueta} debe incluir al menos un número.`;
  else if (/[<>"`]/.test(t)) campos[nombre] = `${etiqueta} contiene caracteres no permitidos.`;
  return t;
}
