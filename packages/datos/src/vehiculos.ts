// Reglas de Transparencia Vehicular que no dependen de la interfaz: criterios del lineamiento,
// semáforo de cumplimiento y filtros/orden del catálogo de instituciones.

import type { CriterioInstitucion, InstitucionVehicular } from './tipos';

/** Los 7 criterios del Lineamiento técnico 2024, en el orden en que se muestran. */
export const CRITERIOS_VEHICULARES = [
  'procedimiento_asignacion',
  'registro_interno',
  'publicacion_registro',
  'canal_auditoria',
  'identificacion_logotipo',
  'disposicion_excepcional',
  'justificacion_seguridad'
] as const;

export type ClaveCriterio = (typeof CRITERIOS_VEHICULARES)[number];
export const TOTAL_CRITERIOS = CRITERIOS_VEHICULARES.length;

export type EstadoVisible = 'cumple' | 'proceso' | 'nocumple';

/**
 * Estado de un criterio para mostrarlo. Un criterio ausente cuenta como "no cumple".
 * (El sitio heredado mostraba un criterio ausente como "cumple" en la ficha pero no lo contaba en
 * el semáforo; aquí la regla es una sola.)
 */
export function estadoCriterio(c: CriterioInstitucion | undefined | null): EstadoVisible {
  if (!c) return 'nocumple';
  if (c.estado === 'proceso' || c.estado === 'parcial') return 'proceso';
  if (c.cumple || c.estado === 'cumple') return 'cumple';
  return 'nocumple';
}

export interface ResumenCriterios {
  cumplidos: number;
  pendientes: number;
  /** Porcentaje con dos decimales (0–100). */
  porcentaje: number;
  nivel: EstadoVisible;
}

/** Resumen de criterios de una institución: cumple = 7/7, en proceso = 1–6, no cumple = 0. */
export function resumenCriterios(inst: Pick<InstitucionVehicular, 'criterios'> | null | undefined): ResumenCriterios {
  let cumplidos = 0;
  for (const clave of CRITERIOS_VEHICULARES) {
    if (estadoCriterio(inst?.criterios?.[clave]) === 'cumple') cumplidos += 1;
  }
  const porcentaje = Number(((cumplidos / TOTAL_CRITERIOS) * 100).toFixed(2));
  const nivel: EstadoVisible = cumplidos === TOTAL_CRITERIOS ? 'cumple' : cumplidos > 0 ? 'proceso' : 'nocumple';
  return { cumplidos, pendientes: TOTAL_CRITERIOS - cumplidos, porcentaje, nivel };
}

export interface Semaforo {
  cumple: number;
  proceso: number;
  nocumple: number;
  total: number;
  /** Cumplimiento general: criterios cumplidos / (instituciones × 7), en porcentaje con 2 decimales. */
  porcentajeGeneral: number;
  /** Proporción de instituciones en cada nivel (0–100), para la barra. */
  proporcion: { cumple: number; proceso: number; nocumple: number };
}

export function calcularSemaforo(instituciones: readonly InstitucionVehicular[]): Semaforo {
  let cumple = 0;
  let proceso = 0;
  let nocumple = 0;
  let suma = 0;
  for (const inst of instituciones) {
    const r = resumenCriterios(inst);
    suma += r.cumplidos;
    if (r.nivel === 'cumple') cumple += 1;
    else if (r.nivel === 'proceso') proceso += 1;
    else nocumple += 1;
  }
  const total = instituciones.length;
  const pct = (n: number) => (total > 0 ? (n / total) * 100 : 0);
  return {
    cumple,
    proceso,
    nocumple,
    total,
    porcentajeGeneral: total > 0 ? Number(((suma / (total * TOTAL_CRITERIOS)) * 100).toFixed(2)) : 0,
    proporcion: { cumple: pct(cumple), proceso: pct(proceso), nocumple: pct(nocumple) }
  };
}

// ---------------------------------------------------------------------------
// Catálogo
// ---------------------------------------------------------------------------

