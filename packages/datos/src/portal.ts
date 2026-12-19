// Paquete `portal`: métricas de la cinta "El ecosistema en cifras" de la portada.
//
// Forma publicada (js/firebase/model.js, docsToPortal):
//   { oficinasProbidad, canalesDenuncia, denunciasPenales, plataformasActivas, metricas: [...] }
// Si `metricas` trae elementos, se usan las activas ordenadas por `orden`; si no, las cuatro
// métricas clásicas a partir de los campos sueltos (misma regla que la portada heredada,
// normalizeClientPortalMetrics de index.html).

import { isPlainObject } from './validacion';
import { sanitizeIconClass } from './seguridad';

export interface MetricaPortal {
  id: number;
  /** Clave estable (oficinasProbidad, canalesDenuncia…, o custom_N para las agregadas en el panel). */
  clave: string;
  valor: number;
  sufijo: string;
  /** Título en español escrito en el panel ('' = usar el texto por defecto del catálogo). */
  titulo: string;
  /** Descripción en español escrita en el panel ('' = usar el texto por defecto del catálogo). */
  descripcion: string;
  /** Clase Font Awesome ya saneada. */
  icono: string;
  activo: boolean;
  orden: number;
}

/** Claves de las cuatro métricas clásicas (tienen título y descripción en los catálogos). */
export const METRICAS_CLASICAS = ['oficinasProbidad', 'canalesDenuncia', 'denunciasPenales', 'plataformasActivas'] as const;
export type MetricaClasica = (typeof METRICAS_CLASICAS)[number];

export function esMetricaClasica(clave: string): clave is MetricaClasica {
  return (METRICAS_CLASICAS as readonly string[]).includes(clave);
}

const CLASICAS: ReadonlyArray<{ clave: MetricaClasica; valor: number; sufijo: string; icono: string }> = [
  { clave: 'oficinasProbidad', valor: 65, sufijo: '+', icono: 'fas fa-building' },
  { clave: 'canalesDenuncia', valor: 200, sufijo: '+', icono: 'fas fa-envelope-open-text' },
  { clave: 'denunciasPenales', valor: 450, sufijo: '+', icono: 'fas fa-gavel' },
  { clave: 'plataformasActivas', valor: 8, sufijo: '', icono: 'fas fa-layer-group' }
];

function texto(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function entero(v: unknown, min: number, max: number, porDefecto: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : Number.NaN;
  if (!Number.isFinite(n)) return porDefecto;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

/** Métricas por defecto (cuando el paquete no existe o no se pudo leer). */
export function metricasPorDefecto(): MetricaPortal[] {
  return CLASICAS.map((c, i) => ({ id: i + 1, clave: c.clave, valor: c.valor, sufijo: c.sufijo, titulo: '', descripcion: '', icono: c.icono, activo: true, orden: i + 1 }));
}

/**
 * Métricas visibles del paquete `portal` ya validadas, en orden. Nunca devuelve una lista vacía:
 * sin datos utilizables se usan las métricas por defecto.
 */
export function metricasDelPortal(raw: unknown): MetricaPortal[] {
  if (!isPlainObject(raw)) return metricasPorDefecto();
  const lista = Array.isArray(raw.metricas) ? raw.metricas.slice(0, 50) : [];
  if (lista.length > 0) {
    const activas = lista
      .map((m, i): MetricaPortal | null => {
        if (!isPlainObject(m)) return null;
        return {
          id: entero(m.id, 0, 100000, i + 1),
          clave: texto(m.clave, 80) || `custom_${i + 1}`,
          valor: entero(m.valor, 0, 1_000_000_000, 0),
          sufijo: texto(m.sufijo, 12),
          titulo: texto(m.titulo, 160),
          descripcion: texto(m.descripcion, 300),
          icono: sanitizeIconClass(m.icono),
          activo: m.activo !== false,
          orden: entero(m.orden, 0, 1000, i + 1)
        };
      })
      .filter((m): m is MetricaPortal => m !== null && m.activo)
      .sort((a, b) => a.orden - b.orden);
    if (activas.length > 0) return activas;
  }
  // Forma antigua: los cuatro campos sueltos y `descripciones` opcionales.
  const desc = isPlainObject(raw.descripciones) ? raw.descripciones : {};
  return CLASICAS.map((c, i) => ({
    id: i + 1,
    clave: c.clave,
    valor: entero(raw[c.clave], 0, 1_000_000_000, c.valor),
    sufijo: c.sufijo,
    titulo: '',
    descripcion: texto(desc[c.clave], 300),
    icono: c.icono,
    activo: true,
    orden: i + 1
  }));
}

/**
 * Distancia con vuelta de la tarjeta `i` a la activa en un carrusel circular de `n` tarjetas, en el
 * rango (-n/2, n/2] (carrusel en profundidad de la portada).
 */
export function distanciaCircular(i: number, activa: number, n: number): number {
  if (n < 2) return 0;
  let d = (((i - activa) % n) + n) % n;
  if (d > n / 2) d -= n;
  return d;
}
