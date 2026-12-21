// Mensajes de validación por campo con concordancia de género y número, en un solo lugar.
//
// Las etiquetas de los campos se escriben con su artículo («El nombre», «La institución», «Las
// siglas»); de ese artículo sale la concordancia: «Las siglas son obligatorias», «La institución es
// obligatoria», «El nombre es obligatorio». Sin artículo se toma masculino y el número por la «s»
// final («Otros canales son obligatorios»).
//
// Regla de los textos con mínimo: un campo VACÍO siempre dice que es obligatorio (aunque el mínimo
// sea de 2 o 3 caracteres); «debe tener al menos N caracteres» solo cuando se escribió algo.

import { problemaCaracteres } from '../caracteres';
import { limpiarTexto } from './limpiar-texto';

type Campos = Record<string, string>;

interface Concordancia {
  femenino: boolean;
  plural: boolean;
}

/** Género y número de una etiqueta a partir de su artículo inicial. */
export function concordanciaDe(etiqueta: string): Concordancia {
  const primera = etiqueta.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  if (primera === 'la' || primera === 'una') return { femenino: true, plural: false };
  if (primera === 'las' || primera === 'unas') return { femenino: true, plural: true };
  if (primera === 'el' || primera === 'un') return { femenino: false, plural: false };
  if (primera === 'los' || primera === 'unos') return { femenino: false, plural: true };
  return { femenino: false, plural: /s$/i.test(etiqueta.trim().split(/\s+/)[0] ?? '') };
}

function verbo(c: Concordancia, singular: string, plural: string): string {
  return c.plural ? plural : singular;
}

/** «El nombre es obligatorio.» / «Las siglas son obligatorias.» */
export function mensajeObligatorio(etiqueta: string): string {
  const c = concordanciaDe(etiqueta);
  const adjetivo = `obligatori${c.femenino ? 'a' : 'o'}${c.plural ? 's' : ''}`;
  return `${etiqueta} ${verbo(c, 'es', 'son')} ${adjetivo}.`;
}

/** «El nombre debe tener al menos 3 caracteres.» / «Las siglas deben tener…». */
export function mensajeMinimo(etiqueta: string, min: number): string {
  return `${etiqueta} ${verbo(concordanciaDe(etiqueta), 'debe', 'deben')} tener al menos ${min} caracteres.`;
}

/** «Las siglas admiten como máximo 20 caracteres (tienen 25).» */
export function mensajeMaximo(etiqueta: string, max: number, largo?: number): string {
  const c = concordanciaDe(etiqueta);
  const extra = largo === undefined ? '' : ` (${verbo(c, 'tiene', 'tienen')} ${largo})`;
  return `${etiqueta} ${verbo(c, 'admite', 'admiten')} como máximo ${max} caracteres${extra}.`;
}

/**
 * Texto de un campo con mínimo y máximo de caracteres; registra el error en `campos` y devuelve el
 * texto limpio (sin caracteres de control ni espacios de más).
 */
export function textoAcotado(campos: Campos, nombre: string, valor: unknown, etiqueta: string, { min = 0, max }: { min?: number; max: number }): string {
  const t = limpiarTexto(valor);
  if (min > 0 && !t) campos[nombre] = mensajeObligatorio(etiqueta);
  else if (min > 0 && t.length < min) campos[nombre] = mensajeMinimo(etiqueta, min);
  else if (t.length > max) campos[nombre] = mensajeMaximo(etiqueta, max, t.length);
  else {
    const problema = problemaCaracteres(t);
    if (problema) campos[nombre] = `${etiqueta} ${problema}`;
  }
  return t;
}
