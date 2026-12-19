// Constantes del panel de administración: colecciones, módulos asignables, paquetes públicos y
// catálogo de páginas. Deben coincidir con firestore.rules (test/admin/paridad.test.ts las compara
// además con los valores congelados del modelo heredado).

import type { BundleKey, PageKey } from '../tipos';

/** Colecciones relacionales que usa el panel (los mismos de COLLECTIONS en el modelo heredado). */
export const COLECCIONES = Object.freeze({
  canales: 'pia_canales_integridad',
  directorio: 'pia_directorio_acceso',
  directorioEnlaces: 'pia_directorio_enlaces',
  tableros: 'pia_tableros_gobierno',
  riesgoCiclos: 'pia_riesgo_ciclos',
  riesgoInstituciones: 'pia_riesgo_instituciones',
  riesgoFrecuentes: 'pia_riesgo_frecuentes',
  vehiculosInstituciones: 'pia_vehiculos_instituciones',
  vehiculosCriterios: 'pia_vehiculos_institucion_criterios',
  vehiculosDocumentos: 'pia_vehiculos_institucion_documentos',
  vehiculos: 'pia_vehiculos',
  portalMetricas: 'pia_portal_metricas',
  pagesVisibility: 'pia_pages_visibility',
  canalesConfig: 'pia_canales_config',
  uiKpis: 'pia_modules_ui_kpis',
  uiBackgrounds: 'pia_modules_ui_backgrounds',
  uiSectionImages: 'pia_modules_ui_section_images',
  siteTexts: 'pia_site_texts',
  multilingualGuide: 'pia_multilingual_guide',
  usersRoles: 'pia_users_roles',
  auditLogs: 'pia_audit_logs',
  // Sin pantalla en el panel: el asistente Lupita está apagado (sus datos se conservan en la semilla)
  // y las otras dos solo las revisa la guardia del emulador.
  chatbotKnowledge: 'pia_chatbot_knowledge',
  chatbotSettings: 'pia_chatbot_settings',
  uiMediaAssets: 'pia_ui_media_assets',
  storageMigrations: 'pia_storage_migrations'
} as const);

export type NombreColeccion = (typeof COLECCIONES)[keyof typeof COLECCIONES];

/** Colección de los paquetes públicos (lectura anónima con `get`). */
export const COLECCION_PAQUETES = 'published_data';

/** Versión de esquema de los paquetes (firestore.rules exige 2). */
export const VERSION_ESQUEMA = 2;

/** Tamaño máximo del payload de un paquete (firestore.rules). */
export const MAX_CARACTERES_PAQUETE = 900000;

/** Las reglas exigen `limit <= 500` en todo listado. */
export const TAMANO_PAGINA_MAXIMO = 500;

/** Claves de módulo que se pueden asignar a un operador (MODULE_KEYS del modelo heredado). */
export const MODULOS = Object.freeze([
  'canales', 'directorio', 'tableros', 'riesgo', 'vehiculos', 'page-visibility', 'portal',
  'visits', 'chatbot', 'users', 'audit', 'database', 'multilingual-guide', 'guide'
] as const);
export type ClaveModulo = (typeof MODULOS)[number];

export function esClaveModulo(v: unknown): v is ClaveModulo {
  return typeof v === 'string' && (MODULOS as readonly string[]).includes(v);
}

/** Módulos que el formulario de usuarios ofrece (mismo orden y nombres que el panel heredado). */
export const MODULOS_ASIGNABLES: readonly { clave: ClaveModulo; etiqueta: string }[] = Object.freeze([
  { clave: 'canales', etiqueta: 'Canales por la Integridad' },
  { clave: 'directorio', etiqueta: 'Directorio Acceso al Ejecutivo' },
  { clave: 'tableros', etiqueta: 'Tu Gobierno en Números' },
  { clave: 'riesgo', etiqueta: 'Riesgo en la Mira' },
  { clave: 'vehiculos', etiqueta: 'Transparencia Vehicular' },
  { clave: 'page-visibility', etiqueta: 'Páginas del Portal (Visibilidad)' },
  { clave: 'portal', etiqueta: 'Métricas y Textos del Portal Principal' },
  { clave: 'audit', etiqueta: 'Bitácora de Auditoría' },
  { clave: 'multilingual-guide', etiqueta: 'Guía Multilingüe' },
  { clave: 'guide', etiqueta: 'Guía Técnica del Sistema' }
]);

/** Módulos que pueden regenerar cada paquete público (BUNDLE_MODULES del modelo heredado y firestore.rules). */
export const MODULOS_DE_PAQUETE: Readonly<Record<BundleKey, readonly ClaveModulo[]>> = Object.freeze({
  canales: ['canales'],
  directorio: ['directorio'],
  tableros: ['tableros'],
  riesgo: ['riesgo'],
  portal: ['portal'],
  vehiculos_instituciones: ['vehiculos'],
  ui_config: ['portal', 'canales', 'directorio', 'tableros', 'riesgo', 'vehiculos'],
  canales_settings: ['canales'],
  pages_visibility: ['portal', 'page-visibility'],
  texts_portal: ['portal'],
  texts_directorio: ['directorio'],
  texts_tableros: ['tableros'],
  texts_canales: ['canales'],
  texts_riesgo: ['riesgo'],
  multilingual: ['guide', 'multilingual-guide', 'portal', 'canales']
});

