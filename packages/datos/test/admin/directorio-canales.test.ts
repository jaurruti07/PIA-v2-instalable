// Paridad del port en TypeScript de Directorio de Acceso, Canales por la Integridad y la configuración
// de Canales (src/admin/{directorio,canales}.ts) con el modelo heredado (resultados congelados), sobre la semilla
// (scripts/firebase/datos-iniciales/) y casos borde. Si una regla cambia en un lado, falla.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { heredado } from '../oraculo-heredado';
import {
  ErrorDatos, auditarCanales, canalADoc, canalesADocs, configCanalesADocs, contarCanalesRegistro, directorioADocs,
  docsACanales, docsAConfigCanales, docsADirectorio, fechaActualizacionDirectorio, paqueteADoc, registroDirectorioADocs,
  validarCanal, validarDirectorio, type EntradaCanal, type EntradaDirectorio
} from '../../src/admin';
import { conjuntosExportacion } from '../../src/admin/conjuntos';

type Obj = Record<string, unknown>;

function semilla<T>(nombre: string): T {
  const ruta = fileURLToPath(new URL(`../../../../scripts/firebase/datos-iniciales/${nombre}`, import.meta.url));
  return JSON.parse(readFileSync(ruta, 'utf8')) as T;
}

const directorio = semilla<Obj[]>('directorio.json');
const canales = semilla<Obj[]>('canales.json');
const configCanales = semilla<Obj>('canales_settings.json');

const datosDe = (docs: { collection: string; data: unknown }[], col: string) => docs.filter((d) => d.collection === col).map((d) => d.data as Obj);

// Casos borde (además de la semilla): tipos raros, textos largos, ids ausentes, enlaces > 5, etc.
const directorioBorde: unknown[] = [
  { id: 'abc', nombre_institucion: 'x'.repeat(400), sector: 'ministerio', enlaces_solicitud: ['a', '', 'b', 'c', 'd', 'e', 'f'], enlaces_oficio: 'no-es-lista', latitud: '14.6', longitud: 'nan' },
  { nombre_institucion: '', siglas: null, solicitud_en_linea: 'sí', informacion_publica_oficio: 1 },
  'no-es-objeto',
  { id: 0, sector: 'Secretarías', sitio_web: 'javascript:alert(1)', ultima_actualizacion: '2026-01-01T00:00:00Z' }
];
const canalesBorde: unknown[] = [
  { id: '7', institucion: '', tipo: 'gobernacion', canales: 'x', 'Protocolo de actuación': 'true' },
  { institucion: 'Sin id', direccion: 'Zona 1', protocolo_actuacion: true },
  { id: 9, tipocom: 'Atención presencial en oficina', canales: 900 },
  null
];

describe('Directorio: conversión = modelo heredado', () => {
  it('semilla: documentos idénticos a directorioToDocs', () => {
    expect(directorio.length).toBeGreaterThan(0);
    expect(directorioADocs(directorio)).toEqual(heredado('directorioToDocs', directorio));
  });

  it.each(directorioBorde.map((r, i) => [i, r] as const))('caso borde %i', (i, r) => {
    expect(registroDirectorioADocs(r, i)).toEqual(heredado('directorioRecordToDocs', r, i));
  });

  it('semilla: paquete `directorio` idéntico a buildBundlePayload y makeBundleDoc', () => {
    const docs = directorioADocs(directorio);
    const payload = docsADirectorio(datosDe(docs, 'pia_directorio_acceso'), datosDe(docs, 'pia_directorio_enlaces'));
    const esperado = heredado('buildBundlePayload', 'directorio', { directorio });
    expect(payload).toEqual(esperado);
    expect(paqueteADoc('directorio', payload)).toEqual(heredado('makeBundleDoc', 'directorio', esperado));
  });

  it('casos borde: paquete idéntico', () => {
    const docs = directorioADocs(directorioBorde);
    expect(docsADirectorio(datosDe(docs, 'pia_directorio_acceso'), datosDe(docs, 'pia_directorio_enlaces')))
      .toEqual(heredado('buildBundlePayload', 'directorio', { directorio: directorioBorde }));
  });
});