export interface FilaCatalogo {
  nombre: string;
  siglas: string;
  sector: string;
  total: number;
  cumplidos: number;
  pendientes: number;
  porcentaje: number;
  nivel: EstadoVisible;
  /** Registro publicado: tiene vehículos cargados o cumple el criterio de publicación del registro. */
  registroPublicado: boolean;
  tieneDocumentos: boolean;
  institucion: InstitucionVehicular;
}

export function filasCatalogo(instituciones: readonly InstitucionVehicular[]): FilaCatalogo[] {
  return instituciones.map((inst) => {
    const r = resumenCriterios(inst);
    const total = Number(inst.totalVehiculos) || 0;
    return {
      nombre: inst.nombre,
      siglas: inst.siglas || '—',
      sector: inst.sector,
      total,
      cumplidos: r.cumplidos,
      pendientes: r.pendientes,
      porcentaje: r.porcentaje,
      nivel: r.nivel,
      registroPublicado: total > 0 || estadoCriterio(inst.criterios?.publicacion_registro) === 'cumple',
      tieneDocumentos: Array.isArray(inst.documentosPublicos) && inst.documentosPublicos.length > 0,
      institucion: inst
    };
  });
}

export interface FiltrosCatalogo {
  texto: string;
  sector: string;
  institucion: string;
  registro: '' | 'publicado' | 'pendiente';
  documentos: '' | 'con_docs' | 'sin_docs';
  nivel: '' | EstadoVisible;
  criterio: '' | ClaveCriterio;
}

export const FILTROS_VACIOS: Readonly<FiltrosCatalogo> = Object.freeze({
  texto: '', sector: '', institucion: '', registro: '', documentos: '', nivel: '', criterio: ''
});

function sinTildes(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function filtrarCatalogo(filas: readonly FilaCatalogo[], f: FiltrosCatalogo): FilaCatalogo[] {
  const texto = sinTildes(f.texto.trim());
  return filas.filter((fila) => {
    if (texto && !sinTildes(fila.nombre).includes(texto) && !sinTildes(fila.siglas).includes(texto)) return false;
    if (f.sector && fila.sector !== f.sector) return false;
    if (f.institucion && fila.nombre !== f.institucion) return false;
    if (f.registro === 'publicado' && !fila.registroPublicado) return false;
    if (f.registro === 'pendiente' && fila.registroPublicado) return false;
    if (f.documentos === 'con_docs' && !fila.tieneDocumentos) return false;
    if (f.documentos === 'sin_docs' && fila.tieneDocumentos) return false;
    if (f.nivel && fila.nivel !== f.nivel) return false;
    if (f.criterio && estadoCriterio(fila.institucion.criterios?.[f.criterio]) !== 'cumple') return false;
    return true;
  });
}

export type ColumnaOrden = 'nombre' | 'siglas' | 'sector' | 'cumplidos' | 'total';
export interface Orden { columna: ColumnaOrden; direccion: 'asc' | 'desc' }

export function ordenarCatalogo(filas: readonly FilaCatalogo[], orden: Orden): FilaCatalogo[] {
  const dir = orden.direccion === 'asc' ? 1 : -1;
  return [...filas].sort((a, b) => {
    const va = a[orden.columna];
    const vb = b[orden.columna];
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
    return String(va).localeCompare(String(vb), 'es') * dir;
  });
}

export interface Pagina<T> { filas: T[]; pagina: number; totalPaginas: number }

export function paginar<T>(filas: readonly T[], pagina: number, tamano: number): Pagina<T> {
  const totalPaginas = Math.max(1, Math.ceil(filas.length / tamano));
  const actual = Math.min(Math.max(1, Math.trunc(pagina) || 1), totalPaginas);
  const inicio = (actual - 1) * tamano;
  return { filas: filas.slice(inicio, inicio + tamano), pagina: actual, totalPaginas };
}

/** Sectores presentes en el catálogo, ordenados (para el filtro "Tipo de institución"). */
export function sectoresDelCatalogo(instituciones: readonly InstitucionVehicular[]): string[] {
  return [...new Set(instituciones.map((i) => i.sector).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
}
