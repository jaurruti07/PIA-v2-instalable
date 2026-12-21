// Métricas de portada principal (pia_portal_metricas/portal_1, paquete `portal`): conversión,
// validación y la parte de AdminData del módulo `portal` (cinta «El ecosistema en cifras» del inicio).
//
// La conversión es port del modelo heredado (portalToDocs, docsToPortal) y la normalización y
// las operaciones son port de admin/js/api-local/handlers/portal-metricas.js (normalizePortal,
// validate, create, update, reorder, remove). Todas las métricas viven en UN documento, así que la
// concurrencia es por documento (igual que el ETag del módulo en el heredado).

import { iconoFormaCorta, sanitizeIconClass } from '../seguridad';
import { COLECCIONES } from './constantes';
import { ErrorDatos } from './errores';
import type { DocPia } from './modelo';
import type { ResultadoEscritura } from './admin-data';
import { esObjeto, fallar, int, porNumero, str, texto, type Campos, type Obj } from './tableros-riesgo-metricas-comun';
import { limpiarTexto } from './validacion';

export interface MetricaPortal {
  id: number;
  clave: string;
  valor: number;
  sufijo: string;
  titulo: string;
  descripcion: string;
  icono: string;
  activo: boolean;
  orden: number;
}

export interface PortalJson {
  oficinasProbidad: number;
  canalesDenuncia: number;
  denunciasPenales: number;
  plataformasActivas: number;
  metricas: MetricaPortal[];
}

export interface DocPortalMetricas {
  docId: string; id: number; oficinas_probidad: number; canales_denuncia: number; denuncias_penales: number;
  plataformas_activas: number; metricas: MetricaPortal[];
}

/** Id del único documento de métricas. */
export const DOC_METRICAS_PORTAL = 'portal_1';
/** Máximo de métricas (firestore.rules: metricas.size() <= 30). */
export const MAX_METRICAS_PORTAL = 30;
/** Más de esta cantidad de métricas visibles activa el carrusel de la portada pública. */
export const UMBRAL_CARRUSEL_METRICAS = 4;
export const ICONO_METRICA_POR_DEFECTO = 'fas fa-chart-line';

/** Métricas por defecto (DEFAULT_PORTAL_METRICS del heredado): se muestran si no hay nada guardado. */
export const METRICAS_POR_DEFECTO: readonly MetricaPortal[] = Object.freeze([
  { id: 1, clave: 'oficinasProbidad', valor: 65, sufijo: '+', titulo: 'Instancias de Asuntos de Probidad', descripcion: 'Instituciones del Ejecutivo con un órgano especializado en probidad', icono: 'fas fa-building', activo: true, orden: 1 },
  { id: 2, clave: 'canalesDenuncia', valor: 200, sufijo: '+', titulo: 'Canales de denuncia', descripcion: 'Correos, teléfonos, formularios, entre otros', icono: 'fas fa-envelope-open-text', activo: true, orden: 2 },
  { id: 3, clave: 'denunciasPenales', valor: 450, sufijo: '+', titulo: 'Denuncias penales o querellas', descripcion: 'En proceso y resueltas', icono: 'fas fa-gavel', activo: true, orden: 3 },
  { id: 4, clave: 'plataformasActivas', valor: 8, sufijo: '', titulo: 'Plataformas activas', descripcion: 'Integradas para la transparencia', icono: 'fas fa-layer-group', activo: true, orden: 4 }
]);

/** Galería de íconos sugeridos del formulario heredado (clase Font Awesome y etiqueta). */
export const GALERIA_ICONOS_METRICAS: readonly { clase: string; etiqueta: string }[] = Object.freeze([
  { clase: 'fas fa-building', etiqueta: 'Instituciones' },
  { clase: 'fas fa-envelope-open-text', etiqueta: 'Canales' },
  { clase: 'fas fa-gavel', etiqueta: 'Denuncias / Legal' },
  { clase: 'fas fa-layer-group', etiqueta: 'Plataformas' },
  { clase: 'fas fa-shield-alt', etiqueta: 'Integridad' },
  { clase: 'fas fa-balance-scale', etiqueta: 'Probidad / Ética' },
  { clase: 'fas fa-landmark', etiqueta: 'Estado / Gobierno' },
  { clase: 'fas fa-users', etiqueta: 'Ciudadanía' },
  { clase: 'fas fa-chart-line', etiqueta: 'Indicadores' },
  { clase: 'fas fa-chart-pie', etiqueta: 'Estadísticas' },
  { clase: 'fas fa-file-contract', etiqueta: 'Protocolos' },
  { clase: 'fas fa-check-circle', etiqueta: 'Cumplimiento' },
  { clase: 'fas fa-eye', etiqueta: 'Transparencia' },
  { clase: 'fas fa-handshake', etiqueta: 'Participación' },
  { clase: 'fas fa-clipboard-check', etiqueta: 'Auditoría' },
  { clase: 'fas fa-bullhorn', etiqueta: 'Alertas' },
  { clase: 'fas fa-search', etiqueta: 'Consultas' },
  { clase: 'fas fa-globe', etiqueta: 'Portal Web' },
  { clase: 'fas fa-lock', etiqueta: 'Seguridad' },
  { clase: 'fas fa-award', etiqueta: 'Reconocimiento' },
  { clase: 'fas fa-folder-open', etiqueta: 'Expedientes' },
  { clase: 'fas fa-phone-volume', etiqueta: 'Línea Directa' },
  { clase: 'fas fa-car', etiqueta: 'Vehículos' },
  { clase: 'fas fa-laptop-code', etiqueta: 'Digital' }
]);