describe('Canales: conversión = modelo heredado', () => {
  it('semilla: documentos idénticos a canalesToDocs', () => {
    expect(canales.length).toBeGreaterThan(0);
    expect(canalesADocs(canales)).toEqual(heredado('canalesToDocs', canales));
  });

  it.each(canalesBorde.map((r, i) => [i, r] as const))('caso borde %i', (i, r) => {
    expect(canalADoc(r, i)).toEqual(heredado('canalToDoc', r, i));
  });

  it('contarCanalesRegistro = computeCanalesCount', () => {
    for (const r of [...canales, ...canalesBorde.filter(Boolean)] as Obj[]) {
      expect(contarCanalesRegistro(r)).toBe(heredado('computeCanalesCount', r));
    }
  });

  it('semilla: paquete `canales` idéntico a buildBundlePayload y makeBundleDoc', () => {
    const payload = docsACanales(datosDe(canalesADocs(canales), 'pia_canales_integridad'));
    const esperado = heredado('buildBundlePayload', 'canales', { canales });
    expect(payload).toEqual(esperado);
    expect(paqueteADoc('canales', payload)).toEqual(heredado('makeBundleDoc', 'canales', esperado));
  });
});

describe('Configuración de Canales: conversión = modelo heredado', () => {
  const casos: unknown[] = [configCanales, {}, null, [], { showProtocolos: 'si', showDashboardCnc: true, updatedAt: 'x'.repeat(80), updatedBy: 'operador@cnc.gob.gt' }];

  it.each(casos.map((c, i) => [i, c] as const))('caso %i', (_i, c) => {
    expect(configCanalesADocs(c)).toEqual(heredado('canalesSettingsToDocs', c));
    const docs = datosDe(configCanalesADocs(c), 'pia_canales_config');
    expect(docsAConfigCanales(docs)).toEqual(heredado('docsToCanalesSettings', docs));
  });

  it('semilla: paquete `canales_settings` idéntico y sin el correo de quien lo cambió', () => {
    const conEditor = { ...configCanales, updatedBy: 'operador@cnc.gob.gt' };
    const payload = docsAConfigCanales(datosDe(configCanalesADocs(conEditor), 'pia_canales_config'));
    const esperado = heredado('buildBundlePayload', 'canales_settings', { canalesSettings: conEditor });
    expect(payload).toEqual(esperado);
    const doc = paqueteADoc('canales_settings', payload);
    expect(doc).toEqual(heredado('makeBundleDoc', 'canales_settings', esperado));
    expect(doc.data.payload).not.toContain('operador@cnc.gob.gt');
  });
});

describe('Exportación: conjuntos idénticos a docsToDatasets', () => {
  it('canales, directorio y canalesSettings desde las colecciones de la semilla', () => {
    const docs = heredado('datasetsToDocs', { canales, directorio, canalesSettings: configCanales }) as { collection: string; data: Obj }[];
    const porColeccion: Record<string, Obj[]> = {};
    for (const d of docs) (porColeccion[d.collection] ??= []).push(d.data);
    const nombres = ['canales', 'directorio', 'canalesSettings'];
    const esperado = heredado('docsToDatasets', porColeccion) as Obj;
    expect(conjuntosExportacion(porColeccion, nombres)).toEqual(Object.fromEntries(nombres.map((n) => [n, esperado[n]])));
  });
});

function errorDe(fn: () => unknown): ErrorDatos {
  try {
    fn();
  } catch (e) {
    if (e instanceof ErrorDatos) return e;
    throw e;
  }
  throw new Error('No falló la validación');
}

