// Riesgo en la Mira (pia_riesgo_ciclos, pia_riesgo_instituciones, pia_riesgo_frecuentes; paquete
// `riesgo`): conversión, validación y la parte de AdminData del módulo `riesgo`.
//
// La conversión es port del modelo heredado (riesgoCicloToDoc, riesgoInstitucionToDoc,
// riesgoFrecuenteToDoc, riesgoToDocs, docsToRiesgo). La cinta de cifras del ciclo (ribbonStats) se
// recalcula como riesgoRibbon de admin/js/api-local/handlers/modules.js cada vez que cambian las
// instituciones del ciclo. Las pruebas de paridad están en test/admin/tableros-riesgo-metricas.test.ts.

import { toSafeDocId } from '../firebase/modelo';
import { aniosRiesgo, anioMasRecienteConDatos, coerceRiesgo, tieneDatos } from '../riesgo';
import { COLECCIONES } from './constantes';
import { ErrorDatos } from './errores';
import type { DocPia } from './modelo';
import type { ResultadoEscritura } from './admin-data';
import { bool, esObjeto, fallar, hoyIso, int, opcion, porNumero, str, texto, type Campos, type Obj } from './tableros-riesgo-metricas-comun';

// ---------------------------------------------------------------------------
// Tipos JSON (forma de riesgo/datos.json y del paquete público)
// ---------------------------------------------------------------------------

export interface CifraCinta { icono: string; valor: number | string; etiqueta: string }

export interface InstitucionRiesgo {
  id: number;
  siglas: string;
  nombre: string;
  sector: string;
  estado: string;
  nivel: string;
  checks: { identificacion: boolean; analisis: boolean; presentacion: boolean };
  buenasPracticas: boolean;
  verificacionCGC: string;
  fechaActualizacion: string;
}

export interface CicloRiesgo {
  estadoRecoleccion: string;
  fechaActualizacion: string;
  ribbonStats: CifraCinta[];
  instituciones: InstitucionRiesgo[];
}

export interface RiesgoFrecuente {
  icono: string;
  texto: string;
  descripcionBreve: string;
  detalleCompleto: string;
  fuente: string;
  categoria: string;
}

export interface RiesgoJson {
  years: Record<string, CicloRiesgo>;
  riesgosFrecuentes: RiesgoFrecuente[];
}

// ---------------------------------------------------------------------------
// Documentos
// ---------------------------------------------------------------------------

export interface DocCicloRiesgo {
  docId: string; anio: string; estado_recoleccion: string; fecha_actualizacion: string; ribbon_stats: CifraCinta[];
}

export interface DocInstitucionRiesgo {
  docId: string; fk_ciclo_doc_id: string; id: number; anio: string; siglas: string; nombre: string; sector: string;
  estado: string; nivel: string; check_identificacion: boolean; check_analisis: boolean; check_presentacion: boolean;
  buenas_practicas: boolean; verificacion_cgc: string; fecha_actualizacion: string;
}

export interface DocRiesgoFrecuente {
  docId: string; orden: number; icono: string; texto: string; descripcion_breve: string; detalle_completo: string;
  fuente: string; categoria: string;
}

function mk<T extends { docId: string }>(collection: string, data: T): DocPia<T> {
  return { collection, id: data.docId, data };
}

/** Port de riesgoCicloDocId. */
export function cicloRiesgoDocId(anio: unknown): string {
  return toSafeDocId('ciclo', anio);
}

/** Id del documento de una institución de un ciclo (rinst_<año>_<id>). */
export function institucionRiesgoDocId(anio: unknown, id: number, idx = 0): string {
  return toSafeDocId('rinst', `${str(anio, 12) || '2025'}_${id}`, idx);
}

function cifraADoc(s: unknown): CifraCinta {
  const o = esObjeto(s) ? s : {};
  const valor = typeof o.valor === 'number' && Number.isFinite(o.valor) ? o.valor : str(o.valor, 60);
  return { icono: str(o.icono, 80), valor, etiqueta: str(o.etiqueta, 120) };
}

