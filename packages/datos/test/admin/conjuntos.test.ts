// Conjuntos completos (src/admin/conjuntos.ts), que usan la semilla, la guardia del emulador, el
// cargador de la flota y «Exportar todo»: equivalencia con el modelo heredado (datasetsToDocs,
// buildBundle(s), docsToDatasets, dedupeVehiclesByPlate, countVehiclesByInstitution y el asistente)
// sobre toda la semilla y casos borde, contra sus resultados congelados (../oraculo-heredado.ts).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CONJUNTOS_EXPORTACION, COLECCIONES_HIJAS, conjuntosADocs, conjuntosExportacion, configAsistenteADocs,
  conocimientoAsistenteADocs, contarVehiculosPorInstitucion, deduplicarVehiculos, paqueteDeConjuntos,
  paquetesDeConjuntos, type ConjuntosJson
} from '../../src/admin/conjuntos';
import { vehiculoADoc } from '../../src/admin/modelo';
import { BUNDLE_KEYS } from '../../src/tipos';
import { heredado } from '../oraculo-heredado';

type Obj = Record<string, unknown>;

const leer = (ruta: string): unknown => JSON.parse(readFileSync(new URL(ruta, import.meta.url), 'utf8'));
const semilla = (nombre: string, porDefecto: unknown): unknown => {
  try {
    return leer(`../../../../scripts/firebase/datos-iniciales/${nombre}`);
  } catch {
    return porDefecto;
  }
};

// Misma lectura que la carga inicial (apps/servidor/src/bd/semilla.ts), más el asistente apagado.
const ds = {
  canales: semilla('canales.json', []),
  directorio: semilla('directorio.json', []),
  tableros: semilla('tableros.json', []),
  riesgo: semilla('riesgo.json', { years: {}, riesgosFrecuentes: [] }),
  vehiculos: semilla('vehiculos-demo.json', { catalogInstituciones: [], vehicles: [] }),
  portal: semilla('portal.json', {}),
  pagesVisibility: semilla('pages_visibility.json', {}),
  canalesSettings: semilla('canales_settings.json', {}),
  uiConfig: semilla('modules_ui_config.json', {}),
  texts: {
    portal: semilla('portal_texts.json', {}),
    directorio: semilla('module_texts_directorio.json', {}),
    tableros: semilla('module_texts_tableros.json', {}),
    canales: semilla('module_texts_canales.json', {}),
    riesgo: semilla('module_texts_riesgo.json', {})
  },
  multilingual: semilla('multilingual_guide.json', {}),
  chatbotKnowledge: semilla('chatbot_knowledge.json', []),
  chatbotSettings: { ...(semilla('chatbot_settings.json', {}) as Obj), enabled: false }
} as ConjuntosJson;

const docsSemilla = conjuntosADocs(ds);
const porColeccion: Record<string, Obj[]> = {};
for (const d of docsSemilla) (porColeccion[d.collection] ??= []).push(d.data);

describe('carga inicial: conjuntosADocs = datasetsToDocs', () => {
  it('toda la semilla da los mismos documentos, en el mismo orden', () => {
    expect(docsSemilla.length).toBeGreaterThan(1000);
    expect(docsSemilla).toEqual(heredado('datasetsToDocs', ds));
  });

  it('colecciones hijas = CHILD_COLLECTIONS', () => {
    expect([...COLECCIONES_HIJAS]).toEqual(heredado('CHILD_COLLECTIONS'));
  });

  it('conjuntos vacíos o parciales', () => {
    expect(conjuntosADocs({})).toEqual(heredado('datasetsToDocs', {}));
    expect(conjuntosADocs({ texts: { portal: { overrides: { a: 1 } } }, canales: [] })).toEqual(
      heredado('datasetsToDocs', { texts: { portal: { overrides: { a: 1 } } }, canales: [] }));
  });
});

describe('paquetes públicos: paquetesDeConjuntos = buildBundles', () => {
  it('los 15 paquetes de la semilla son idénticos', () => {
    const nuestros = paquetesDeConjuntos(ds);
    expect(nuestros.map((p) => p.id)).toEqual([...BUNDLE_KEYS]);
    expect(nuestros).toEqual(heredado('buildBundles', ds));
  });

  it('vehiculos_instituciones con los totales de otra flota (guardia del emulador)', () => {
    const vehicleCounts = { vinst_Ministerio_de_Educacion: 7, vinst_inexistente: 3 };
    expect(paqueteDeConjuntos('vehiculos_instituciones', { ...ds, vehicleCounts }))
      .toEqual(heredado('buildBundle', 'vehiculos_instituciones', { ...ds, vehicleCounts }));
  });

  it.each([
    ['canales', { canales: [{ id: 1, institucion: 'X', tipo: 'Ministerios' }] }],
    ['canales', { canales: [] }],
    ['directorio', { directorio: [] }],
    ['texts_riesgo', {}],
    ['pages_visibility', { pagesVisibility: { pages: { vehiculos: 'sí' }, updatedBy: 'x@y.gt' } }]
  ] as const)('%s con datos mínimos (pruebas de reglas)', (clave, datos) => {
    expect(paqueteDeConjuntos(clave, datos)).toEqual(heredado('buildBundle', clave, datos));
  });

  it('clave desconocida: error', () => {
    expect(() => paqueteDeConjuntos('otra' as never, ds)).toThrow(/desconocida/);
  });
});

