// Conversión de documentos guardados a la forma JSON pública (la usan el servidor y el motor del panel).
// Port en TypeScript de las funciones equivalentes del modelo heredado (js/firebase/model.js, ya
// borrado: parseBundleDoc, vehicleDocToJson, sectorMapFromInstitutions, normalizeSector,
// toSafeDocId). Las pruebas las comparan con sus resultados congelados (test/oraculo-heredado.ts).

import { toText } from './texto';
import type { InstitucionVehicular } from './tipos';

function str(v: unknown, max = 4000): string {
  return toText(v).slice(0, max);
}

/** Lee el payload (JSON en texto) de un paquete publicado; null si no hay. */
export function parseBundleDoc(data: unknown): unknown {
  if (!data || typeof data !== 'object') return null;
  const payload = (data as { payload?: unknown }).payload;
  if (typeof payload !== 'string') return null;
  try {
    return JSON.parse(payload) as unknown;
  } catch {
    return null;
  }
}

/** ID de documento seguro: prefijo + texto sin tildes ni símbolos, máx. 120 caracteres. */
export function toSafeDocId(prefix: string, raw: unknown, idx = 0): string {
  const cleaned = toText(raw)
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `${prefix}_${cleaned || String(idx + 1)}`.slice(0, 120);
}

export function vehiculoInstitucionDocId(rawInstId: unknown): string {
  return toSafeDocId('vinst', rawInstId);
}

/** Sector homologado (los cuatro valores de SECTORES). */
export function normalizeSector(raw: unknown): string {
  const v = str(raw).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!v) return 'Otras dependencias';
  if (v.includes('ministerio')) return 'Ministerios';
  if (v.includes('secretar')) return 'Secretarías';
  if (v.includes('gobernacion')) return 'Gobernaciones Departamentales';
  return 'Otras dependencias';
}

/** Mapa docId de institución -> sector, para completar el sector de cada vehículo. */
export function sectorMapFromInstitutions(catalog: readonly Pick<InstitucionVehicular, 'id' | 'nombre' | 'sector'>[] = []): Map<string, string> {
  const m = new Map<string, string>();
  for (const i of catalog) m.set(vehiculoInstitucionDocId(i.id || i.nombre), str(i.sector));
  return m;
}

/** Documento de vehículo (`veh_{PLACA}`) -> forma JSON pública (sin chasis ni motor). */
export function vehicleDocToJson(d: Record<string, unknown>, sectorByInstDocId = new Map<string, string>()) {
  const plate = str(d.plate);
  const year = Number.parseInt(str(d.year), 10);
  return {
    id: plate,
    plate,
    plateType: str(d.plate_type),
    department: str(d.department),
    tipoInst: str(d.tipo_inst),
    sector: sectorByInstDocId.get(str(d.fk_institucion_doc_id)) || normalizeSector(d.tipo_inst),
    brand: str(d.brand),
    model: str(d.model),
    color: str(d.color),
    year: Number.isFinite(year) ? Math.max(0, Math.min(2100, year)) : 0,
    authorizedUse: str(d.authorized_use),
    vehicleType: str(d.vehicle_type),
    unidadEjecutora: str(d.unidad_ejecutora),
    lastUpdate: str(d.last_update)
  };
}
