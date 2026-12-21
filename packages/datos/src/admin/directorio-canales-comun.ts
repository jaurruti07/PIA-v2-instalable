// Utilidades compartidas por los ports de Directorio y Canales (./directorio.ts, ./canales.ts):
// la conversión de valores (./conversion.ts) y la validación de contacto por campo (correo, teléfono,
// URL) del panel.

import { canalNoDisponible } from '../canales';
import { problemaAscii, problemaTelefono } from '../caracteres';
import { safeHref } from '../seguridad';
import { limpiarTexto } from './limpiar-texto';
import { mensajeMaximo, textoAcotado } from './mensajes-campo';

export type Campos = Record<string, string>;
export { agruparPor, bool, int, num, porNumero, str, type Obj } from './conversion';

// ---------------------------------------------------------------------------
// Validación por campo (mensajes listos para mostrar; las reglas siguen siendo la barrera real)
// ---------------------------------------------------------------------------

/** Texto con mínimo y máximo de caracteres (ver ./mensajes-campo.ts). */
export const textoCampo = textoAcotado;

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
    campos[nombre] = mensajeMaximo(etiqueta, max, t.length);
  } else if (problemaAscii(t)) {
    campos[nombre] = problemaAscii(t);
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
    campos[nombre] = mensajeMaximo(etiqueta, max, t.length);
    return t;
  }
  if (problemaAscii(t)) {
    campos[nombre] = problemaAscii(t, etiqueta);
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

/**
 * Palabras que admite un teléfono además de números y signos: extensiones, PBX y «y»/«o» entre números
 * («2374-3000 ext. 100 y 101», «PBX: 1504», «7766 1366 o 7766 7187, extensión 111»), como en los datos.
 */
/** Teléfono opcional: texto corto sin invisibles ni otros alfabetos (problemaTelefono de ../caracteres). */
export function telefonoCampo(campos: Campos, nombre: string, valor: unknown, etiqueta: string, { max, permitirNoDisponible = false }: { max: number; permitirNoDisponible?: boolean }): string {
  const t = limpiarTexto(valor);
  if (!t) return '';
  if (t.length > max) campos[nombre] = mensajeMaximo(etiqueta, max, t.length);
  else if (!(permitirNoDisponible && canalNoDisponible(t))) {
    const problema = problemaTelefono(t);
    if (problema) campos[nombre] = `${etiqueta} ${problema}`;
  }
  return t;
}