describe('«Exportar todo»: conjuntosExportacion = docsToDatasets', () => {
  // Conjuntos sin equivalente en el heredado (se prueban en respaldo-completo.test.ts).
  const NUEVOS = new Set(['textosI18n', 'usuarios', 'flota']);
  const heredados = () => Object.keys(CONJUNTOS_EXPORTACION).filter((n) => !NUEVOS.has(n));

  it('todos los conjuntos desde las colecciones de la semilla', () => {
    const nombres = heredados();
    const esperado = heredado('docsToDatasets', porColeccion) as Obj;
    expect(conjuntosExportacion(porColeccion, nombres)).toEqual(Object.fromEntries(nombres.map((n) => [n, esperado[n]])));
  });

  it('colecciones vacías', () => {
    const nombres = heredados();
    const esperado = heredado('docsToDatasets', {}) as Obj;
    expect(conjuntosExportacion({}, nombres)).toEqual(Object.fromEntries(nombres.map((n) => [n, esperado[n]])));
  });
});

describe('vehículos: deduplicación y conteo', () => {
  const vehiculos = [
    { plate: 'O-123ABC', lastUpdate: '2026-01-01', brand: 'A' },
    { plate: 'o 123 abc', lastUpdate: '2026-02-01', brand: 'B' },
    { plate: 'O0-123ABC', lastUpdate: '2026-02-01', brand: 'C' },
    { plate: 'P-001AAA', last_update: 'no-es-fecha' },
    { plate: 'P-001AAA' },
    { plate: 'basura' },
    null,
    'texto'
  ];

  it('deduplicarVehiculos = dedupeVehiclesByPlate', () => {
    const viejo = heredado('dedupeVehiclesByPlate', vehiculos) as { vehicles: unknown[]; skipped: unknown[] };
    const nuevo = deduplicarVehiculos(vehiculos);
    expect(nuevo.vehiculos).toEqual(viejo.vehicles);
    expect(nuevo.omitidos).toEqual(viejo.skipped);
    const semillaVieja = heredado('dedupeVehiclesByPlate', ds.vehiculos?.vehicles) as { vehicles: unknown[]; skipped: unknown[] };
    expect(deduplicarVehiculos(ds.vehiculos?.vehicles).vehiculos).toEqual(semillaVieja.vehicles);
  });

  it('contarVehiculosPorInstitucion = countVehiclesByInstitution', () => {
    const docs = [...(porColeccion.pia_vehiculos ?? []), { fk_institucion_doc_id: '' }, { fk_institucion_doc_id: null }, {}];
    expect(contarVehiculosPorInstitucion(docs)).toEqual(heredado('countVehiclesByInstitution', docs));
  });

  it('vehiculoADoc con la forma del cargador de la flota (exportación de prueba)', () => {
    const exp = leer('../../../../tests/fixtures/vehiculos-publicos.fixture.json') as { generado: string; vehiculos: Obj[] };
    for (const v of exp.vehiculos) {
      const entrada = {
        plate: v.placa, plateType: v.tipo_placa, department: v.institucion_nombre, tipoInst: v.institucion_tipo,
        brand: v.marca, model: v.linea, color: v.color, year: /^\d{4}$/.test(String(v.modelo)) ? Number(v.modelo) : 0,
        authorizedUse: '', vehicleType: v.tipo_vehiculo, unidadEjecutora: v.unidad_ejecutora, lastUpdate: exp.generado,
        fk_institucion_doc_id: 'vinst_X'
      };
      expect(vehiculoADoc(entrada)).toEqual(heredado('vehicleToDoc', entrada));
    }
  });
});

describe('asistente (apagado): documentos = chatbot*ToDocs', () => {
  it('semilla y casos borde', () => {
    const conocimiento = [...(ds.chatbotKnowledge as unknown[]), {}, null, { id: 'Ñandú / x', keywords: 'no', title: 'x'.repeat(400) }];
    expect(conocimientoAsistenteADocs(conocimiento)).toEqual(heredado('chatbotKnowledgeToDocs', conocimiento));
    for (const c of [ds.chatbotSettings, {}, { temperature: 9, maxTokens: 'x', enabled: 0, features: { a: 1, b: '' } }]) {
      expect(configAsistenteADocs(c)).toEqual(heredado('chatbotSettingsToDocs', c));
    }
  });
});
