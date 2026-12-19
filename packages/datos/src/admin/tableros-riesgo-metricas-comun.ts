// Utilidades internas de los módulos Tableros, Riesgo en la Mira y Métricas del portal
// (./tableros.ts, ./riesgo.ts, ./metricas.ts). No se exportan desde el índice del paquete.
//
// str/int/bool replican exactamente las de js/firebase/model.js (String() de cualquier valor,
// parseInt con límites): las pruebas de paridad comparan la salida con la del modelo heredado.
// texto/urlHttp/fallar siguen las mismas convenciones que ./validacion.ts (error por campo, sin
// recortes silenciosos).

import { safeHref } from '../seguridad';
import { ErrorDatos } from './errores';
import { limpiarTexto } from './validacion';

export type Obj = Record<string, unknown>;
export type Campos = Record<string, string>;

export function str(v: unknown, maxLen = 4000, fallback = ''): string {
  if (v === null || v === undefined) return fallback;
  // eslint-disable-next-line @typescript-eslint/no-base-to-string -- misma conversión que model.js
  return String(v).slice(0, maxLen);
}

export function int(v: unknown, min = 0, max = 1000000000, fallback = 0): number {
  const n = Number.parseInt(str(v), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function bool(v: unknown): boolean {
  if (typeof v === 'boolean') return v;
  const s = str(v).trim().toLowerCase();
  return v === 1 || s === '1' || s === 'true' || s === 'sí' || s === 'si';
}

export function esObjeto(v: unknown): v is Obj {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

/** Orden numérico por un campo (byNumber de model.js). */
export function porNumero(campo: string): (a: Obj, b: Obj) => number {
  return (a, b) => (Number(a[campo]) || 0) - (Number(b[campo]) || 0);
}

/** Fecha de hoy AAAA-MM-DD (todayIso del panel heredado, en UTC). */
export function hoyIso(fecha: Date = new Date()): string {
  return fecha.toISOString().slice(0, 10);
}

/** Texto obligatorio u opcional con límites; registra el error en `campos` (no recorta). */
export function texto(campos: Campos, nombre: string, valor: unknown, etiqueta: string, { min = 0, max }: { min?: number; max: number }): string {
  const t = limpiarTexto(valor);
  if (min > 0 && t.length < min) {
    campos[nombre] = min === 1 ? `${etiqueta} es obligatorio.` : `${etiqueta} debe tener al menos ${min} caracteres.`;
  } else if (t.length > max) {
    campos[nombre] = `${etiqueta} admite como máximo ${max} caracteres (tiene ${t.length}).`;
  }
  return t;
}

/** Dirección http(s) absoluta (la acepta safeHref), con máximo de caracteres. */
export function urlHttp(campos: Campos, nombre: string, valor: unknown, etiqueta: string, { obligatoria = false, max = 700 } = {}): string {
  const t = limpiarTexto(valor);
  if (!t) {
    if (obligatoria) campos[nombre] = `${etiqueta} es obligatoria.`;
    return '';
  }
  const segura = safeHref(t);
  if (!segura || !/^https?:\/\//i.test(segura)) {
    campos[nombre] = `${etiqueta} debe ser una dirección completa que empiece con http:// o https://.`;
    return '';
  }
  if (t.length > max) campos[nombre] = `${etiqueta} admite como máximo ${max} caracteres (tiene ${t.length}).`;
  return t;
}

/** Valor de una lista cerrada; '' o fuera de la lista es un error del campo. */
export function opcion<T extends string>(campos: Campos, nombre: string, valor: unknown, opciones: readonly T[], etiqueta: string): T {
  const t = limpiarTexto(valor);
  if (!(opciones as readonly string[]).includes(t)) {
    campos[nombre] = `${etiqueta}: elija una de las opciones de la lista.`;
    return (opciones[0] ?? '') as T;
  }
  return t as T;
}

/** Lanza ErrorDatos('validacion') con los errores por campo, si hay. */
export function fallar(campos: Campos): void {
  const claves = Object.keys(campos);
  if (claves.length) {
    throw new ErrorDatos('validacion', claves.length === 1 ? (campos[claves[0] ?? ''] ?? '') : `Revise los ${claves.length} campos marcados.`, campos);
  }
}
