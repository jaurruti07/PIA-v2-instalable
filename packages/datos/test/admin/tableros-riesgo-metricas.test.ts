// Paridad del port en TypeScript de Tableros, Riesgo en la Mira y Métricas del portal con
// el modelo heredado (resultados congelados, ../oraculo-heredado.ts) y con los handlers del panel
// heredado, y equivalencia de los paquetes públicos con los datos semilla
// (scripts/firebase/datos-iniciales/).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { heredado } from '../oraculo-heredado';
import {
  agregarMetrica, cambiarMetrica, cicloRiesgoADoc, cintaRiesgo, COLECCIONES, docsAPortal, docsARiesgo, docsATableros,
  ErrorDatos, institucionRiesgoADoc, METRICAS_POR_DEFECTO, normalizarPortal, payloadPortal, payloadRiesgo,
  payloadTableros, portalADocs, quitarMetrica, registroInstitucionRiesgo, registroTablero, reordenarMetricasPortal,
  riesgoADocs, riesgoFrecuenteADoc, tableroADoc, tablerosADocs, validarAnioRiesgo, validarInstitucionRiesgo,
  validarMetrica, validarTablero, type EntradaInstitucionRiesgo, type EntradaMetrica, type EntradaTablero, type PortalJson
} from '../../src/admin';
import { conjuntosExportacion } from '../../src/admin/conjuntos';

type Obj = Record<string, unknown>;

const semilla = (nombre: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../../../scripts/firebase/datos-iniciales/${nombre}.json`, import.meta.url), 'utf8'));

/** Documentos de una colección tal como los deja la semilla (datasetsToDocs del heredado). */
function docsDe(docs: { collection: string; data: Obj }[], col: string): Obj[] {
  return docs.filter((d) => d.collection === col).map((d) => d.data);
}

function errorDe(fn: () => unknown): ErrorDatos {
  try { fn(); } catch (e) { if (e instanceof ErrorDatos) return e; throw e; }
  throw new Error('no lanzó ErrorDatos');
}

// ---------------------------------------------------------------------------
// Tableros
// ---------------------------------------------------------------------------

describe('tableros: conversión = modelo heredado', () => {
  const casos: unknown[] = [
    { id: 7, nombre_institucion: 'Ministerio X', siglas: 'MX', tipo_dependencia: 'Ministerio', link_tablero: 'https://x.gob.gt', descripcion: 'd', estado: '' },
    { nombre_institucion: '', sector: 'Secretaría', dependencia: 'y'.repeat(400), link_tablero: 'z'.repeat(800) },
    { id: '12', tipo_dependencia: 'Gobernaciones', fecha_actualizacion: 20261218 },
    { id: -3, nombre_institucion: 42, siglas: null },
    null
  ];
  it.each(casos.map((c, i) => [i, c] as const))('tableroADoc caso %i', (i, c) => {
    expect(tableroADoc(c as Obj, i)).toEqual(heredado('tableroToDoc', c, i));
  });
  it('tablerosADocs y docsATableros con la semilla', () => {
    const lista = semilla('tableros');
    const nuestros = tablerosADocs(lista);
    const suyos = heredado('tablerosToDocs', lista);
    expect(nuestros).toEqual(suyos);
    const datos = suyos.map((d: { data: Obj }) => d.data);
    expect(docsATableros(datos)).toEqual(heredado('docsToTableros', datos));
  });
  it('tablerosADocs con entrada que no es lista', () => {
    expect(tablerosADocs({ a: 1 })).toEqual(heredado('tablerosToDocs', { a: 1 }));
  });
});

describe('tableros: paquete público idéntico al heredado (semilla)', () => {
  it('82 tableros', () => {
    const docs = docsDe(heredado('datasetsToDocs', { tableros: semilla('tableros') }), COLECCIONES.tableros);
    expect(docs).toHaveLength(82);
    const delHeredado = heredado('buildBundlePayload', 'tableros', heredado('docsToDatasets', { [COLECCIONES.tableros]: docs }));
    expect(payloadTableros(docs)).toEqual(delHeredado);
    // Y el documento del paquete (sin editor, mismo texto JSON).
    expect(JSON.stringify(payloadTableros(docs))).toBe(JSON.stringify(delHeredado));
  });
  it('un registro guardado desde el panel produce el mismo documento que el heredado', () => {
    const v = validarTablero({
      nombre_institucion: '  Ministerio de Prueba ', siglas: 'MP', tipo_dependencia: 'Ministerios', dependencia: '',
      link_tablero: 'https://prueba.gob.gt/tablero', descripcion: 'Tablero de prueba con descripción', estado: 'Disponible'
    });
    const r = registroTablero(90, v, '2026-12-18');
    expect(tableroADoc(r as unknown as Obj)).toEqual(heredado('tableroToDoc', r));
    expect(r.nombre_institucion).toBe('Ministerio de Prueba');
  });
});

describe('tableros: validación', () => {
  const base: EntradaTablero = {
    nombre_institucion: 'Ministerio de Prueba', siglas: 'MP', tipo_dependencia: 'Ministerios', dependencia: '',
    link_tablero: 'https://prueba.gob.gt', descripcion: 'Descripción suficiente', estado: 'Disponible'
  };
  it('acepta una entrada válida', () => {
    expect(validarTablero(base).link_tablero).toBe('https://prueba.gob.gt');
  });
  it('errores por campo', () => {
    const e = errorDe(() => validarTablero({
      ...base, nombre_institucion: 'ab', tipo_dependencia: 'Otra', link_tablero: 'javascript:alert(1)', descripcion: 'corta', estado: ''
    }));
    expect(e.codigo).toBe('validacion');
    expect(Object.keys(e.campos ?? {}).sort()).toEqual(['descripcion', 'estado', 'link_tablero', 'nombre_institucion', 'tipo_dependencia']);
  });
  it('enlace obligatorio, solo http(s) y máximo 600', () => {
    expect(errorDe(() => validarTablero({ ...base, link_tablero: '' })).campos).toHaveProperty('link_tablero');
    expect(errorDe(() => validarTablero({ ...base, link_tablero: 'ftp://x.gob.gt' })).campos).toHaveProperty('link_tablero');
    expect(errorDe(() => validarTablero({ ...base, link_tablero: `https://x.gob.gt/${'a'.repeat(600)}` })).campos).toHaveProperty('link_tablero');
  });
  it('límite de siglas (80) y dependencia (300)', () => {
    const e = errorDe(() => validarTablero({ ...base, siglas: 'S'.repeat(81), dependencia: 'D'.repeat(301) }));
    expect(Object.keys(e.campos ?? {}).sort()).toEqual(['dependencia', 'siglas']);
  });
});

