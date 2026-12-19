// Coerción defensiva de lo que llega por la red. Los paquetes los escribe el panel con las reglas
// de firestore.rules, pero la página no confía en su forma: cada campo que se muestra se convierte
// al tipo esperado y lo desconocido se descarta.

import { normalizePlate } from './placa';
import type {
  BundleMap, CriterioInstitucion, DocumentoPublico, InstitucionVehicular,
  PagesVisibilityBundle, UiBackground, UiConfigBundle, UiKpi, Vehiculo, VehiculosInstitucionesBundle
} from './tipos';
import { PAGE_KEYS } from './tipos';
import type { ClavePublica, MapaPublico } from './tipos';
import { coercePaqueteI18n, esClaveI18n } from './textos-i18n';
// Coerciones de los paquetes de cada página (esos módulos importan isPlainObject de aquí: la
// referencia circular es segura porque solo se usan funciones, nunca al cargar el módulo).
import { coerceCanales, coerceCanalesSettings } from './canales';
import { coerceDirectorio } from './directorio';
import { coerceRiesgo } from './riesgo';
import { coerceTableros } from './tableros';

type Obj = Record<string, unknown>;

export function isPlainObject(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function str(v: unknown, max = 4000): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v.slice(0, max);
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return '';
}

function int(v: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof v === 'number' ? Math.trunc(v) : Number.parseInt(str(v), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

/** Claves que nunca se copian desde datos externos (contaminación de prototipos). */
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function coerceVehiculo(raw: unknown): Vehiculo | null {
  if (!isPlainObject(raw)) return null;
  const plate = normalizePlate(raw.plate);
  if (!plate) return null;
  return {
    id: plate,
    plate,
    plateType: str(raw.plateType, 40),
    department: str(raw.department, 300),
    tipoInst: str(raw.tipoInst, 160),
    sector: str(raw.sector, 160),
    brand: str(raw.brand, 120),
    model: str(raw.model, 120),
    color: str(raw.color, 80),
    year: int(raw.year, 0, 2100, 0),
    authorizedUse: str(raw.authorizedUse, 300),
    vehicleType: str(raw.vehicleType, 120),
    unidadEjecutora: str(raw.unidadEjecutora, 300),
    lastUpdate: str(raw.lastUpdate, 60)
  };
}

function coerceCriterio(raw: unknown): CriterioInstitucion | null {
  if (!isPlainObject(raw)) return null;
  const docUrl = str(raw.docUrl, 700);
  const out: CriterioInstitucion = {
    label: str(raw.label, 350),
    cumple: raw.cumple === true,
    docUrl: docUrl || null,
    docNombre: str(raw.docNombre, 350)
  };
  if (raw.estado !== undefined) out.estado = str(raw.estado, 40);
  // Forma antigua de marcar "en proceso" (la ficha heredada también la leía).
  else if (raw.proceso === true || raw.en_proceso === true) out.estado = 'proceso';
  return out;
}

function coerceDocumento(raw: unknown): DocumentoPublico | null {
  if (!isPlainObject(raw)) return null;
  return { tipo: str(raw.tipo, 180), titulo: str(raw.titulo, 350), url: str(raw.url, 700) };
}

export function coerceInstitucion(raw: unknown): InstitucionVehicular | null {
  if (!isPlainObject(raw)) return null;
  const nombre = str(raw.nombre, 300);
  if (!nombre) return null;
  const criterios: Record<string, CriterioInstitucion> = {};
  if (isPlainObject(raw.criterios)) {
    for (const [k, v] of Object.entries(raw.criterios)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      const c = coerceCriterio(v);
      if (c) criterios[k.slice(0, 120)] = c;
    }
  }
  const inst: InstitucionVehicular = {
    id: str(raw.id, 191) || nombre,
    nombre,
    siglas: str(raw.siglas, 100),
    sector: str(raw.sector, 160),
    criterios,
    documentosPublicos: arr(raw.documentosPublicos).map(coerceDocumento).filter((d): d is DocumentoPublico => d !== null)
  };
  if (raw.totalVehiculos !== undefined) inst.totalVehiculos = int(raw.totalVehiculos, 0, 1_000_000_000, 0);
  return inst;
}

function coerceVehiculosInstituciones(raw: unknown): VehiculosInstitucionesBundle {
  const list = isPlainObject(raw) ? arr(raw.catalogInstituciones) : [];
  return {
    catalogInstituciones: list.map(coerceInstitucion).filter((i): i is InstitucionVehicular => i !== null)
  };
}

function coercePagesVisibility(raw: unknown): PagesVisibilityBundle {
  const r = isPlainObject(raw) ? raw : {};
  const pages: PagesVisibilityBundle['pages'] = {};
  if (isPlainObject(r.pages)) {
    for (const k of PAGE_KEYS) {
      const v = r.pages[k];
      if (typeof v === 'boolean') pages[k] = v;
    }
  }
  return { pages, updatedAt: str(r.updatedAt, 50), updatedBy: str(r.updatedBy, 150) };
}

function coerceKpi(raw: unknown): UiKpi | null {
  if (!isPlainObject(raw)) return null;
  const k: UiKpi = {
    id: int(raw.id, 0, 100000, 0),
    clave: str(raw.clave, 80),
    modoValor: raw.modoValor === 'auto' ? 'auto' : 'manual',
    autoKey: str(raw.autoKey, 80),
    valor: str(raw.valor, 60),
    sufijo: str(raw.sufijo, 20),
    titulo: str(raw.titulo, 160),
    descripcion: str(raw.descripcion, 300),
    icono: str(raw.icono, 100),
    activo: raw.activo !== false,
    orden: int(raw.orden, 0, 500, 0)
  };
  if (raw.requiresConfigFlag) k.requiresConfigFlag = str(raw.requiresConfigFlag, 60);
  return k;
}

function coerceBackground(raw: unknown): UiBackground | null {
  if (!isPlainObject(raw)) return null;
  return {
    id: int(raw.id, 0, 100000, 0),
    url: str(raw.url, 600),
    titulo: str(raw.titulo, 150),
    activo: raw.activo !== false,
    orden: int(raw.orden, 0, 500, 0)
  };
}

function mapByModule<T>(raw: unknown, fn: (x: unknown) => T | null): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  if (!isPlainObject(raw)) return out;
  for (const [mod, list] of Object.entries(raw)) {
    if (FORBIDDEN_KEYS.has(mod)) continue;
    out[mod.slice(0, 40)] = arr(list).map(fn).filter((x): x is T => x !== null);
  }
  return out;
}

function coerceUiConfig(raw: unknown): UiConfigBundle {
  const r = isPlainObject(raw) ? raw : {};
  const sectionImages: UiConfigBundle['sectionImages'] = {};
  if (isPlainObject(r.sectionImages)) {
    for (const [mod, v] of Object.entries(r.sectionImages)) {
      if (FORBIDDEN_KEYS.has(mod)) continue;
      if (typeof v === 'string') sectionImages[mod] = v.slice(0, 600);
      else if (isPlainObject(v)) {
        const sub: Record<string, string> = {};
        for (const [sk, sv] of Object.entries(v)) if (!FORBIDDEN_KEYS.has(sk) && typeof sv === 'string') sub[sk] = sv.slice(0, 600);
        sectionImages[mod] = sub;
      }
    }
  }
  return {
    backgrounds: mapByModule(r.backgrounds, coerceBackground),
    kpis: mapByModule(r.kpis, coerceKpi),
    sectionImages
  };
}

function coerceStringMap(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isPlainObject(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (FORBIDDEN_KEYS.has(k) || typeof v !== 'string') continue;
    out[k.slice(0, 150)] = v.slice(0, 4000);
  }
  return out;
}

function coerceMultilingual(raw: unknown): BundleMap['multilingual'] {
  const r = isPlainObject(raw) ? raw : {};
  const i18n: Record<string, Record<string, string>> = {};
  if (isPlainObject(r.i18n)) {
    for (const [lang, dict] of Object.entries(r.i18n)) {
      if (FORBIDDEN_KEYS.has(lang)) continue;
      i18n[lang.slice(0, 32)] = coerceStringMap(dict);
    }
  }
  return {
    portal: isPlainObject(r.portal) ? r.portal : {},
    canales: isPlainObject(r.canales) ? r.canales : {},
    i18n
  };
}

/**
 * Normaliza el payload de un paquete a su tipo. Es el único camino de los datos a la interfaz:
 * createPortalData lo aplica a lo leído de la red y a lo guardado en sessionStorage. `portal` se
 * devuelve tal cual (tipo `unknown`) y se valida por secciones en portal.ts.
 */
export function coerceBundle<K extends ClavePublica>(key: K, raw: unknown): MapaPublico[K] | null {
  if (raw === null || raw === undefined) return null;
  if (esClaveI18n(key)) return coercePaqueteI18n(raw) as MapaPublico[K];
  let out: unknown;
  switch (key) {
    case 'vehiculos_instituciones': out = coerceVehiculosInstituciones(raw); break;
    case 'pages_visibility': out = coercePagesVisibility(raw); break;
    case 'ui_config': out = coerceUiConfig(raw); break;
    case 'multilingual': out = coerceMultilingual(raw); break;
    case 'directorio': out = coerceDirectorio(raw); break;
    case 'canales': out = coerceCanales(raw); break;
    case 'canales_settings': out = coerceCanalesSettings(raw); break;
    case 'tableros': out = coerceTableros(raw); break;
    case 'riesgo': out = coerceRiesgo(raw); break;
    default:
      out = key.startsWith('texts_') ? coerceStringMap(raw) : raw;
  }
  return out as MapaPublico[K];
}