/** Port de riesgoCicloToDoc. */
export function cicloRiesgoADoc(anio: unknown, y: Obj = {}): DocPia<DocCicloRiesgo> {
  const a = str(anio, 12) || '2025';
  return mk(COLECCIONES.riesgoCiclos, {
    docId: cicloRiesgoDocId(a),
    anio: a,
    estado_recoleccion: str(y.estadoRecoleccion, 80) || 'activo',
    fecha_actualizacion: str(y.fechaActualizacion, 50),
    ribbon_stats: (Array.isArray(y.ribbonStats) ? (y.ribbonStats as unknown[]) : []).slice(0, 20).map(cifraADoc)
  });
}

/** Port de riesgoInstitucionToDoc. */
export function institucionRiesgoADoc(anio: unknown, inst: Obj | null | undefined, idx = 0): DocPia<DocInstitucionRiesgo> {
  const a = str(anio, 12) || '2025';
  const r = inst ?? {};
  const id = int(r.id ?? idx + 1, 0, 1000000, idx + 1);
  const checks = esObjeto(r.checks) ? r.checks : {};
  return mk(COLECCIONES.riesgoInstituciones, {
    docId: toSafeDocId('rinst', `${a}_${id}`, idx),
    fk_ciclo_doc_id: cicloRiesgoDocId(a),
    id,
    anio: a,
    siglas: str(r.siglas, 100),
    nombre: str(r.nombre, 300) || 'Institución',
    sector: str(r.sector, 160),
    estado: str(r.estado, 80) || 'en_proceso',
    nivel: str(r.nivel, 100) || 'Inicial',
    check_identificacion: bool(checks.identificacion ?? r.check_identificacion),
    check_analisis: bool(checks.analisis ?? r.check_analisis),
    check_presentacion: bool(checks.presentacion ?? r.check_presentacion),
    buenas_practicas: bool(r.buenasPracticas ?? r.buenas_practicas),
    verificacion_cgc: str(r.verificacionCGC ?? r.verificacion_cgc, 300),
    fecha_actualizacion: str(r.fechaActualizacion ?? r.fecha_actualizacion, 50)
  });
}

/** Port de riesgoFrecuenteToDoc. */
export function riesgoFrecuenteADoc(rf: Obj | null | undefined, idx = 0): DocPia<DocRiesgoFrecuente> {
  const r = rf ?? {};
  return mk(COLECCIONES.riesgoFrecuentes, {
    docId: toSafeDocId('rfrec', idx + 1, idx),
    orden: int(idx + 1, 0, 500, idx + 1),
    icono: str(r.icono, 100),
    texto: str(r.texto, 350) || `Riesgo frecuente ${idx + 1}`,
    descripcion_breve: str(r.descripcionBreve ?? r.descripcion_breve, 600),
    detalle_completo: str(r.detalleCompleto ?? r.detalle_completo, 3000),
    fuente: str(r.fuente, 250),
    categoria: str(r.categoria, 160)
  });
}

/** Port de riesgoToDocs: objeto { years, riesgosFrecuentes } -> documentos. */
export function riesgoADocs(obj: unknown): DocPia[] {
  const data = esObjeto(obj) ? obj : {};
  const out: DocPia[] = [];
  for (const [anio, y] of Object.entries(esObjeto(data.years) ? data.years : {})) {
    const ciclo = esObjeto(y) ? y : {};
    out.push(cicloRiesgoADoc(anio, ciclo) as unknown as DocPia);
    (Array.isArray(ciclo.instituciones) ? (ciclo.instituciones as unknown[]) : [])
      .forEach((inst, j) => out.push(institucionRiesgoADoc(anio, inst as Obj, j) as unknown as DocPia));
  }
  (Array.isArray(data.riesgosFrecuentes) ? (data.riesgosFrecuentes as unknown[]) : [])
    .forEach((rf, i) => out.push(riesgoFrecuenteADoc(rf as Obj, i) as unknown as DocPia));
  return out;
}

