import { toText } from './texto';

// Reglas de placas guatemaltecas: FUENTE ÚNICA (sitio público, panel, semilla y cargador).
//
// test/placa.test.ts fija la tabla de casos y la compara con los resultados congelados del modelo
// heredado (test/oraculo-heredado.ts). Un cambio deliberado de regla obliga a actualizar esa tabla.
//
// El TIPO de placa no se valida contra una lista: normalizePlate acepta cualquier prefijo de 1 a 3
// letras, así que una placa con un tipo raro se guarda (veh_<placa>) y se consulta tal como está
// escrita. Las listas de abajo solo sirven para lo que necesita enumerar tipos: el formulario del
// panel y la búsqueda del panel por número sin tipo (busqueda-placa.ts).

/** Tipos de placa de SAT con nombre confirmado (las etiquetas viven en admin/constantes.ts). */
export const TIPOS_PLACA_CATALOGADOS = Object.freeze(['O', 'P', 'C', 'A', 'U', 'TC', 'M', 'MO', 'CD', 'CC', 'MI', 'DIS'] as const);

/**
 * Prefijos que aparecen en vehículos cargados (salida/vehiculos_publicos.json del 2026-12-16) y no
 * están en TIPOS_PLACA_CATALOGADOS. Se aceptan porque existen en los archivos recibidos, sin darles
 * un significado: en pantalla se rotulan «tipo no catalogado».
 * - `E`: E-602904, E-602914 (formato antiguo).
 * - `PO`: PO-495677 (formato antiguo). Puede ser `P0` de SAT con la O por el cero, pero la placa se
 *   conserva tal como llegó (sin correcciones silenciosas): se busca como PO.
 * Si una carga nueva trae otro prefijo, agréguelo aquí (test/placa-flota.test.ts lo exige).
 */
export const TIPOS_PLACA_NO_CATALOGADOS = Object.freeze(['E', 'PO'] as const);

/** Todos los tipos que el panel enumera: catalogados primero, luego los no catalogados. */
export const TIPOS_PLACA_CONOCIDOS: readonly string[] = Object.freeze([...TIPOS_PLACA_CATALOGADOS, ...TIPOS_PLACA_NO_CATALOGADOS]);

/**
 * Placa canónica en mayúsculas: `TIPO-123ABC` (estándar) o `TIPO-1234` (formato numérico antiguo).
 * Devuelve '' si el texto no coincide con ninguno de los dos formatos.
 *
 * Acepta la forma de SAT, que escribe el tipo con un cero detrás (`O0-648BCB`, `P0648BCB`): en el
 * formato estándar ese cero se quita (`O-648BCB`). El formato numérico antiguo no se toca
 * (`M0-80296` queda `M-080296`: no hay forma segura de saber si el cero es de SAT o del número).
 */
export function normalizePlate(raw: unknown): string {
  const clean = toText(raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) return '';
  const std = /^([A-Z]{1,3})(\d{3})([A-Z]{3})$/.exec(clean);
  if (std) return `${std[1]}-${std[2]}${std[3]}`;
  const sat = /^([A-Z]{1,3})0(\d{3})([A-Z]{3})$/.exec(clean);
  if (sat) return `${sat[1]}-${sat[2]}${sat[3]}`;
  const legacy = /^([A-Z]{1,3})(\d{3,6})$/.exec(clean);
  if (legacy) return `${legacy[1]}-${legacy[2]}`;
  return '';
}

/** Lectura de una placa escrita en la forma de SAT (ver lecturaSat). */
export interface LecturaSat {
  /** Tipo tal como lo escribe SAT, con el cero: `O0`, `M0`, `MO0`… */
  tipoSat: string;
  /**
   * Placas canónicas posibles. Una sola si la forma no es ambigua (`O0-948QXW` → `O-948QXW`); dos
   * para `M0`, que puede ser moto (`M-777QXW`) o moto oficial escrita con cero (`MO-777QXW`).
   */
  placas: readonly string[];
}

/**
 * ¿Es `raw` la forma de SAT del formato estándar (tipo + 0 + 123ABC)? Devuelve sus lecturas, o null
 * si no lo es (incluido el formato estándar sin cero y el numérico antiguo). Para el panel: el
 * operador debe ver en qué se convierte lo que escribió y, con `M0`, elegir entre M y MO (regla del
 * proyecto: `M0-` nunca se decide en silencio). normalizePlate no cambia: la búsqueda pública ya
 * prueba M y MO (plateCandidates).
 */
export function lecturaSat(raw: unknown): LecturaSat | null {
  const clean = toText(raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (/^[A-Z]{1,3}\d{3}[A-Z]{3}$/.test(clean)) return null;
  const sat = /^([A-Z]{1,3})0(\d{3}[A-Z]{3})$/.exec(clean);
  if (!sat) return null;
  const tipo = sat[1] ?? '';
  const numero = sat[2] ?? '';
  return Object.freeze({
    tipoSat: `${tipo}0`,
    placas: Object.freeze(tipo === 'M' ? [`M-${numero}`, `MO-${numero}`] : [`${tipo}-${numero}`])
  });
}

/**
 * Placas canónicas a consultar, en orden ([] si no es una placa). Las fuentes confunden moto (`M`,
 * que SAT escribe `M0`) con moto oficial (`MO`): para esos dos tipos se prueba también el otro con
 * el mismo número. Máximo dos candidatas; la primera es siempre la placa normalizada.
 */
export function plateCandidates(raw: unknown): string[] {
  const plate = normalizePlate(raw);
  if (!plate) return [];
  const dash = plate.indexOf('-');
  const type = plate.slice(0, dash);
  const number = plate.slice(dash + 1);
  if (type === 'M') return [plate, `MO-${number}`];
  if (type === 'MO') return [plate, `M-${number}`];
  return [plate];
}

/** ID del documento de un vehículo: `veh_` + placa canónica ('' si la placa no es válida). */
export function vehicleDocId(plate: unknown): string {
  const p = normalizePlate(plate);
  return p ? `veh_${p}` : '';
}

/**
 * Formato de presentación mientras la persona escribe: separa el tipo del número con un guion
 * (`o123abc` -> `O-123ABC`). No valida; para validar use normalizePlate.
 */
export function formatPlateInput(raw: unknown): string {
  const clean = toText(raw).toUpperCase().trim().replace(/[^A-Z0-9]/g, '');
  if (!clean) return '';
  const m = /^([A-Z]{1,3})([0-9A-Z]+)$/.exec(clean);
  return m ? `${m[1]}-${m[2]}` : clean;
}