// ---------------------------------------------------------------------------
// Conversión (port del modelo heredado)
// ---------------------------------------------------------------------------

/** Port de portalToDocs: un solo documento `portal_1`. */
export function portalADocs(p: unknown): DocPia<DocPortalMetricas>[] {
  const r = esObjeto(p) ? p : {};
  const metricas = (Array.isArray(r.metricas) ? (r.metricas as unknown[]) : []).slice(0, 30).map((x, i) => {
    const m = esObjeto(x) ? x : {};
    return {
      id: int(m.id ?? i + 1, 0, 1000, i + 1),
      clave: str(m.clave, 80) || `custom_${i + 1}`,
      valor: int(m.valor, 0, 10000000, 0),
      sufijo: str(m.sufijo, 20),
      titulo: str(m.titulo, 160),
      descripcion: str(m.descripcion, 300),
      icono: str(m.icono, 100) || ICONO_METRICA_POR_DEFECTO,
      activo: m.activo !== false,
      orden: int(m.orden ?? i + 1, 0, 100, i + 1)
    };
  });
  const data: DocPortalMetricas = {
    docId: DOC_METRICAS_PORTAL,
    id: 1,
    oficinas_probidad: int(r.oficinasProbidad, 0, 100000, 0),
    canales_denuncia: int(r.canalesDenuncia, 0, 100000, 0),
    denuncias_penales: int(r.denunciasPenales, 0, 100000, 0),
    plataformas_activas: int(r.plataformasActivas, 0, 1000, 0),
    metricas
  };
  return [{ collection: COLECCIONES.portalMetricas, id: data.docId, data }];
}

/** Port de docsToPortal. */
export function docsAPortal(docs: readonly Obj[] = []): PortalJson {
  const r = [...docs].sort(porNumero('id'))[0];
  if (!r) return { oficinasProbidad: 0, canalesDenuncia: 0, denunciasPenales: 0, plataformasActivas: 0, metricas: [] };
  return {
    oficinasProbidad: int(r.oficinas_probidad, 0, 100000, 0),
    canalesDenuncia: int(r.canales_denuncia, 0, 100000, 0),
    denunciasPenales: int(r.denuncias_penales, 0, 100000, 0),
    plataformasActivas: int(r.plataformas_activas, 0, 1000, 0),
    metricas: (Array.isArray(r.metricas) ? (r.metricas as unknown[]) : []).map((x, i) => {
      const m = esObjeto(x) ? x : {};
      return {
        id: int(m.id ?? i + 1, 0, 1000, i + 1),
        clave: str(m.clave) || `custom_${i + 1}`,
        valor: int(m.valor, 0, 10000000, 0),
        sufijo: str(m.sufijo),
        titulo: str(m.titulo),
        descripcion: str(m.descripcion),
        icono: str(m.icono) || ICONO_METRICA_POR_DEFECTO,
        activo: m.activo !== false,
        orden: int(m.orden ?? i + 1, 0, 100, i + 1)
      };
    })
  };
}

/** Payload del paquete público `portal` (misma ida y vuelta que buildBundlePayload del heredado). */
export function payloadPortal(docs: readonly Obj[]): PortalJson {
  return docsAPortal(portalADocs(docsAPortal(docs)).map((d) => d.data as unknown as Obj));
}

/**
 * Port de normalizePortal (handlers/portal-metricas.js): sin métricas guardadas usa las cuatro por
 * defecto; ordena por `orden` (y id) y renumera 1..n; los cuatro campos históricos toman el valor de
 * la métrica con su misma clave.
 */
