// Búsqueda tolerante de placas en el panel (Vehículos) y visibilidad publicada de las páginas.
//
// Búsqueda: solo decide QUÉ consultar; las reglas de placa salen de
// ../placa.ts (normalizePlate, plateCandidates, formatPlateInput) y no se repiten aquí.
//
// Nunca corrige una placa: devuelve placas candidatas a consultar, y el panel muestra solo las que
// existen tal como están guardadas.

import { TIPOS_PLACA_CONOCIDOS, formatPlateInput, normalizePlate, plateCandidates } from '../placa';
import { PAGE_KEYS, type PageKey } from '../tipos';
import { coerceBundle } from '../validacion';
import { PAGINAS_PORTAL } from './constantes';

export type BusquedaPlaca =
  /** Sin texto: listado normal (con o sin filtro de institución). */
  | { modo: 'todo' }
  /**
   * Inicio de placa con tipo («O-12», «O0-648BCB»): consulta por rango del id del documento. Si el
   * texto ya es una placa completa, `alternas` son las otras lecturas de la misma placa (M <-> MO,
   * como la consulta pública), que se leen aparte porque no comparten prefijo.
   */
  | { modo: 'prefijo'; prefijo: string; alternas: string[] }
  /**
   * Número sin tipo («123ABC», «648 bcb», «80296»): se prueban todos los tipos conocidos
   * (TIPOS_PLACA_CONOCIDOS de ../placa.ts: los de SAT y los no catalogados que existen en la flota
   * cargada, p. ej. E-602904) con el mismo número, M y MO incluidos. Un prefijo que no esté en esa
   * lista solo se encontraría escribiendo su tipo; test/placa-flota.test.ts impide que eso pase con
   * la flota recibida.
   */
  | { modo: 'sin-tipo'; placas: string[] };

/** Máximo de placas candidatas de una búsqueda sin tipo (Firestore admite 30 valores en `in`). */
export const MAX_PLACAS_SIN_TIPO = 30;

const NUMERO_ESTANDAR = /^\d{3}[A-Z]{3}$/;
const NUMERO_ANTIGUO = /^\d{3,6}$/;

export function busquedaPlaca(entrada: string | undefined): BusquedaPlaca {
  const crudo = (entrada ?? '').trim();
  if (!crudo) return { modo: 'todo' };
  const limpio = crudo.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (NUMERO_ESTANDAR.test(limpio) || NUMERO_ANTIGUO.test(limpio)) {
    const placas = [...new Set(TIPOS_PLACA_CONOCIDOS.flatMap((t) => plateCandidates(`${t}-${limpio}`)))];
    return { modo: 'sin-tipo', placas: placas.slice(0, MAX_PLACAS_SIN_TIPO) };
  }
  const placa = normalizePlate(crudo);
  if (placa) return { modo: 'prefijo', prefijo: placa, alternas: plateCandidates(placa).slice(1) };
  return { modo: 'prefijo', prefijo: formatPlateInput(crudo), alternas: [] };
}

/**
 * Visibilidad publicada de cada página a partir del payload del paquete público `pages_visibility`
 * (null si no existe): las claves ausentes toman `visiblePorDefecto` de PAGINAS_PORTAL.
 */
export function visibilidadDePaquete(payload: unknown): Record<PageKey, boolean> {
  const publicadas = coerceBundle('pages_visibility', payload)?.pages ?? {};
  const out = {} as Record<PageKey, boolean>;
  for (const k of PAGE_KEYS) {
    out[k] = publicadas[k] ?? PAGINAS_PORTAL.find((p) => p.clave === k)?.visiblePorDefecto ?? true;
  }
  return out;
}