/** Port de riesgoInstitucionDocToJson. */
export function docAInstitucionRiesgo(d: Obj): InstitucionRiesgo {
  return {
    id: int(d.id, 0, 1000000, 0),
    siglas: str(d.siglas),
    nombre: str(d.nombre),
    sector: str(d.sector),
    estado: str(d.estado) || 'en_proceso',
    nivel: str(d.nivel) || 'Inicial',
    checks: {
      identificacion: bool(d.check_identificacion),
      analisis: bool(d.check_analisis),
      presentacion: bool(d.check_presentacion)
    },
    buenasPracticas: bool(d.buenas_practicas),
    verificacionCGC: str(d.verificacion_cgc),
    fechaActualizacion: str(d.fecha_actualizacion)
  };
}

/** Port de riesgoFrecuenteDocToJson. */
export function docARiesgoFrecuente(f: Obj): RiesgoFrecuente {
  return {
    icono: str(f.icono),
    texto: str(f.texto),
    descripcionBreve: str(f.descripcion_breve),
    detalleCompleto: str(f.detalle_completo),
    fuente: str(f.fuente),
    categoria: str(f.categoria)
  };
}

function cifrasDeDoc(v: unknown): CifraCinta[] {
  return Array.isArray(v)
    ? (v as unknown[]).map((s) => {
      const o = esObjeto(s) ? s : {};
      return { icono: str(o.icono), valor: (o.valor ?? '') as number | string, etiqueta: str(o.etiqueta) };
    })
    : [];
}

/** Port de docsToRiesgo. */
export function docsARiesgo(ciclos: readonly Obj[] = [], instituciones: readonly Obj[] = [], frecuentes: readonly Obj[] = []): RiesgoJson {
  const years: Record<string, CicloRiesgo> = {};
  for (const c of [...ciclos].sort((a, b) => str(a.anio).localeCompare(str(b.anio)))) {
    years[str(c.anio)] = {
      estadoRecoleccion: str(c.estado_recoleccion) || 'activo',
      fechaActualizacion: str(c.fecha_actualizacion),
      ribbonStats: cifrasDeDoc(c.ribbon_stats),
      instituciones: []
    };
  }
  const ordenadas = [...instituciones].sort((a, b) => {
    const cmp = str(a.anio).localeCompare(str(b.anio));
    return cmp !== 0 ? cmp : (Number(a.id) || 0) - (Number(b.id) || 0);
  });
  for (const row of ordenadas) {
    const anio = str(row.anio || '2025');
    years[anio] ??= { estadoRecoleccion: 'activo', fechaActualizacion: '', ribbonStats: [], instituciones: [] };
    years[anio].instituciones.push(docAInstitucionRiesgo(row));
  }
  const riesgosFrecuentes = [...frecuentes].sort(porNumero('orden')).map(docARiesgoFrecuente);
  return { years, riesgosFrecuentes };
}

/**
 * Ciclo vigente de Riesgo en la Mira para el tablero del panel: el año más reciente con instituciones,
 * la misma regla con que el sitio público elige el año inicial (anioMasRecienteConDatos). Los años
 * salen de los ciclos publicados (pia_riesgo_ciclos -> paquete `riesgo`). Sin paquete o sin ningún año
 * con instituciones: ciclo null y el total del paquete (`itemCount`) como respaldo.
 */
export function resumenCicloRiesgo(payload: unknown, totalPaquete: number | null): { total: number | null; ciclo: string | null } {
  if (payload === null || payload === undefined) return { total: totalPaquete, ciclo: null };
  const datos = coerceRiesgo(payload);
  if (!aniosRiesgo(datos).some((a) => tieneDatos(datos, a))) return { total: totalPaquete, ciclo: null };
  const ciclo = anioMasRecienteConDatos(datos);
  return { total: datos.years[ciclo]?.instituciones.length ?? 0, ciclo };
}

/** Payload del paquete público `riesgo` (misma ida y vuelta que buildBundlePayload del heredado). */
export function payloadRiesgo(ciclos: readonly Obj[], instituciones: readonly Obj[], frecuentes: readonly Obj[]): RiesgoJson {
  const docs = riesgoADocs(docsARiesgo(ciclos, instituciones, frecuentes));
  const de = (col: string) => docs.filter((d) => d.collection === col).map((d) => d.data as Obj);
  return docsARiesgo(de(COLECCIONES.riesgoCiclos), de(COLECCIONES.riesgoInstituciones), de(COLECCIONES.riesgoFrecuentes));
}

