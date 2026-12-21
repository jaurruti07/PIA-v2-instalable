// Utilidades internas de los módulos Tableros, Riesgo en la Mira y Métricas de portada
// (./tableros.ts, ./riesgo.ts, ./metricas.ts). No se exportan desde el índice del paquete.
//
// str/int/bool vienen de ./conversion.ts (mismo formato que los documentos existentes).
// texto/urlHttp/fallar siguen las mismas convenciones que ./validacion.ts (error por campo, sin
// recortes silenciosos).

import { problemaAscii } from '../caracteres';
import { safeHref } from '../seguridad';
import { ErrorDatos } from './errores';
import { limpiarTexto } from './limpiar-texto';
import { mensajeMaximo, mensajeObligatorio, textoAcotado } from './mensajes-campo';

export type Campos = Record<string, string>;
export { bool, esObjeto, int, porNumero, str, type Obj } from './conversion';

/** Fecha de hoy AAAA-MM-DD (todayIso del panel heredado, en UTC). */
export function hoyIso(fecha: Date = new Date()): string {
  return fecha.toISOString().slice(0, 10);
}

/** Texto obligatorio u opcional con límites; registra el error en `campos` (ver ./mensajes-campo.ts). */
export const texto = textoAcotado;

/** Dirección http(s) absoluta (la acepta safeHref), con máximo de caracteres. */
export function urlHttp(campos: Campos, nombre: string, valor: unknown, etiqueta: string, { obligatoria = false, max = 700 } = {}): string {
  const t = limpiarTexto(valor);
  if (!t) {
    if (obligatoria) campos[nombre] = mensajeObligatorio(etiqueta);
    return '';
  }
  if (problemaAscii(t)) {
    campos[nombre] = problemaAscii(t);
    return t;
  }
  const segura = safeHref(t);
  if (!segura || !/^https?:\/\//i.test(segura)) {
    campos[nombre] = `${etiqueta} debe ser una dirección completa que empiece con http:// o https://.`;
    return '';
  }
  if (t.length > max) campos[nombre] = mensajeMaximo(etiqueta, max, t.length);
  return t;
}

/** Valor de una lista cerrada; '' o fuera de la lista es un error del campo. */
export function opcion<T extends string>(campos: Campos, nombre: string, valor: unknown, opciones: readonly T[], etiqueta: string): T {
  const t = limpiarTexto(valor);
  if (!(opciones as readonly string[]).includes(t)) {
    campos[nombre] = t ? `${etiqueta}: elija una de las opciones de la lista.` : `${mensajeObligatorio(etiqueta)} Elija una opción de la lista.`;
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