export function normalizarPortal(src: Partial<PortalJson> & Obj): PortalJson {
  const lista = Array.isArray(src.metricas) ? (src.metricas as unknown[]) : [];
  let metricas: MetricaPortal[] = lista.length > 0
    ? lista.map((x, idx) => {
      const m = esObjeto(x) ? x : {};
      return {
        id: Number(m.id) > 0 ? Math.round(Number(m.id)) : idx + 1,
        clave: str(m.clave || `metric_${idx + 1}`).trim().slice(0, 60),
        valor: Number(m.valor) >= 0 ? Number(m.valor) : 0,
        sufijo: str(m.sufijo ?? '').trim().slice(0, 12),
        titulo: str(m.titulo || `Métrica ${idx + 1}`).trim().slice(0, 120),
        descripcion: str(m.descripcion ?? '').trim().slice(0, 240),
        icono: sanitizeIconClass(m.icono, ICONO_METRICA_POR_DEFECTO),
        activo: m.activo !== false,
        orden: Number.isFinite(Number(m.orden)) ? Number(m.orden) : idx + 1
      };
    })
    : METRICAS_POR_DEFECTO.map((m) => ({ ...m }));
  metricas = metricas.sort((a, b) => (a.orden - b.orden) || (a.id - b.id)).map((m, idx) => ({ ...m, orden: idx + 1 }));
  const historicos = {
    oficinasProbidad: Number(src.oficinasProbidad) || 65,
    canalesDenuncia: Number(src.canalesDenuncia) || 200,
    denunciasPenales: Number(src.denunciasPenales) || 450,
    plataformasActivas: Number(src.plataformasActivas) || 8
  };
  for (const k of Object.keys(historicos) as (keyof typeof historicos)[]) {
    const m = metricas.find((x) => x.clave === k);
    if (m) historicos[k] = Math.max(0, Math.round(Number(m.valor) || 0));
  }
  return { ...historicos, metricas };
}

// ---------------------------------------------------------------------------
// Validación
// ---------------------------------------------------------------------------

export interface EntradaMetrica {
  valor: string | number;
  sufijo?: string;
  titulo: string;
  descripcion?: string;
  icono: string;
  activo: boolean;
  /** Posición 1..n (opcional; vacía = al final). */
  orden?: string | number;
}

export type MetricaValidada = Omit<MetricaPortal, 'id' | 'clave' | 'orden'> & { orden: number | null };

const ICONO_RE = /^fa(?:s|r|b|l|d|ss|sr)?\s+fa-[a-z0-9-]+$/i;
const ICONO_CORTO_RE = /^fa-[a-z0-9-]+$/i;

/** true si el texto es una clase Font Awesome aceptada («fas fa-gavel», «fa-solid fa-gavel» o «fa-gavel»). */
export function iconoMetricaValido(v: unknown): boolean {
  const t = iconoFormaCorta(limpiarTexto(v));
  return ICONO_RE.test(t) || ICONO_CORTO_RE.test(t);
}

export function validarMetrica(e: EntradaMetrica): MetricaValidada {
  const campos: Campos = {};
  const titulo = texto(campos, 'titulo', e.titulo, 'El título', { min: 2, max: 120 });
  const sufijo = texto(campos, 'sufijo', e.sufijo, 'El sufijo', { max: 12 });
  const descripcion = texto(campos, 'descripcion', e.descripcion, 'El texto debajo de la métrica', { max: 240 });
  const valorTexto = limpiarTexto(e.valor);
  let valor = 0;
  if (!/^\d{1,8}$/.test(valorTexto) || Number(valorTexto) > 10000000) {
    campos.valor = 'El valor debe ser un número entero entre 0 y 10,000,000.';
  } else {
    valor = Number(valorTexto);
  }
  let icono = ICONO_METRICA_POR_DEFECTO;
  if (!iconoMetricaValido(e.icono)) {
    campos.icono = 'El ícono debe ser una clase Font Awesome válida (por ejemplo «fas fa-shield-alt», «fa-solid fa-car» o «fa-car»).';
  } else {
    icono = sanitizeIconClass(e.icono, ICONO_METRICA_POR_DEFECTO);
  }
  if (typeof e.activo !== 'boolean') campos.activo = 'Indique si la métrica es visible.';
  let orden: number | null = null;
  const ordenTexto = limpiarTexto(e.orden);
  if (ordenTexto) {
    if (!/^\d{1,3}$/.test(ordenTexto) || Number(ordenTexto) < 1 || Number(ordenTexto) > 100) campos.orden = 'La posición debe ser un número entero entre 1 y 100.';
    else orden = Number(ordenTexto);
  }
  fallar(campos);
  return { valor, sufijo, titulo, descripcion, icono, activo: e.activo, orden };
}

// --- Operaciones puras sobre el estado normalizado (port de create/update/reorder/remove) -----------

