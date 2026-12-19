// Riesgo en la Mira: tipo del paquete público `riesgo`, validación defensiva y las reglas de la
// página (año por defecto, años del selector, resúmenes, nivel visible, filtros, datos de la gráfica
// comparativa). Mismas reglas que riesgo/index.html.

/** Estado del ciclo de recolección de un año. */
export type EstadoRecoleccion = 'completado' | 'en_proceso' | 'no_iniciado';

/** Estado de cumplimiento de una institución ('no_cumple' se muestra como "En proceso"). */
export type EstadoRiesgo = 'cumple' | 'parcial' | 'no_cumple';
export type NivelRiesgo = 'Avanzado' | 'Intermedio' | 'Básico';

export interface InstitucionRiesgo {
  id: number;
  siglas: string;
  nombre: string;
  sector: string;
  /** Valor tal como viene del paquete (el sitio heredado admite también 'En proceso'). */
  estado: string;
  nivel: string;
  checks: { identificacion: boolean; analisis: boolean; presentacion: boolean };
  buenasPracticas: boolean;
  verificacionCGC: string;
  fechaActualizacion: string;
}

export interface EstadisticaCinta {
  icono: string;
  valor: string;
  etiqueta: string;
}

export interface CicloRiesgo {
  estadoRecoleccion: string;
  fechaActualizacion: string;
  ribbonStats: EstadisticaCinta[];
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

export interface RiesgoBundle {
  years: Record<string, CicloRiesgo>;
  riesgosFrecuentes: RiesgoFrecuente[];
}

type Obj = Record<string, unknown>;
const PROHIBIDAS = new Set(['__proto__', 'constructor', 'prototype']);

function esObjeto(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function texto(v: unknown, max: number): string {
  if (typeof v === 'string') return v.slice(0, max);
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return '';
}

function lista(v: unknown, max: number): unknown[] {
  return Array.isArray(v) ? v.slice(0, max) : [];
}

function coerceInstitucionRiesgo(raw: unknown, i: number): InstitucionRiesgo | null {
  if (!esObjeto(raw)) return null;
  const nombre = texto(raw.nombre, 300).trim();
  if (!nombre) return null;
  const checks = esObjeto(raw.checks) ? raw.checks : {};
  const id = typeof raw.id === 'number' && Number.isFinite(raw.id) ? Math.trunc(raw.id) : Number.parseInt(texto(raw.id, 12), 10);
  return {
    id: Number.isFinite(id) ? id : i + 1,
    siglas: texto(raw.siglas, 100),
    nombre,
    sector: texto(raw.sector, 160),
    estado: texto(raw.estado, 40) || 'no_cumple',
    nivel: texto(raw.nivel, 40) || 'Básico',
    checks: {
      identificacion: checks.identificacion === true,
      analisis: checks.analisis === true,
      presentacion: checks.presentacion === true
    },
    buenasPracticas: raw.buenasPracticas === true,
    verificacionCGC: texto(raw.verificacionCGC, 120),
    fechaActualizacion: texto(raw.fechaActualizacion, 50)
  };
}

function coerceCiclo(raw: unknown): CicloRiesgo {
  const r = esObjeto(raw) ? raw : {};
  return {
    estadoRecoleccion: texto(r.estadoRecoleccion, 40),
    fechaActualizacion: texto(r.fechaActualizacion, 50),
    ribbonStats: lista(r.ribbonStats, 20).filter(esObjeto).map((s) => ({
      icono: texto(s.icono, 80), valor: texto(s.valor, 60), etiqueta: texto(s.etiqueta, 120)
    })),
    instituciones: lista(r.instituciones, 2000)
      .map(coerceInstitucionRiesgo)
      .filter((x): x is InstitucionRiesgo => x !== null)
  };
}

/** Paquete `riesgo` -> { years, riesgosFrecuentes } validado. Años: solo claves de 4 dígitos. */
export function coerceRiesgo(raw: unknown): RiesgoBundle {
  const r = esObjeto(raw) ? raw : {};
  const years: Record<string, CicloRiesgo> = {};
  if (esObjeto(r.years)) {
    for (const [anio, ciclo] of Object.entries(r.years)) {
      if (PROHIBIDAS.has(anio) || !/^\d{4}$/.test(anio) || ciclo === null) continue;
      years[anio] = coerceCiclo(ciclo);
    }
  }
  const riesgosFrecuentes = lista(r.riesgosFrecuentes, 200).filter(esObjeto).map((f) => ({
    icono: texto(f.icono, 100),
    texto: texto(f.texto, 350),
    descripcionBreve: texto(f.descripcionBreve, 600),
    detalleCompleto: texto(f.detalleCompleto, 3000),
    fuente: texto(f.fuente, 250),
    categoria: texto(f.categoria, 160)
  })).filter((f) => f.texto !== '');
  return { years, riesgosFrecuentes };
}

const porAnio = (a: string, b: string) => Number(a) - Number(b);

/** Años del paquete, de menor a mayor. */
export function aniosRiesgo(data: RiesgoBundle): string[] {
  return Object.keys(data.years).sort(porAnio);
}

export function tieneDatos(data: RiesgoBundle, anio: string): boolean {
  return (data.years[anio]?.instituciones.length ?? 0) > 0;
}

/** Año más reciente con instituciones ('2025' si ninguno tiene). */
export function anioMasRecienteConDatos(data: RiesgoBundle): string {
  const conDatos = aniosRiesgo(data).filter((a) => tieneDatos(data, a));
  return conDatos.at(-1) ?? '2025';
}

/** Años de los botones del encabezado: los del paquete más 2027 y 2028 (como el sitio heredado). */
export function aniosSelector(data: RiesgoBundle): string[] {
  return [...new Set([...aniosRiesgo(data), '2027', '2028'])].sort(porAnio);
}

/** Estado de recolección declarado del año, o deducido de si tiene instituciones. */
export function estadoRecoleccion(data: RiesgoBundle, anio: string): EstadoRecoleccion {
  const declarado = data.years[anio]?.estadoRecoleccion;
  if (declarado === 'completado' || declarado === 'en_proceso' || declarado === 'no_iniciado') return declarado;
  if (declarado) return 'no_iniciado';
  return tieneDatos(data, anio) ? 'completado' : 'no_iniciado';
}

/** Estado visible: 'no_cumple' y cualquier otro valor se muestran como "En proceso". */
export function estadoVisibleRiesgo(inst: Pick<InstitucionRiesgo, 'estado'>): EstadoRiesgo {
  if (inst.estado === 'cumple') return 'cumple';
  if (inst.estado === 'parcial') return 'parcial';
  return 'no_cumple';
}

/** Nivel mostrado: parcial = Intermedio; Avanzado si así viene; si no, Básico (getNivelDisplay). */
export function nivelVisibleRiesgo(inst: Pick<InstitucionRiesgo, 'estado' | 'nivel'>): NivelRiesgo {
  if (inst.estado === 'parcial') return 'Intermedio';
  if (inst.nivel === 'Avanzado') return 'Avanzado';
  return 'Básico';
}

export type EstadoCgc = 'completado' | 'proceso' | 'pendiente' | 'sin_dato';

/** Verificación de hallazgos de la CGC: solo los tres valores conocidos; lo demás, sin dato. */
export function estadoCgc(valor: string): EstadoCgc {
  if (valor === 'Completado') return 'completado';
  if (valor === 'En proceso') return 'proceso';
  if (valor === 'Pendiente') return 'pendiente';
  return 'sin_dato';
}

/** Siglas para mostrar ('' si vienen vacías o como 'N/A'). */
export function siglasVisibles(inst: Pick<InstitucionRiesgo, 'siglas'>): string {
  const s = inst.siglas.trim();
  return s && s !== 'N/A' ? s : '';
}

export interface ResumenRiesgo {
  total: number;
  cumple: number;
  parcial: number;
  /** 'no_cumple' o 'En proceso'. */
  enProceso: number;
  buenasPracticas: number;
  avanzado: number;
  pctCumple: number;
  pctParcial: number;
  pctEnProceso: number;
  pctBuenasPracticas: number;
}

export function resumenRiesgo(insts: readonly InstitucionRiesgo[]): ResumenRiesgo {
  const total = insts.length;
  const cumple = insts.filter((i) => i.estado === 'cumple').length;
  const parcial = insts.filter((i) => i.estado === 'parcial').length;
  const enProceso = insts.filter((i) => i.estado === 'no_cumple' || i.estado === 'En proceso').length;
  const buenasPracticas = insts.filter((i) => i.buenasPracticas).length;
  const avanzado = insts.filter((i) => i.nivel === 'Avanzado').length;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  return {
    total, cumple, parcial, enProceso, buenasPracticas, avanzado,
    pctCumple: pct(cumple), pctParcial: pct(parcial), pctEnProceso: pct(enProceso), pctBuenasPracticas: pct(buenasPracticas)
  };
}

/** Valores automáticos de los KPI de `ui_config.kpis.riesgo` (autoKey -> valor). */
export function valoresKpiRiesgo(insts: readonly InstitucionRiesgo[], anio: string): Record<string, number | string> {
  const r = resumenRiesgo(insts);
  return {
    totalInstituciones: r.total,
    pctCumplen: r.pctCumple,
    pctEnProceso: r.pctEnProceso,
    pctBuenasPracticas: r.pctBuenasPracticas,
    cicloActivo: anio || '--'
  };
}

export interface FiltrosRiesgo {
  texto: string;
  sector: string;
  institucion: string;
  estado: '' | EstadoRiesgo;
}

export const FILTROS_RIESGO_VACIOS: Readonly<FiltrosRiesgo> = Object.freeze({ texto: '', sector: '', institucion: '', estado: '' });

/** Filtro del catálogo y de la gráfica. `favoritas` (ids) limita a las instituciones seguidas. */
export function filtrarRiesgo(insts: readonly InstitucionRiesgo[], f: FiltrosRiesgo, favoritas?: ReadonlySet<number> | null): InstitucionRiesgo[] {
  const q = f.texto.trim().toLowerCase();
  return insts.filter((i) => {
    if (f.sector && i.sector !== f.sector) return false;
    if (f.institucion && i.nombre !== f.institucion) return false;
    if (f.estado && i.estado !== f.estado) return false;
    if (favoritas && !favoritas.has(i.id)) return false;
    if (q && !`${i.nombre} ${i.siglas}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function sectoresRiesgo(insts: readonly InstitucionRiesgo[]): string[] {
  return [...new Set(insts.map((i) => i.sector).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
}

export function nombresRiesgo(insts: readonly InstitucionRiesgo[], sector = ''): string[] {
  return [...new Set(insts.filter((i) => !sector || i.sector === sector).map((i) => i.nombre))].sort((a, b) => a.localeCompare(b, 'es'));
}

/** Todas las instituciones de todos los años (para los filtros de la gráfica). */
export function institucionesDeTodosLosAnios(data: RiesgoBundle): InstitucionRiesgo[] {
  return aniosRiesgo(data).flatMap((a) => data.years[a]?.instituciones ?? []);
}

/** Porcentaje de cumplimiento de una institución en la gráfica: cumple 100, parcial 50, otro 0. */
export function porcentajeCumplimiento(estado: string): number {
  if (estado === 'cumple') return 100;
  if (estado === 'parcial') return 50;
  return 0;
}

export interface PuntoComparacion { pct: number; nivel: string; estado: string }

export interface DatosComparacion {
  /** Nombres de institución, ordenados por nivel (Avanzado, Intermedio, Básico) del primer año. */
  instituciones: string[];
  /** institución -> año -> dato (ausente si la institución no está ese año). */
  valores: Map<string, Record<string, PuntoComparacion>>;
}

/** Datos de la gráfica comparativa entre años (barras, líneas y áreas). */
export function datosComparacion(data: RiesgoBundle, anios: readonly string[], f: FiltrosRiesgo): DatosComparacion {
  const valores = new Map<string, Record<string, PuntoComparacion>>();
  for (const anio of anios) {
    for (const inst of filtrarRiesgo(data.years[anio]?.instituciones ?? [], f)) {
      const fila = valores.get(inst.nombre) ?? {};
      fila[anio] = { pct: porcentajeCumplimiento(inst.estado), nivel: inst.nivel, estado: inst.estado };
      valores.set(inst.nombre, fila);
    }
  }
  const ORDEN: Record<string, number> = { Avanzado: 1, Intermedio: 2, Básico: 3 };
  const nivelDe = (nombre: string) => {
    const fila = valores.get(nombre) ?? {};
    const primero = Object.keys(fila)[0];
    return (primero && fila[primero]?.nivel) || 'Básico';
  };
  // sort es estable: a igual nivel se conserva el orden del paquete (como el sitio heredado).
  const instituciones = [...valores.keys()].sort((a, b) => (ORDEN[nivelDe(a)] ?? 2) - (ORDEN[nivelDe(b)] ?? 2));
  return { instituciones, valores };
}

export interface Distribucion { cumple: number; parcial: number; enProceso: number; total: number }

/** Distribución por estado de un año (gráfica de pastel). */
export function distribucionRiesgo(data: RiesgoBundle, anio: string, f: FiltrosRiesgo): Distribucion {
  const insts = filtrarRiesgo(data.years[anio]?.instituciones ?? [], f);
  return {
    cumple: insts.filter((i) => i.estado === 'cumple').length,
    parcial: insts.filter((i) => i.estado === 'parcial').length,
    enProceso: insts.filter((i) => i.estado === 'no_cumple' || i.estado === 'En proceso').length,
    total: insts.length
  };
}

/**
 * Años preseleccionados en el comparador: el año actual y 2025 si existe (como el sitio heredado),
 * como máximo 3, ordenados.
 */
export function aniosComparacionIniciales(data: RiesgoBundle, actual: string): string[] {
  const disponibles = aniosRiesgo(data);
  const sel = disponibles.filter((a) => a === actual || (a === '2025' && actual !== '2025'));
  return (sel.length > 0 ? sel : disponibles.slice(-1)).slice(0, 3);
}

/** Alterna un año en la comparación: mínimo 1, máximo 3 seleccionados. */
export function alternarAnioComparacion(seleccion: readonly string[], anio: string): string[] {
  if (seleccion.includes(anio)) return seleccion.length > 1 ? seleccion.filter((a) => a !== anio) : [...seleccion];
  if (seleccion.length >= 3) return [...seleccion];
  return [...seleccion, anio].sort(porAnio);
}