// ---------------------------------------------------------------------------
// Riesgo en la Mira
// ---------------------------------------------------------------------------

describe('riesgo: conversión = modelo heredado', () => {
  it('ciclos, instituciones y frecuentes (casos límite)', () => {
    const y = { estadoRecoleccion: '', fechaActualizacion: 5, ribbonStats: [{ icono: 'a', valor: 3 }, { valor: 'x'.repeat(90) }, 'malo', { valor: Number.NaN }] };
    expect(cicloRiesgoADoc('2030', y)).toEqual(heredado('riesgoCicloToDoc', '2030', y));
    expect(cicloRiesgoADoc('', {})).toEqual(heredado('riesgoCicloToDoc', '', {}));
    const insts: unknown[] = [
      { id: 3, siglas: 'X', nombre: '', checks: { identificacion: 'true', analisis: 1 }, buenasPracticas: 'sí', verificacionCGC: 'Completado' },
      { check_identificacion: true, buenas_practicas: true, verificacion_cgc: 'Pendiente', fecha_actualizacion: '2026-01-01' },
      null
    ];
    insts.forEach((inst, j) => expect(institucionRiesgoADoc('2026', inst as Obj, j)).toEqual(heredado('riesgoInstitucionToDoc', '2026', inst, j)));
    const frec: unknown[] = [{ texto: '', descripcionBreve: 'b', detalle_completo: 'c', fuente: 'f' }, null];
    frec.forEach((f, i) => expect(riesgoFrecuenteADoc(f as Obj, i)).toEqual(heredado('riesgoFrecuenteToDoc', f, i)));
  });
  it('riesgoADocs y docsARiesgo con la semilla', () => {
    const r = semilla('riesgo');
    const suyos = heredado('riesgoToDocs', r);
    expect(riesgoADocs(r)).toEqual(suyos);
    const c = (col: string) => docsDe(suyos, col);
    expect(docsARiesgo(c(COLECCIONES.riesgoCiclos), c(COLECCIONES.riesgoInstituciones), c(COLECCIONES.riesgoFrecuentes)))
      .toEqual(heredado('docsToRiesgo', c(COLECCIONES.riesgoCiclos), c(COLECCIONES.riesgoInstituciones), c(COLECCIONES.riesgoFrecuentes)));
  });
  it('docsARiesgo crea el año que falta y ordena como el heredado', () => {
    const insts = [{ anio: '2031', id: 2, nombre: 'B' }, { anio: '2031', id: 1, nombre: 'A' }, { id: 5 }];
    expect(docsARiesgo([], insts, [{ orden: 2, texto: 'b' }, { orden: 1, texto: 'a' }]))
      .toEqual(heredado('docsToRiesgo', [], insts, [{ orden: 2, texto: 'b' }, { orden: 1, texto: 'a' }]));
  });
});

