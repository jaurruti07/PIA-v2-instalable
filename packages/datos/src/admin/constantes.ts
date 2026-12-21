// Constantes del panel de administración: colecciones, módulos asignables, paquetes públicos y
// catálogo de páginas. Deben coincidir con firestore.rules (test/admin/paridad.test.ts las compara
// además con los valores congelados del modelo heredado).

import { TIPOS_PLACA_CONOCIDOS, type TIPOS_PLACA_CATALOGADOS } from '../placa';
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

/**
 * Colecciones nuevas de este panel (fuera de COLECCIONES, que replica las del modelo heredado):
 * - el sello por usuario que une cada cambio a su entrada de bitácora en la misma escritura (las
 *   reglas lo exigen; ver firestore.rules, «Bitácora obligatoria»);
 * - las marcas de paquetes públicos que quedaron sin regenerar después de guardar (las ve todo el panel).
 */
export const COLECCION_SELLOS_BITACORA = 'pia_audit_sellos';
export const COLECCION_PUBLICACION_PENDIENTE = 'pia_publicacion_pendiente';
/**
 * Contadores del servidor (solo Admin SDK; las reglas niegan todo acceso de cliente):
 * `usuarios` = siguiente N.º de operador; `altas_<uid>` = altas de ese administrador en la última hora
 * (`marcas`) y las que tiene en curso (`reservas`); `turno_alta_<k>` = turnos de alta de todo el panel.
 */
export const COLECCION_CONTADORES = 'pia_contadores';

/**
 * Altas en curso, una por correo (id = huella SHA-256 del correo): se escribe ANTES de crear la cuenta
 * de acceso y se borra en la misma transacción que crea el rol. Una cuenta sin rol con su marca es un
 * alta que no terminó (solo Admin SDK; las reglas niegan todo acceso de cliente).
 */
export const COLECCION_ALTAS_EN_CURSO = 'pia_altas_en_curso';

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
  // Auditoría de visitas (Realtime Database). Solo con la casilla: «todos los módulos» no la incluye.
  { clave: 'visits', etiqueta: 'Visitas (auditoría del sitio público)' },
  { clave: 'multilingual-guide', etiqueta: 'Guía Multilingüe' },
  { clave: 'guide', etiqueta: 'Guía Técnica del Sistema' }
]);

/** Nombre de un módulo asignable («Transparencia Vehicular»); la clave si no es conocida. */
export function nombreModuloAsignable(clave: string): string {
  return MODULOS_ASIGNABLES.find((m) => m.clave === clave)?.etiqueta ?? clave;
}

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

/**
 * Pantalla del panel (`module` de la bitácora) bajo la que se anota la publicación de un paquete
 * público. Igual que pantallaDePaquete() de firestore.rules: los paquetes de idioma (i18n_*) y de
 * textos (texts_*) son de «Textos e idiomas».
 */
export function pantallaDePaquete(clave: string): string {
  if (clave.startsWith('i18n_') || clave.startsWith('texts_')) return 'textos';
  const fijas: Readonly<Record<string, string>> = {
    canales: 'canales', canales_settings: 'canales', directorio: 'directorio', tableros: 'tableros', riesgo: 'riesgo',
    portal: 'metricas', vehiculos_instituciones: 'vehiculos-instituciones', ui_config: 'apariencia',
    pages_visibility: 'paginas', multilingual: 'guia-multilingue'
  };
  return fijas[clave] ?? 'tablero';
}

/** Nombre legible de cada paquete (aviso de publicación pendiente). */
export const NOMBRES_PAQUETE: Readonly<Record<BundleKey, string>> = Object.freeze({
  canales: 'Canales', directorio: 'Directorio', tableros: 'Tableros', riesgo: 'Riesgo en la Mira',
  portal: 'Métricas de portada', vehiculos_instituciones: 'Transparencia Vehicular', ui_config: 'KPIs e imágenes',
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

/** Nombre de cada tipo de placa catalogado (TIPOS_PLACA_CATALOGADOS de ../placa.ts). */
const ETIQUETAS_TIPO_PLACA: Readonly<Record<(typeof TIPOS_PLACA_CATALOGADOS)[number], string>> = Object.freeze({
  O: 'Oficial (O)',
  P: 'Particular (P)',
  C: 'Comercial (C)',
  A: 'Alquiler (A)',
  U: 'Urbano (U)',
  TC: 'Transporte de carga (TC)',
  M: 'Motocicleta (M)',
  MO: 'Motocicleta oficial (MO)',
  CD: 'Cuerpo diplomático (CD)',
  CC: 'Cuerpo consular (CC)',
  MI: 'Misión internacional (MI)',
  DIS: 'Discapacidad (DIS)'
});

/**
 * Tipos de placa del formulario y de la búsqueda del panel por número sin tipo. La lista de códigos
 * sale de ../placa.ts (TIPOS_PLACA_CONOCIDOS): los prefijos de SAT con su nombre y, al final, los que
 * existen en la flota cargada sin nombre confirmado, rotulados «tipo no catalogado» (no se inventa un
 * significado). El panel heredado tenía O, P, TC, A, M, C, G, E, S, D con algunas etiquetas que no
 * corresponden a SAT (C = «Cuerpo Diplomático», G/E/S/D inventados). Un valor guardado que no esté en
 * la lista se conserva en el formulario.
 */
export const TIPOS_PLACA: readonly { codigo: string; etiqueta: string }[] = Object.freeze(
  TIPOS_PLACA_CONOCIDOS.map((codigo) => Object.freeze({
    codigo,
    etiqueta: (ETIQUETAS_TIPO_PLACA as Readonly<Record<string, string>>)[codigo] ?? `${codigo} (tipo no catalogado)`
  }))
);

/** Tipos de institución del formulario de vehículos (panel heredado). */
export const TIPOS_INSTITUCION = Object.freeze(['Ministerio', 'Secretaría', 'Gobernación', 'Otras dependencias'] as const);