/** Nombre legible de cada paquete (aviso de publicación pendiente). */
export const NOMBRES_PAQUETE: Readonly<Record<BundleKey, string>> = Object.freeze({
  canales: 'Canales', directorio: 'Directorio', tableros: 'Tableros', riesgo: 'Riesgo en la Mira',
  portal: 'Métricas del portal', vehiculos_instituciones: 'Transparencia Vehicular', ui_config: 'KPIs e imágenes',
  canales_settings: 'Configuración de Canales', pages_visibility: 'Visibilidad de páginas',
  texts_portal: 'Textos del portal', texts_directorio: 'Textos del Directorio', texts_tableros: 'Textos de Tableros',
  texts_canales: 'Textos de Canales', texts_riesgo: 'Textos de Riesgo', multilingual: 'Guía multilingüe'
});

export interface PaginaPortal {
  clave: PageKey;
  titulo: string;
  ruta: string;
  seccion: string;
  descripcion: string;
  /** Módulo del panel que administra los datos de la página. */
  modulo: ClaveModulo;
  visiblePorDefecto: boolean;
}

/** Catálogo de páginas configurables (PORTAL_PAGES_CATALOG del panel heredado). */
export const PAGINAS_PORTAL: readonly PaginaPortal[] = Object.freeze([
  { clave: 'directorio', titulo: 'Directorio Acceso al Ejecutivo', ruta: '/directorio/', seccion: 'Accede', descripcion: 'Directorio oficial de Unidades de Acceso a la Información Pública del Organismo Ejecutivo.', modulo: 'directorio', visiblePorDefecto: true },
  { clave: 'vehiculos', titulo: 'Transparencia Vehicular', ruta: '/vehiculos/', seccion: 'Accede', descripcion: 'Consulta ciudadana del parque vehicular oficial y criterios institucionales de cumplimiento.', modulo: 'vehiculos', visiblePorDefecto: false },
  { clave: 'tableros', titulo: 'Tu Gobierno en Números', ruta: '/gobierno_en_numeros/', seccion: 'Explora', descripcion: 'Tableros de rendición de cuentas, gestión y ejecución pública por institución y dependencia.', modulo: 'tableros', visiblePorDefecto: true },
  { clave: 'riesgo', titulo: 'Riesgo en la Mira', ruta: '/riesgo/', seccion: 'Explora', descripcion: 'Monitoreo y semaforización del cumplimiento en Gestión de Riesgos de Corrupción (GRC).', modulo: 'riesgo', visiblePorDefecto: true },
  { clave: 'canales', titulo: 'Canales por la Integridad', ruta: '/canales-por-la-integridad/', seccion: 'Reporta', descripcion: 'Directorio interactivo de canales oficiales de denuncia administrativa del Organismo Ejecutivo.', modulo: 'canales', visiblePorDefecto: true }
]);

/** Estados válidos de un criterio vehicular (CRITERIO_ESTADOS del modelo heredado). */
export const ESTADOS_CRITERIO = Object.freeze(['', 'cumple', 'proceso', 'nocumple'] as const);

/** Títulos de los 7 criterios del lineamiento (mismos textos que el sitio público). */
export const TITULOS_CRITERIOS: Readonly<Record<string, string>> = Object.freeze({
  procedimiento_asignacion: 'Procedimiento para la asignación y uso de vehículos',
  registro_interno: 'Registro interno de vehículos',
  publicacion_registro: 'Publicación del registro institucional',
  canal_auditoria: 'Canal de auditoría social',
  identificacion_logotipo: 'Identificación mediante logotipo oficial',
  disposicion_excepcional: 'Disposición para el uso excepción al autorizado',
  justificacion_seguridad: 'Disposición para justificar excepciones por motivos de seguridad'
});

/**
 * Tipos de placa ofrecidos en el formulario. El panel heredado tenía O, P, TC, A, M, C, G, E, S, D
 * con algunas etiquetas que no corresponden a SAT (C = «Cuerpo Diplomático», G/E/S/D inventados);
 * aquí van los prefijos de SAT. Un valor guardado que no esté en la lista se conserva en el formulario.
 */
export const TIPOS_PLACA: readonly { codigo: string; etiqueta: string }[] = Object.freeze([
  { codigo: 'O', etiqueta: 'Oficial (O)' },
  { codigo: 'P', etiqueta: 'Particular (P)' },
  { codigo: 'C', etiqueta: 'Comercial (C)' },
  { codigo: 'A', etiqueta: 'Alquiler (A)' },
  { codigo: 'U', etiqueta: 'Urbano (U)' },
  { codigo: 'TC', etiqueta: 'Transporte de carga (TC)' },
  { codigo: 'M', etiqueta: 'Motocicleta (M)' },
  { codigo: 'MO', etiqueta: 'Motocicleta oficial (MO)' },
  { codigo: 'CD', etiqueta: 'Cuerpo diplomático (CD)' },
  { codigo: 'CC', etiqueta: 'Cuerpo consular (CC)' },
  { codigo: 'MI', etiqueta: 'Misión internacional (MI)' },
  { codigo: 'DIS', etiqueta: 'Discapacidad (DIS)' }
]);

/** Tipos de institución del formulario de vehículos (panel heredado). */
export const TIPOS_INSTITUCION = Object.freeze(['Ministerio', 'Secretaría', 'Gobernación', 'Otras dependencias'] as const);