describe('validarDirectorio', () => {
  const base: EntradaDirectorio = {
    nombre_institucion: 'Ministerio de Prueba', siglas: 'MP', sector: 'Ministerios', correo: 'uip@prueba.gob.gt',
    telefono: '2222-3333', direccion: 'Zona 1', horario_atencion: 'Lunes a viernes', sitio_web: 'https://prueba.gob.gt',
    enlaces_solicitud: ['https://prueba.gob.gt/solicitud'], enlaces_oficio: []
  };

  // Incluye el teléfono «2207-9400v ext. 1005» (una «v» de más): dato de la CNC, no se corrige ni se rechaza.
  it('acepta todos los registros de la semilla', () => {
    for (const r of directorio) expect(() => validarDirectorio(r as unknown as EntradaDirectorio)).not.toThrow();
  });

  it('marca la casilla cuando hay enlaces', () => {
    const v = validarDirectorio(base);
    expect(v.solicitud_en_linea).toBe(true);
    expect(v.informacion_publica_oficio).toBe(false);
  });

  it('errores por campo con los límites de firestore.rules', () => {
    const e = errorDe(() => validarDirectorio({
      ...base, nombre_institucion: 'ab', siglas: '', sector: 'Otro', correo: 'sin-arroba', telefono: '2411\u200B1111',
      direccion: 'x'.repeat(601), horario_atencion: 'x'.repeat(301), sitio_web: 'javascript:alert(1)',
      enlaces_solicitud: ['https://ok.gob.gt', 'ftp://malo'], enlaces_oficio: Array.from({ length: 6 }, (_, i) => `https://x.gob.gt/${i}`)
    }));
    expect(e.codigo).toBe('validacion');
    expect(Object.keys(e.campos ?? {}).sort()).toEqual([
      'correo', 'direccion', 'enlaces_oficio', 'enlaces_solicitud_1', 'horario_atencion', 'nombre_institucion', 'sector', 'siglas',
      'sitio_web', 'telefono'
    ]);
  });

  it('acepta varios correos separados por coma', () => {
    expect(validarDirectorio({ ...base, correo: 'a@x.gob.gt, b@x.gob.gt' }).correo).toBe('a@x.gob.gt, b@x.gob.gt');
  });

  it('fecha de actualización AAAA-MM-DD', () => {
    expect(fechaActualizacionDirectorio(new Date('2026-12-18T23:00:00Z'))).toBe('2026-12-18');
  });
});

describe('validarCanal', () => {
  const base: EntradaCanal = {
    institucion: 'Ministerio de Prueba', tipo: 'Ministerios', correo: 'denuncias@prueba.gob.gt', telefono: '1500',
    formulario: 'https://prueba.gob.gt/denuncias', tipocom: 'Verbal y escrita', otro: '', direccion: 'Zona 1',
    ubicacion: '', horario: 'Lunes a viernes', protocolo: true
  };

  it('calcula el número de canales (no se escribe a mano)', () => {
    expect(validarCanal(base).canales).toBe(4);
    expect(validarCanal({ ...base, correo: '', telefono: '', formulario: '', direccion: '', tipocom: '' }).canales).toBe(1);
  });

  it('acepta «No disponible» en correo, teléfono y formulario', () => {
    expect(() => validarCanal({ ...base, correo: 'No disponible', telefono: 'N/A', formulario: 'No disponible' })).not.toThrow();
  });

  it('acepta la semilla salvo el formulario con dos direcciones (id 27), que pide corrección', () => {
    const rechazados: number[] = [];
    for (const r of canales) {
      try {
        validarCanal({ ...(r as unknown as EntradaCanal), protocolo: r['Protocolo de actuación'] === true });
      } catch (e) {
        if (!(e instanceof ErrorDatos)) throw e;
        expect(Object.keys(e.campos ?? {})).toEqual(['formulario']);
        rechazados.push(Number(r.id));
      }
    }
    expect(rechazados).toEqual([27]);
  });

  it('errores por campo', () => {
    const e = errorDe(() => validarCanal({
      ...base, institucion: '', tipo: 'x', correo: 'malo', telefono: '2411-111\u0430', formulario: 'data:text/html,hola',
      tipocom: 'x'.repeat(251), otro: 'x'.repeat(601), horario: 'x'.repeat(301)
    }));
    expect(Object.keys(e.campos ?? {}).sort()).toEqual(['correo', 'formulario', 'horario', 'institucion', 'otro', 'telefono', 'tipo', 'tipocom']);
  });
});

describe('auditarCanales (runAdminCanalesAudit)', () => {
  it('señala canales declarados distintos y correos/teléfonos atípicos', () => {
    const lista = docsACanales(datosDe(canalesADocs([
      { id: 1, institucion: 'A', canales: 1, correo: 'a@x.gob.gt', telefono: '1500' },
      { id: 2, institucion: 'B', canales: 1, correo: 'sin arroba' },
      { id: 3, institucion: 'C', canales: 2, telefono: 'sin numeros', tipocom: '', correo: 'c@x.gob.gt' }
    ]), 'pia_canales_integridad'));
    const obs = auditarCanales(lista);
    expect(obs.map((o) => o.id)).toEqual([1, 2, 3]);
    expect(obs[0]?.calculado).toBe(2);
    expect(obs[1]?.observaciones.some((t) => t.includes('formato atípico'))).toBe(true);
    expect(obs[2]?.observaciones.some((t) => t.includes('sin caracteres numéricos'))).toBe(true);
  });
});
