// Paridad del port en TypeScript (src/admin/modelo.ts) con el modelo heredado (js/firebase/model.js,
// ya borrado), por medio de sus resultados congelados (../oraculo-heredado.ts).
import { describe, expect, it } from 'vitest';
import { heredado } from '../oraculo-heredado';
import {
  COLECCIONES, MODULOS, MODULOS_DE_PAQUETE, bitacoraADoc, docABitacora, docAPerfil, docsACatalogo, docsAVisibilidad,
  institucionADocs, paqueteADoc, puedeGestionar, usuarioADoc, vehiculoADoc, visibilidadADocs, type PerfilOperador
} from '../../src/admin';
import { BUNDLE_KEYS } from '../../src/tipos';

const instituciones = [
  { docId: 'vinst_Ministerio_de_Educacion', id: 'Ministerio de Educación', nombre: 'Ministerio de Educación' },
  { docId: 'vinst_SAT', id: 'SAT', nombre: 'Superintendencia de Administración Tributaria' }
];

const vehiculos = [
  { plate: 'o-123abc', plateType: 'O', department: 'Ministerio de Educación', tipoInst: 'Ministerio', brand: 'TOYOTA', model: 'HILUX', color: 'BLANCO', year: 2019, authorizedUse: 'Oficial', vehicleType: 'PICK-UP', unidadEjecutora: 'DIGEF', lastUpdate: '2026-12-18T00:00:00Z' },
  { plate: 'O0-648BCB', department: 'Superintendencia de Administración Tributaria', year: '1850' },
  { plate: 'P-1234', institucion: 'SAT', year: 'abc', brand: 'x'.repeat(300) },
  { plate: 'no es placa' },
  { plate: 'M-358FBQ', department: '', year: 2101 },
  { plate: 'C-001AAA', department: 'Otra', fk_institucion_doc_id: 'vinst_X' }
];

describe('vehiculoADoc = vehicleToDoc', () => {
  it.each(vehiculos.map((v, i) => [i, v] as const))('caso %i', (_i, v) => {
    expect(vehiculoADoc(v, instituciones)).toEqual(heredado('vehicleToDoc', v, instituciones));
  });
});

const catalogo = [
  {
    id: 'Ministerio de Educación', nombre: 'Ministerio de Educación', siglas: 'MINEDUC', sector: 'Ministerios',
    criterios: {
      procedimiento_asignacion: { label: 'Procedimiento', cumple: true, estado: 'cumple', docUrl: 'https://x.gob.gt/a.pdf', docNombre: 'A' },
      registro_interno: { cumple: 'sí', estado: 'raro' },
      'clave con espacios / y ñ': { label: '', cumple: 0 },
      malo: 'no-es-objeto'
    },
    documentosPublicos: [{ tipo: 'Registro', titulo: '', url: 'https://x.gob.gt/r.pdf' }, 'malo', { titulo: 'Sin tipo' }]
  },
  { nombre: 'Solo nombre' },
  {}
];

describe('institucionADocs y docsACatalogo = vehiculoInstitucionToDocs / docsToVehiculosInstituciones', () => {
  it.each(catalogo.map((c, i) => [i, c] as const))('documentos del caso %i', (i, c) => {
    expect(institucionADocs(c, i)).toEqual(heredado('vehiculoInstitucionToDocs', c, i));
  });

  it('ida y vuelta con totales', () => {
    const docs = catalogo.flatMap((c, i) => heredado('vehiculoInstitucionToDocs', c, i) as { collection: string; data: Record<string, unknown> }[]);
    const de = (col: string) => docs.filter((d) => d.collection === col).map((d) => d.data);
    const totales = { vinst_Ministerio_de_Educacion: 12 };
    const nuevo = docsACatalogo(de(COLECCIONES.vehiculosInstituciones), de(COLECCIONES.vehiculosCriterios), de(COLECCIONES.vehiculosDocumentos), totales);
    const viejo = heredado('docsToVehiculosInstituciones', de(COLECCIONES.vehiculosInstituciones), de(COLECCIONES.vehiculosCriterios), de(COLECCIONES.vehiculosDocumentos), totales);
    expect(nuevo).toEqual(viejo);
  });
});

describe('visibilidad = pagesVisibilityToDocs / docsToPagesVisibility', () => {
  const casos = [
    { pages: { vehiculos: true, riesgo: false }, updatedAt: '2026-12-18T10:00:00Z', updatedBy: 'a@b.gt' },
    { pages: { directorio: 'false', canales: 1 } },
    null
  ];
  it.each(casos.map((c, i) => [i, c] as const))('caso %i', (_i, c) => {
    const nuevos = visibilidadADocs(c);
    expect(nuevos).toEqual(heredado('pagesVisibilityToDocs', c));
    const datos = nuevos.map((d) => ({ ...d.data }));
    expect(docsAVisibilidad(datos)).toEqual(heredado('docsToPagesVisibility', datos));
  });
});