/**
 * Cinta de cifras del ciclo (riesgoRibbon del panel heredado). Igual que el heredado, «En proceso»
 * cuenta solo `no_cumple` y «En proceso»; las instituciones `parcial` no entran en ese porcentaje.
 */
export function cintaRiesgo(instituciones: readonly Pick<InstitucionRiesgo, 'estado' | 'buenasPracticas'>[], anio: string): CifraCinta[] {
  const total = instituciones.length;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const cumple = instituciones.filter((i) => i.estado === 'cumple').length;
  const enProceso = instituciones.filter((i) => i.estado === 'no_cumple' || i.estado === 'En proceso').length;
  const buenas = instituciones.filter((i) => i.buenasPracticas === true).length;
  return [
    { icono: 'building', valor: total, etiqueta: 'Instituciones' },
    { icono: 'check-circle', valor: `${pct(cumple)}%`, etiqueta: 'Cumplen' },
    { icono: 'loader-2', valor: `${pct(enProceso)}%`, etiqueta: 'En proceso' },
    { icono: 'star', valor: `${pct(buenas)}%`, etiqueta: 'Buenas prácticas GRC' },
    { icono: 'clock', valor: anio, etiqueta: 'Ciclo activo' }
  ];
}

// ---------------------------------------------------------------------------
// Validación
// ---------------------------------------------------------------------------

/** Estados que entiende la página pública (estadoVisibleRiesgo). */
export const ESTADOS_RIESGO: readonly { valor: string; texto: string }[] = Object.freeze([
  { valor: 'cumple', texto: 'Cumple' },
  { valor: 'parcial', texto: 'Cumplimiento parcial' },
  { valor: 'no_cumple', texto: 'En proceso (no cumple)' }
]);
export const NIVELES_RIESGO = Object.freeze(['Avanzado', 'Intermedio', 'Básico'] as const);
/** Sectores de los datos de Riesgo en la Mira (los que filtra la página pública). */
export const SECTORES_RIESGO = Object.freeze(['Ministerios', 'Secretarías', 'Gobernaciones', 'Otras dependencias'] as const);
/** Verificación de hallazgos de la CGC (estadoCgc de la página pública); '' = sin dato. */
export const VERIFICACIONES_CGC: readonly { valor: string; texto: string }[] = Object.freeze([
  { valor: '', texto: 'Sin dato' },
  { valor: 'Completado', texto: 'Completado' },
  { valor: 'En proceso', texto: 'En proceso' },
  { valor: 'Pendiente', texto: 'Pendiente' }
]);
/** Estados de recolección de un ciclo (estadoRecoleccion de la página pública). */
export const ESTADOS_RECOLECCION: readonly { valor: string; texto: string }[] = Object.freeze([
  { valor: 'completado', texto: 'Completado' },
  { valor: 'en_proceso', texto: 'En proceso' },
  { valor: 'no_iniciado', texto: 'No iniciado' }
]);

export interface EntradaInstitucionRiesgo {
  siglas?: string;
  nombre: string;
  sector: string;
  estado: string;
  nivel: string;
  checks: { identificacion: boolean; analisis: boolean; presentacion: boolean };
  buenasPracticas: boolean;
  verificacionCGC?: string;
}

export type InstitucionRiesgoValidada = Omit<InstitucionRiesgo, 'id' | 'fechaActualizacion'>;