describe('riesgo: paquete público idéntico al heredado (semilla)', () => {
  it('4 ciclos, 68 instituciones, 16 riesgos frecuentes', () => {
    const docs = heredado('datasetsToDocs', { riesgo: semilla('riesgo') });
    const c = (col: string) => docsDe(docs, col);
    expect(c(COLECCIONES.riesgoCiclos)).toHaveLength(4);
    expect(c(COLECCIONES.riesgoInstituciones)).toHaveLength(68);
    expect(c(COLECCIONES.riesgoFrecuentes)).toHaveLength(16);
    const porColeccion = {
      [COLECCIONES.riesgoCiclos]: c(COLECCIONES.riesgoCiclos),
      [COLECCIONES.riesgoInstituciones]: c(COLECCIONES.riesgoInstituciones),
      [COLECCIONES.riesgoFrecuentes]: c(COLECCIONES.riesgoFrecuentes)
    };
    const delHeredado = heredado('buildBundlePayload', 'riesgo', heredado('docsToDatasets', porColeccion));
    const nuestro = payloadRiesgo(c(COLECCIONES.riesgoCiclos), c(COLECCIONES.riesgoInstituciones), c(COLECCIONES.riesgoFrecuentes));
    expect(nuestro).toEqual(delHeredado);
    expect(JSON.stringify(nuestro)).toBe(JSON.stringify(delHeredado));
  });
});

describe('riesgo: cinta de cifras = riesgoRibbon del heredado', () => {
  // La semilla guarda 79% / 25% (calculados a mano); la fórmula del heredado da 69% / 24% (16/68).
  it('reproduce la fórmula (parcial no cuenta en «En proceso»)', () => {
    const r = semilla('riesgo') as { years: Record<string, { instituciones: { estado: string; buenasPracticas: boolean }[]; ribbonStats: unknown[] }> };
    const insts = r.years['2025']?.instituciones ?? [];
    const cinta = cintaRiesgo(insts, '2025');
    expect(cinta).toEqual([
      { icono: 'building', valor: 68, etiqueta: 'Instituciones' },
      { icono: 'check-circle', valor: '21%', etiqueta: 'Cumplen' },
      { icono: 'loader-2', valor: '69%', etiqueta: 'En proceso' },
      { icono: 'star', valor: '24%', etiqueta: 'Buenas prácticas GRC' },
      { icono: 'clock', valor: '2025', etiqueta: 'Ciclo activo' }
    ]);
  });
  it('ciclo vacío: ceros', () => {
    expect(cintaRiesgo([], '2027').map((c) => c.valor)).toEqual([0, '0%', '0%', '0%', '2027']);
  });
});

