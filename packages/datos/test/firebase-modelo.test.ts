import { describe, expect, it } from 'vitest';
import { parseBundleDoc, sectorMapFromInstitutions, toSafeDocId, vehicleDocToJson } from '../src/firebase/modelo';
import { heredado } from './oraculo-heredado';

const doc = {
  plate: 'O-001BBH', plate_type: 'O', department: 'Ministerio de Educación', tipo_inst: 'Ministerio',
  fk_institucion_doc_id: 'vinst_Ministerio_de_Educacion', brand: 'ISUZU', model: 'NPR', color: 'BLANCO',
  year: 2008, authorized_use: '', vehicle_type: 'CAMIÓN', unidad_ejecutora: 'DIGEF', last_update: '2026-12-18', chasis: 'NO-PUBLICO'
};

describe('conversión de documentos (igual al modelo heredado)', () => {
  it('vehicleDocToJson no expone campos internos y coincide con la versión heredada', () => {
    const catalogo = [{ id: 'Ministerio de Educación', nombre: 'Ministerio de Educación', sector: 'Ministerios' }];
    const nuevo = vehicleDocToJson(doc, sectorMapFromInstitutions(catalogo));
    expect(nuevo).toEqual(heredado('vehicleDocToJson', doc, heredado('sectorMapFromInstitutions', catalogo)));
    expect(JSON.stringify(nuevo)).not.toContain('NO-PUBLICO');
    expect(nuevo.sector).toBe('Ministerios');
  });

  it('sin catálogo deduce el sector del tipo de institución', () => {
    expect(vehicleDocToJson({ ...doc, tipo_inst: 'Secretaría' }).sector).toBe('Secretarías');
  });

  it('toSafeDocId coincide con la versión heredada', () => {
    for (const s of ['Ministerio de Educación', '  ', 'A/B ñ', 'x'.repeat(300)]) {
      expect(toSafeDocId('vinst', s)).toBe(heredado('toSafeDocId', 'vinst', s));
    }
  });

  it('parseBundleDoc tolera documentos dañados', () => {
    expect(parseBundleDoc({ payload: '{"a":1}' })).toEqual({ a: 1 });
    expect(parseBundleDoc({ payload: '{no-json' })).toBeNull();
    expect(parseBundleDoc(null)).toBeNull();
  });
});
