// Tipos del dominio público del PIA.
//
// Son la forma JSON que leen las páginas: la que producen los paquetes `published_data/{clave}`
// (ver js/firebase/model.js, funciones docsTo*) y la forma JSON de un vehículo (vehicleDocToJson).
// La rama autoalojada devuelve exactamente estas mismas formas desde su API REST.

import type { CanalInstitucion, CanalesSettings } from './canales';
import type { InstitucionDirectorio } from './directorio';
import type { RiesgoBundle } from './riesgo';
import type { Tablero } from './tableros';
import { CLAVES_I18N, type ClaveI18n, type PaqueteI18n } from './textos-i18n';

/** Claves de los paquetes públicos (deben coincidir con BUNDLE_KEYS de js/firebase/model.js y firestore.rules). */
export const BUNDLE_KEYS = [
  'canales', 'directorio', 'tableros', 'riesgo', 'portal', 'vehiculos_instituciones',
  'ui_config', 'canales_settings', 'pages_visibility',
  'texts_portal', 'texts_directorio', 'texts_tableros', 'texts_canales', 'texts_riesgo',
  'multilingual'
] as const;

export type BundleKey = (typeof BUNDLE_KEYS)[number];

export function isBundleKey(key: unknown): key is BundleKey {
  return typeof key === 'string' && (BUNDLE_KEYS as readonly string[]).includes(key);
}

/** Páginas cuya visibilidad controla el panel (`pages_visibility`). */
export const PAGE_KEYS = ['directorio', 'vehiculos', 'tableros', 'riesgo', 'canales'] as const;
export type PageKey = (typeof PAGE_KEYS)[number];

/**
 * Visibilidad por defecto mientras no se conoce el paquete. `vehiculos` está oculta por defecto
 * y FALLA CERRADA: sin datos de visibilidad, la página regresa a la portada.
 */
export const DEFAULT_VISIBLE_PAGES: Readonly<Record<PageKey, boolean>> = Object.freeze({
  directorio: true,
  vehiculos: false,
  tableros: true,
  riesgo: true,
  canales: true
});

export const SECTORES = ['Ministerios', 'Secretarías', 'Gobernaciones Departamentales', 'Otras dependencias'] as const;

// ---------------------------------------------------------------------------
// Transparencia vehicular
// ---------------------------------------------------------------------------

/** Vehículo tal como lo ve el público (sin chasis ni motor, que nunca se publican). */
export interface Vehiculo {
  id: string;
  /** Placa canónica con la que está registrado (TIPO-123ABC o TIPO-123456). */
  plate: string;
  plateType: string;
  /** Institución (nombre). */
  department: string;
  tipoInst: string;
  sector: string;
  brand: string;
  model: string;
  color: string;
  /** Año del modelo; 0 = no indicado. */
  year: number;
  authorizedUse: string;
  vehicleType: string;
  unidadEjecutora: string;
  /** Fecha ISO de última actualización ('' si no hay). */
  lastUpdate: string;
}

export type EstadoCriterio = '' | 'cumple' | 'proceso' | 'nocumple';

export interface CriterioInstitucion {
  label: string;
  cumple: boolean;
  /** Estado declarado ('cumple', 'proceso', 'parcial', 'nocumple' o vacío). */
  estado?: string;
  docUrl: string | null;
  docNombre: string;
}

export interface DocumentoPublico {
  tipo: string;
  titulo: string;
  url: string;
}

export interface InstitucionVehicular {
  id: string;
  nombre: string;
  siglas: string;
  sector: string;
  criterios: Record<string, CriterioInstitucion>;
  documentosPublicos: DocumentoPublico[];
  /** Total de vehículos registrados (lo calcula quien publica el paquete). */
  totalVehiculos?: number;
}

export interface VehiculosInstitucionesBundle {
  catalogInstituciones: InstitucionVehicular[];
}

// ---------------------------------------------------------------------------
// Configuración visual, visibilidad, textos, guía multilingüe
// ---------------------------------------------------------------------------

export interface UiKpi {
  id: number;
  clave: string;
  modoValor: 'auto' | 'manual';
  autoKey: string;
  valor: string;
  sufijo: string;
  titulo: string;
  descripcion: string;
  icono: string;
  activo: boolean;
  orden: number;
  requiresConfigFlag?: string;
}

export interface UiBackground {
  id: number;
  url: string;
  titulo: string;
  activo: boolean;
  orden: number;
}

export interface UiConfigBundle {
  backgrounds: Record<string, UiBackground[]>;
  sectionImages: Record<string, string | Record<string, string>>;
  kpis: Record<string, UiKpi[]>;
}

export interface PagesVisibilityBundle {
  pages: Partial<Record<PageKey, boolean>>;
  updatedAt: string;
  updatedBy: string;
}

/** `texts_<módulo>`: clave del texto -> texto que reemplaza al valor por defecto (en español). */
export type TextsBundle = Record<string, string>;

/**
 * `multilingual`: { portal, canales, i18n }; cada sección es idioma -> contenido.
 * `i18n[idioma]` es un diccionario término en español -> traducción (claves de idioma heredadas:
 * es, en, kiche, qeqchi, kaqchikel, mam, tzutujil, poqomchi).
 */
export interface MultilingualBundle {
  portal: Record<string, unknown>;
  canales: Record<string, unknown>;
  i18n: Record<string, Record<string, string>>;
}

/**
 * Tipo del payload de cada paquete, ya validado por coerceBundle. `portal` queda `unknown`: la portada
 * lo interpreta con metricasDelPortal / textos (cada sección con su propia validación).
 */
export interface BundleMap {
  canales: CanalInstitucion[];
  directorio: InstitucionDirectorio[];
  tableros: Tablero[];
  riesgo: RiesgoBundle;
  portal: unknown;
  vehiculos_instituciones: VehiculosInstitucionesBundle;
  ui_config: UiConfigBundle;
  canales_settings: CanalesSettings;
  pages_visibility: PagesVisibilityBundle;
  texts_portal: TextsBundle;
  texts_directorio: TextsBundle;
  texts_tableros: TextsBundle;
  texts_canales: TextsBundle;
  texts_riesgo: TextsBundle;
  multilingual: MultilingualBundle;
}

/**
 * Claves que el sitio público puede leer: los paquetes de BUNDLE_KEYS (iguales a js/firebase/model.js)
 * más los de textos e idiomas (`i18n_*`, textos-i18n.ts), que el sitio heredado no conoce.
 */
export type ClavePublica = BundleKey | ClaveI18n;

export function esClavePublica(key: unknown): key is ClavePublica {
  return isBundleKey(key) || (typeof key === 'string' && (CLAVES_I18N as readonly string[]).includes(key));
}

/** Payload validado de cada clave pública. */
export type MapaPublico = BundleMap & { [K in ClaveI18n]: PaqueteI18n };