describe('riesgo: validación', () => {
  const base: EntradaInstitucionRiesgo = {
    siglas: 'MP', nombre: 'Ministerio de Prueba', sector: 'Ministerios', estado: 'cumple', nivel: 'Avanzado',
    checks: { identificacion: true, analisis: false, presentacion: true }, buenasPracticas: false, verificacionCGC: ''
  };
  it('acepta una entrada válida y la convierte como el heredado', () => {
    const r = registroInstitucionRiesgo(99, validarInstitucionRiesgo(base), '2026-12-18');
    expect(institucionRiesgoADoc('2025', r as unknown as Obj)).toEqual(heredado('riesgoInstitucionToDoc', '2025', r));
  });
  it('errores por campo', () => {
    const e = errorDe(() => validarInstitucionRiesgo({
      ...base, nombre: 'x', sector: 'Otro', estado: 'raro', nivel: 'Alto', verificacionCGC: 'Quizá',
      checks: { identificacion: 'sí' as unknown as boolean, analisis: false, presentacion: false }
    }));
    expect(Object.keys(e.campos ?? {}).sort()).toEqual(['estado', 'identificacion', 'nivel', 'nombre', 'sector', 'verificacionCGC']);
  });
  it('nombre de la institución: obligatorio y de al menos 3 caracteres tras recortar', () => {
    expect(errorDe(() => validarInstitucionRiesgo({ ...base, nombre: '' })).campos).toEqual({ nombre: 'El nombre de la institución es obligatorio.' });
    expect(errorDe(() => validarInstitucionRiesgo({ ...base, nombre: '   ' })).campos).toEqual({ nombre: 'El nombre de la institución es obligatorio.' });
    expect(errorDe(() => validarInstitucionRiesgo({ ...base, nombre: '  ab  ' })).campos)
      .toEqual({ nombre: 'El nombre de la institución debe tener al menos 3 caracteres.' });
    expect(validarInstitucionRiesgo({ ...base, nombre: '  MEM  ' }).nombre).toBe('MEM');
  });
  it('la semilla de riesgo cumple la validación del nombre', () => {
    const nombres = (semilla('riesgo') as { years: Record<string, { instituciones: { nombre: string }[] }> }).years;
    const todos = Object.values(nombres).flatMap((y) => y.instituciones.map((i) => i.nombre));
    expect(todos.length).toBeGreaterThan(0);
    for (const n of todos) expect(validarInstitucionRiesgo({ ...base, nombre: n }).nombre.length).toBeGreaterThanOrEqual(3);
  });
  it('año del ciclo', () => {
    expect(validarAnioRiesgo(' 2029 ')).toBe('2029');
    expect(errorDe(() => validarAnioRiesgo('29')).campos).toHaveProperty('anio');
    expect(errorDe(() => validarAnioRiesgo('3000')).campos).toHaveProperty('anio');
  });
});

// ---------------------------------------------------------------------------
// Métricas del portal
// ---------------------------------------------------------------------------

describe('métricas: conversión = modelo heredado', () => {
  it('portalADocs / docsAPortal (semilla y casos límite)', () => {
    const casos: unknown[] = [
      semilla('portal'),
      { oficinasProbidad: -1, canalesDenuncia: 'x', metricas: [{ valor: 2e7, icono: '', activo: 0, orden: 999 }, null, { id: 5000, clave: 'k'.repeat(90) }] },
      { metricas: Array.from({ length: 35 }, (_, i) => ({ id: i + 1, titulo: `M${i}` })) },
      null
    ];
    for (const c of casos) {
      const nuestros = portalADocs(c);
      expect(nuestros).toEqual(heredado('portalToDocs', c));
      const datos = nuestros.map((d) => d.data as unknown as Obj);
      expect(docsAPortal(datos)).toEqual(heredado('docsToPortal', datos));
    }
    expect(docsAPortal([])).toEqual(heredado('docsToPortal', []));
  });
  it('paquete público idéntico al heredado (semilla)', () => {
    const docs = docsDe(heredado('datasetsToDocs', { portal: semilla('portal') }), COLECCIONES.portalMetricas);
    const delHeredado = heredado('buildBundlePayload', 'portal', heredado('docsToDatasets', { [COLECCIONES.portalMetricas]: docs }));
    expect(payloadPortal(docs)).toEqual(delHeredado);
    expect(JSON.stringify(payloadPortal(docs))).toBe(JSON.stringify(delHeredado));
  });
});