export function validarInstitucionRiesgo(e: EntradaInstitucionRiesgo): InstitucionRiesgoValidada {
  const campos: Campos = {};
  const siglas = texto(campos, 'siglas', e.siglas, 'Las siglas', { max: 100 });
  // Obligatorio y de al menos 3 caracteres tras recortar (como schema-validator.js del heredado,
  // commit c5c9a61); firestore.rules exige lo mismo con nombre.trim().size() >= 3.
  const nombre = texto(campos, 'nombre', e.nombre, 'El nombre de la institución', { min: 3, max: 300 });
  const sector = opcion(campos, 'sector', e.sector, SECTORES_RIESGO, 'El sector');
  const estado = opcion(campos, 'estado', e.estado, ESTADOS_RIESGO.map((x) => x.valor), 'El estado de cumplimiento');
  const nivel = opcion(campos, 'nivel', e.nivel, NIVELES_RIESGO, 'El nivel');
  const verificacionCGC = opcion(campos, 'verificacionCGC', e.verificacionCGC ?? '', VERIFICACIONES_CGC.map((x) => x.valor), 'La verificación de la CGC');
  const c = e.checks ?? { identificacion: false, analisis: false, presentacion: false };
  for (const [k, v] of Object.entries({ identificacion: c.identificacion, analisis: c.analisis, presentacion: c.presentacion, buenasPracticas: e.buenasPracticas })) {
    if (typeof v !== 'boolean') campos[k] = 'Valor inválido (debe ser sí o no).';
  }
  fallar(campos);
  return {
    siglas, nombre, sector, estado, nivel, verificacionCGC,
    checks: { identificacion: c.identificacion, analisis: c.analisis, presentacion: c.presentacion },
    buenasPracticas: e.buenasPracticas
  };
}

/** Año de un ciclo: cuatro cifras entre 2000 y 2100. */
export function validarAnioRiesgo(anio: unknown): string {
  const t = typeof anio === 'string' || typeof anio === 'number' ? String(anio).trim() : '';
  if (!/^\d{4}$/.test(t) || Number(t) < 2000 || Number(t) > 2100) {
    const m = 'El año del ciclo debe tener cuatro cifras, entre 2000 y 2100.';
    throw new ErrorDatos('validacion', m, { anio: m });
  }
  return t;
}

/** Estado de recolección de un ciclo (lista cerrada). */
export function validarEstadoRecoleccion(estado: unknown): string {
  const campos: Campos = {};
  const v = opcion(campos, 'estadoRecoleccion', estado, ESTADOS_RECOLECCION.map((x) => x.valor), 'El estado de recolección');
  fallar(campos);
  return v;
}

/** Registro listo para institucionRiesgoADoc: datos validados + id + fecha de hoy (automática). */
export function registroInstitucionRiesgo(id: number, v: InstitucionRiesgoValidada, hoy: string = hoyIso()): InstitucionRiesgo {
  return { id, ...v, fechaActualizacion: hoy };
}

// ---------------------------------------------------------------------------
// AdminData (módulo `riesgo`)
// ---------------------------------------------------------------------------

export interface CicloRiesgoAdmin {
  anio: string;
  estadoRecoleccion: string;
  fechaActualizacion: string;
  ribbonStats: CifraCinta[];
  totalInstituciones: number;
  version: string;
}

export interface InstitucionRiesgoAdmin extends InstitucionRiesgo {
  anio: string;
  docId: string;
  version: string;
}

export interface AdminDataRiesgo {
  /** Ciclos (años) con su estado de recolección y el número de instituciones. */
  listarCiclosRiesgo(): Promise<CicloRiesgoAdmin[]>;
  /** Crea un ciclo vacío (año nuevo). */
  crearCicloRiesgo(anio: string, estadoRecoleccion: string): Promise<ResultadoEscritura<CicloRiesgoAdmin>>;
  /** Cambia el estado de recolección de un ciclo. */
  actualizarCicloRiesgo(anio: string, estadoRecoleccion: string, version: string): Promise<ResultadoEscritura<CicloRiesgoAdmin>>;
  /** Instituciones evaluadas en un ciclo, ordenadas por id. */
  listarInstitucionesRiesgo(anio: string): Promise<InstitucionRiesgoAdmin[]>;
  crearInstitucionRiesgo(anio: string, entrada: EntradaInstitucionRiesgo): Promise<ResultadoEscritura<InstitucionRiesgoAdmin>>;
  actualizarInstitucionRiesgo(anio: string, id: number, entrada: EntradaInstitucionRiesgo, version: string): Promise<ResultadoEscritura<InstitucionRiesgoAdmin>>;
  eliminarInstitucionRiesgo(anio: string, id: number, version: string): Promise<ResultadoEscritura<null>>;
  /** Riesgos frecuentes (solo lectura: el panel heredado tampoco los edita). */
  listarRiesgosFrecuentes(): Promise<RiesgoFrecuente[]>;
}
