import { toText } from './texto';

// Reglas de placas guatemaltecas: FUENTE ÚNICA para el sitio nuevo.
//
// js/firebase/model.js (panel de administración heredado) y js/pia-data.js (páginas heredadas)
// conservan sus copias en JavaScript; test/placa.test.ts verifica que las tres den el mismo
// resultado. Al cambiar una regla aquí, cambiarla también allá hasta que el panel se migre.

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