describe('métricas: normalización y operaciones (handlers/portal-metricas.js)', () => {
  const portal = (): PortalJson => normalizarPortal(semilla('portal') as PortalJson & Obj);
  const entrada: EntradaMetrica = { valor: '12', sufijo: '%', titulo: 'Nueva', descripcion: '', icono: 'fas fa-eye', activo: true };

  it('sin métricas usa las cuatro por defecto', () => {
    expect(normalizarPortal({ metricas: [] }).metricas).toEqual(METRICAS_POR_DEFECTO);
  });
  it('la semilla ya está normalizada', () => {
    expect(portal().metricas).toEqual((semilla('portal') as PortalJson).metricas);
  });
  it('crear: id siguiente, clave custom_<id>, al final o en la posición pedida', () => {
    const { portal: p, id } = agregarMetrica(portal(), validarMetrica(entrada));
    expect(id).toBe(5);
    expect(p.metricas.at(-1)).toMatchObject({ id: 5, clave: 'custom_5', valor: 12, sufijo: '%', orden: 5 });
    const r2 = agregarMetrica(portal(), validarMetrica({ ...entrada, orden: 1 }));
    expect(r2.portal.metricas.map((m) => m.id)).toEqual([1, 5, 2, 3, 4]);
  });
  it('actualizar la métrica de una clave histórica actualiza el campo histórico', () => {
    const p = cambiarMetrica(portal(), 1, validarMetrica({ ...entrada, valor: 70 }));
    expect(p.oficinasProbidad).toBe(70);
    expect(p.metricas[0]).toMatchObject({ id: 1, clave: 'oficinasProbidad', titulo: 'Nueva' });
  });
  it('reordenar y eliminar', () => {
    expect(reordenarMetricasPortal(portal(), [3, 1]).metricas.map((m) => [m.id, m.orden])).toEqual([[3, 1], [1, 2], [2, 3], [4, 4]]);
    const { portal: p } = quitarMetrica(portal(), 2);
    expect(p.metricas.map((m) => m.orden)).toEqual([1, 2, 3]);
    const una = normalizarPortal({ metricas: METRICAS_POR_DEFECTO.slice(0, 1) });
    expect(errorDe(() => quitarMetrica(una, 1)).codigo).toBe('validacion');
    expect(errorDe(() => quitarMetrica(portal(), 77)).codigo).toBe('no-encontrado');
  });
  it('máximo 30 métricas', () => {
    const lleno = normalizarPortal({ metricas: Array.from({ length: 30 }, (_, i) => ({ ...(METRICAS_POR_DEFECTO[0]!), id: i + 1, orden: i + 1 })) });
    expect(errorDe(() => agregarMetrica(lleno, validarMetrica(entrada))).codigo).toBe('validacion');
  });
  it('validación por campo', () => {
    const e = errorDe(() => validarMetrica({
      valor: '1.5', sufijo: 'x'.repeat(13), titulo: 'a', descripcion: 'd'.repeat(241), icono: 'fas fa-x" onclick="', activo: true, orden: '0'
    }));
    expect(Object.keys(e.campos ?? {}).sort()).toEqual(['descripcion', 'icono', 'orden', 'sufijo', 'titulo', 'valor']);
    expect(errorDe(() => validarMetrica({ ...entrada, valor: '10000001' })).campos).toHaveProperty('valor');
    expect(validarMetrica({ ...entrada, valor: '10000000', icono: 'fa-gavel' })).toMatchObject({ valor: 10000000, icono: 'fas fa-gavel' });
  });
});

// ---------------------------------------------------------------------------
// «Exportar todo»
// ---------------------------------------------------------------------------

describe('«Exportar todo»', () => {
  it('la exportación usa el port y coincide con docsToDatasets', () => {
    const docs = heredado('datasetsToDocs', { tableros: semilla('tableros'), riesgo: semilla('riesgo'), portal: semilla('portal') });
    const porColeccion: Record<string, Obj[]> = {};
    for (const d of docs as { collection: string; data: Obj }[]) (porColeccion[d.collection] ??= []).push(d.data);
    const ds = heredado('docsToDatasets', porColeccion);
    const nuestro = conjuntosExportacion(porColeccion, ['tableros', 'riesgo', 'portal']);
    expect(nuestro).toEqual({ tableros: ds.tableros, riesgo: ds.riesgo, portal: ds.portal });
  });
});
