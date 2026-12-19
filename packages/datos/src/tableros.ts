// Tu Gobierno en Números: tipo del paquete público `tableros`, validación defensiva y las reglas
// de la página (normalización del tipo de institución, filtros en cascada, búsqueda y contadores).
// Mismas reglas que gobierno_en_numeros/index.html (normalizeTableroTipo, filtrar, contar*).

import { safeHref } from './seguridad';

/** Un tablero de rendición de cuentas (forma de tableroDocToJson en js/firebase/model.js). */
export interface Tablero {
  id: number;
  nombre_institucion: string;
  siglas: string;
  /** Tipo de institución ya normalizado a uno de TIPOS_TABLERO. */
  tipo_dependencia: TipoTablero;
  /** Unidad ejecutora ('' si el tablero es de la institución). */
  dependencia: string;
  /** Enlace tal como viene del paquete (puede no ser seguro: usar `enlaceTablero`). */
  link_tablero: string;
  descripcion: string;
  fecha_actualizacion: string;
  estado: string;
}

export const TIPOS_TABLERO = ['Ministerios', 'Secretarías', 'Gobernaciones Departamentales', 'Otras dependencias'] as const;
export type TipoTablero = (typeof TIPOS_TABLERO)[number];

/** Minúsculas y sin tildes (cleanText del sitio heredado). */
export function textoComparable(t: unknown): string {
  const texto = typeof t === 'string' || typeof t === 'number' ? String(t) : '';
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Tipo de institución normalizado (normalizeTableroTipo del sitio heredado). */
export function normalizarTipoTablero(raw: unknown): TipoTablero {
  const v = textoComparable(typeof raw === 'string' ? raw.trim() : '');
  if (!v) return 'Otras dependencias';
  if (v === 'ministerio' || v === 'ministerios') return 'Ministerios';
  if (v === 'secretaria' || v === 'secretarias') return 'Secretarías';
  if (v.includes('gobernacion')) return 'Gobernaciones Departamentales';
  return 'Otras dependencias';
}

function esObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function texto(v: unknown, max: number): string {
  if (typeof v === 'string') return v.slice(0, max);
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return '';
}

/**
 * Paquete `tableros` -> lista validada y ordenada por nombre de institución. Lo que no es un objeto
 * o no tiene nombre se descarta; los campos se recortan y el tipo se normaliza.
 */
export function coerceTableros(raw: unknown): Tablero[] {
  if (!Array.isArray(raw)) return [];
  const out: Tablero[] = [];
  for (const [i, r] of raw.slice(0, 5000).entries()) {
    if (!esObjeto(r)) continue;
    const nombre = texto(r.nombre_institucion, 300).trim();
    if (!nombre) continue;
    const id = typeof r.id === 'number' && Number.isFinite(r.id) ? Math.trunc(r.id) : Number.parseInt(texto(r.id, 12), 10);
    out.push({
      id: Number.isFinite(id) ? id : i + 1,
      nombre_institucion: nombre,
      siglas: texto(r.siglas, 100),
      tipo_dependencia: normalizarTipoTablero(r.tipo_dependencia),
      dependencia: texto(r.dependencia, 350),
      link_tablero: texto(r.link_tablero, 700),
      descripcion: texto(r.descripcion, 2000),
      fecha_actualizacion: texto(r.fecha_actualizacion, 50),
      estado: texto(r.estado, 80) || 'Disponible'
    });
  }
  return out.sort((a, b) => a.nombre_institucion.localeCompare(b.nombre_institucion, 'es'));
}

/** Enlace del tablero solo si es http(s) absoluto (el sitio heredado no aceptaba rutas relativas). */
export function enlaceTablero(t: Pick<Tablero, 'link_tablero'>): string {
  const seguro = safeHref(t.link_tablero);
  return /^https?:\/\//i.test(seguro) ? seguro : '';
}

export interface FiltrosTableros {
  tipo: '' | TipoTablero;
  institucion: string;
  dependencia: string;
  texto: string;
}

export const FILTROS_TABLEROS_VACIOS: Readonly<FiltrosTableros> = Object.freeze({ tipo: '', institucion: '', dependencia: '', texto: '' });

export function filtrarTableros(lista: readonly Tablero[], f: FiltrosTableros): Tablero[] {
  const q = textoComparable(f.texto);
  return lista.filter((t) => {
    if (f.tipo && t.tipo_dependencia !== f.tipo) return false;
    if (f.institucion && t.nombre_institucion !== f.institucion) return false;
    if (f.dependencia && t.dependencia !== f.dependencia) return false;
    if (q) {
      const pajar = textoComparable(`${t.nombre_institucion} ${t.dependencia} ${t.siglas} ${t.tipo_dependencia} ${t.descripcion}`);
      if (!pajar.includes(q)) return false;
    }
    return true;
  });
}

function unicos(valores: readonly string[]): string[] {
  return [...new Set(valores.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
}

/** Instituciones del filtro, acotadas por el tipo elegido. */
export function opcionesInstitucion(lista: readonly Tablero[], tipo: FiltrosTableros['tipo']): string[] {
  return unicos(lista.filter((t) => !tipo || t.tipo_dependencia === tipo).map((t) => t.nombre_institucion));
}

/** Unidades ejecutoras del filtro, acotadas por tipo e institución. */
export function opcionesUnidad(lista: readonly Tablero[], tipo: FiltrosTableros['tipo'], institucion: string): string[] {
  return unicos(lista
    .filter((t) => (!tipo || t.tipo_dependencia === tipo) && (!institucion || t.nombre_institucion === institucion))
    .map((t) => t.dependencia));
}

/**
 * Cambia un filtro y limpia los que dependen de él cuando su valor deja de estar disponible
 * (cascada tipo -> institución -> unidad ejecutora del sitio heredado).
 */
export function cambiarFiltroTableros<K extends keyof FiltrosTableros>(
  lista: readonly Tablero[], f: FiltrosTableros, clave: K, valor: FiltrosTableros[K]
): FiltrosTableros {
  const nuevo: FiltrosTableros = { ...f, [clave]: valor };
  if (clave === 'tipo' && nuevo.institucion && !opcionesInstitucion(lista, nuevo.tipo).includes(nuevo.institucion)) nuevo.institucion = '';
  if ((clave === 'tipo' || clave === 'institucion') && nuevo.dependencia
    && !opcionesUnidad(lista, nuevo.tipo, nuevo.institucion).includes(nuevo.dependencia)) nuevo.dependencia = '';
  return nuevo;
}

export interface ContadoresTableros {
  /** Instituciones distintas (por nombre, sin tildes ni mayúsculas). */
  instituciones: number;
  /** Registros con enlace al tablero. */
  tableros: number;
  ministerios: number;
  secretarias: number;
  /** Todo lo que no es ministerio ni secretaría (incluye gobernaciones). */
  otras: number;
  /** Registros en la lista. */
  total: number;
}

export function contarTableros(lista: readonly Tablero[]): ContadoresTableros {
  const nombres = new Set(lista.map((t) => textoComparable(t.nombre_institucion.replace(/\s+/g, ' ').trim())).filter(Boolean));
  const ministerios = lista.filter((t) => t.tipo_dependencia === 'Ministerios').length;
  const secretarias = lista.filter((t) => t.tipo_dependencia === 'Secretarías').length;
  return {
    instituciones: nombres.size,
    tableros: lista.filter((t) => t.link_tablero.trim() !== '').length,
    ministerios,
    secretarias,
    otras: Math.max(0, lista.length - ministerios - secretarias),
    total: lista.length
  };
}

/** Valores automáticos de los KPI de `ui_config.kpis.tableros` (autoKey -> valor). */
export function valoresKpiTableros(lista: readonly Tablero[]): Record<string, number> {
  const c = contarTableros(lista);
  return {
    totalInstituciones: c.instituciones,
    totalTableros: c.tableros,
    totalMinisterios: c.ministerios,
    totalSecretarias: c.secretarias,
    totalOtras: c.otras
  };
}