describe('usuarios = userRoleToDoc / userRoleDocToJson / userCanManage', () => {
  const casos = [
    { email: ' Ana@Dominio.GOB.gt ', displayName: 'Ana', role: 'admin', modules: ['vehiculos', 'inventado'], status: 'active', operatorIndex: 3, updatedAt: '2026-01-01' },
    { email: 'b@c.gt', role: 'otro', status: 'raro', operatorIndex: 'x', updatedAt: '2026-01-02' }
  ];
  it.each(casos.map((c, i) => [i, c] as const))('caso %i', (_i, c) => {
    const nuevo = usuarioADoc('uid_1', c);
    expect(nuevo).toEqual(heredado('userRoleToDoc', 'uid_1', c));
    const viejo = heredado('userRoleDocToJson', nuevo.data) as { uid: string; email: string; displayName: string; role: string; modules: string[]; status: string; operatorIndex: number };
    expect(docAPerfil({ ...nuevo.data })).toEqual({
      uid: viejo.uid, email: viejo.email, nombre: viejo.displayName, rol: viejo.role, modulos: viejo.modules,
      estado: viejo.status, indiceOperador: viejo.operatorIndex
    });
  });

  it('puedeGestionar = userCanManage', () => {
    const perfiles: PerfilOperador[] = [
      { uid: 'a', email: '', nombre: '', rol: 'admin', modulos: [], estado: 'active', indiceOperador: 1 },
      { uid: 'b', email: '', nombre: '', rol: 'data_operator', modulos: [], estado: 'active', indiceOperador: 2 },
      { uid: 'c', email: '', nombre: '', rol: 'data_operator', modulos: ['audit'], estado: 'active', indiceOperador: 3 },
      { uid: 'd', email: '', nombre: '', rol: 'admin', modulos: [], estado: 'inactive', indiceOperador: 4 }
    ];
    for (const p of perfiles) {
      const json = { role: p.rol, modules: p.modulos, status: p.estado };
      for (const m of MODULOS) expect(puedeGestionar(p, m)).toBe(heredado('userCanManage', json, [m]));
    }
  });
});

describe('bitácora = auditLogToDoc / auditLogDocToJson', () => {
  it('mismo documento con id y fecha fijos', () => {
    const e = { uid: 'u1', email: 'a@b.gt', role: 'admin', action: 'CREACIÓN', module: 'vehiculos', target: 't', recordId: 'O-123ABC', details: 'd'.repeat(2000), timestampIso: '2026-12-18T00:00:00.000Z', logId: '1_abc' };
    const nuevo = bitacoraADoc(e);
    // Campos nuevos (2026-12-20): `cambios` (antes/después), `rutas` (documentos escritos con la
    // entrada) y `valores` (valores crudos del documento principal); el resto es idéntico al heredado.
    const { cambios, rutas, valores, ...comunes } = nuevo.data;
    expect(cambios).toEqual({});
    expect(rutas).toEqual([]);
    expect(valores).toEqual({ antes: {}, despues: {} });
    expect({ ...nuevo, data: comunes }).toEqual(heredado('auditLogToDoc', e));
    const { cambios: _c, cambiosDeclarados: _d, valores: _v, rutas: _r, ...vista } = docABitacora({ ...nuevo.data });
    // Diferencia deliberada (2.ª ronda): la fecha es SOLO la del servidor (`updatedAt`); el heredado
    // mostraba `timestamp_iso`, que escribe el navegador.
    expect(vista.timestamp).toBe('');
    expect({ ...vista, timestamp: comunes.timestamp_iso }).toEqual(heredado('auditLogDocToJson', comunes));
  });
});

describe('paquetes = makeBundleDoc', () => {
  it('mismas claves y módulos que el modelo heredado', () => {
    expect([...BUNDLE_KEYS]).toEqual([...(heredado('BUNDLE_KEYS') as string[])]);
    expect(MODULOS_DE_PAQUETE).toEqual(heredado('BUNDLE_MODULES'));
    expect([...MODULOS]).toEqual([...(heredado('MODULE_KEYS') as string[])]);
    for (const [k, v] of Object.entries(COLECCIONES)) expect((heredado('COLLECTIONS') as Record<string, string>)[k]).toBe(v);
  });

  it.each([
    ['pages_visibility', { pages: { vehiculos: true }, updatedAt: '2026', updatedBy: 'operador@cnc.gob.gt' }],
    ['vehiculos_instituciones', { catalogInstituciones: [{ id: 'A', updated_by: 'x', totalVehiculos: 2 }] }],
    ['riesgo', { years: { 2025: { instituciones: [{}, {}] }, 2024: { instituciones: [{}] } } }],
    ['canales', [{ a: 1 }, { updatedBy: 'y' }]],
    ['texts_portal', { 'hero.title': 'Hola' }]
  ] as const)('%s', (clave, payload) => {
    expect(paqueteADoc(clave, payload)).toEqual(heredado('makeBundleDoc', clave, payload));
  });
});