export function agregarMetrica(p: PortalJson, v: MetricaValidada): { portal: PortalJson; id: number } {
  if (p.metricas.length >= MAX_METRICAS_PORTAL) {
    throw new ErrorDatos('validacion', `El portal admite como máximo ${MAX_METRICAS_PORTAL} métricas.`);
  }
  const id = p.metricas.reduce((max, m) => Math.max(max, Number(m.id) || 0), 0) + 1;
  const orden = v.orden && v.orden > 0 ? v.orden : p.metricas.length + 1;
  // Con la misma posición que una existente, la nueva va DESPUÉS (desempate por id, como el heredado).
  const metrica: MetricaPortal = { id, clave: `custom_${id}`, valor: v.valor, sufijo: v.sufijo, titulo: v.titulo, descripcion: v.descripcion, icono: v.icono, activo: v.activo, orden };
  return { portal: normalizarPortal({ ...p, metricas: [...p.metricas, metrica] }), id };
}

export function cambiarMetrica(p: PortalJson, id: number, cambios: Partial<MetricaValidada>): PortalJson {
  const idx = p.metricas.findIndex((m) => m.id === id);
  const previa = p.metricas[idx];
  if (!previa) throw new ErrorDatos('no-encontrado', 'La métrica ya no existe (otro operador pudo haberla eliminado).');
  const siguiente: MetricaPortal = {
    ...previa,
    ...(cambios.valor !== undefined ? { valor: cambios.valor } : {}),
    ...(cambios.sufijo !== undefined ? { sufijo: cambios.sufijo } : {}),
    ...(cambios.titulo !== undefined ? { titulo: cambios.titulo } : {}),
    ...(cambios.descripcion !== undefined ? { descripcion: cambios.descripcion } : {}),
    ...(cambios.icono !== undefined ? { icono: cambios.icono } : {}),
    ...(cambios.activo !== undefined ? { activo: cambios.activo } : {}),
    ...(cambios.orden !== undefined && cambios.orden !== null ? { orden: cambios.orden } : {})
  };
  const metricas = [...p.metricas];
  metricas[idx] = siguiente;
  return normalizarPortal({ ...p, metricas });
}

export function reordenarMetricasPortal(p: PortalJson, idsOrdenados: readonly number[]): PortalJson {
  if (!idsOrdenados.length) throw new ErrorDatos('validacion', 'Indique el nuevo orden de las métricas.');
  const porId = new Map(p.metricas.map((m) => [m.id, m]));
  const usados = new Set<number>();
  const nuevas: MetricaPortal[] = [];
  for (const id of idsOrdenados) {
    const m = porId.get(id);
    if (m && !usados.has(id)) { usados.add(id); nuevas.push({ ...m, orden: nuevas.length + 1 }); }
  }
  for (const m of p.metricas) if (!usados.has(m.id)) nuevas.push({ ...m, orden: nuevas.length + 1 });
  return normalizarPortal({ ...p, metricas: nuevas });
}

export function quitarMetrica(p: PortalJson, id: number): { portal: PortalJson; quitada: MetricaPortal } {
  const quitada = p.metricas.find((m) => m.id === id);
  if (!quitada) throw new ErrorDatos('no-encontrado', 'La métrica ya no existe (otro operador pudo haberla eliminado).');
  if (p.metricas.length <= 1) throw new ErrorDatos('validacion', 'Debe permanecer al menos una métrica registrada en el portal.');
  return { portal: normalizarPortal({ ...p, metricas: p.metricas.filter((m) => m !== quitada) }), quitada };
}

// ---------------------------------------------------------------------------
// AdminData (módulo `portal`)
// ---------------------------------------------------------------------------

export interface EstadoMetricasPortal {
  portal: PortalJson;
  /** false = no hay documento guardado y se muestran las métricas por defecto. */
  guardado: boolean;
  /** Versión del documento (control de concurrencia de todas las métricas). */
  version: string;
}

export interface AdminDataMetricas {
  leerMetricasPortal(): Promise<EstadoMetricasPortal>;
  crearMetricaPortal(entrada: EntradaMetrica, version: string): Promise<ResultadoEscritura<EstadoMetricasPortal>>;
  actualizarMetricaPortal(id: number, entrada: EntradaMetrica, version: string): Promise<ResultadoEscritura<EstadoMetricasPortal>>;
  /** Mostrar u ocultar una métrica en la portada. */
  cambiarVisibilidadMetricaPortal(id: number, activo: boolean, version: string): Promise<ResultadoEscritura<EstadoMetricasPortal>>;
  /** Nuevo orden (ids de la primera a la última; las no mencionadas van al final). */
  reordenarMetricasPortal(ids: readonly number[], version: string): Promise<ResultadoEscritura<EstadoMetricasPortal>>;
  eliminarMetricaPortal(id: number, version: string): Promise<ResultadoEscritura<EstadoMetricasPortal>>;
}
