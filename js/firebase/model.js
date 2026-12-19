// js/firebase/model.js
// Modelo de datos compartido del PIA (rama Firebase).
//
// Este módulo es el ÚNICO lugar que sabe cómo los registros JSON que leen las páginas
// se convierten en documentos de Firestore (colecciones relacionales `pia_*`) y de vuelta.
// También construye los "paquetes públicos" (`published_data/{clave}`) que leen las páginas.
//
// Reglas de diseño:
// - ESM puro y sin imports: funciona igual en el navegador y en Node 22 (semilla y pruebas).
// - Cada documento se devuelve como `{ collection, id, data }`. `data.docId === id`.
// - `updatedAt` NO se asigna aquí: quien escribe agrega la marca de tiempo del servidor
//   (`serverTimestamp()` en el navegador, `FieldValue.serverTimestamp()` en Node).
// - Las funciones `xxxToDocs` reciben el JSON tal como lo leen las páginas hoy;
//   las funciones `docsToXxx` reciben los `data` de los documentos y devuelven ese mismo JSON.
// - Origen: portado de db/firebaseRepository.js y del manejador
//   /api/admin/firebase/relational-payload de server.js (rama principal).

// ============================================================================
// CONSTANTES
// ============================================================================

export const SCHEMA_VERSION = 2;

// Tamaño máximo del payload de un paquete público (debe coincidir con firestore.rules).
export const MAX_BUNDLE_PAYLOAD_CHARS = 900000;

// Las 28 colecciones relacionales de nivel superior.
export const COLLECTIONS = Object.freeze({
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
  uiMediaAssets: 'pia_ui_media_assets',
  siteTexts: 'pia_site_texts',
  multilingualGuide: 'pia_multilingual_guide',
  chatbotKnowledge: 'pia_chatbot_knowledge',
  chatbotSettings: 'pia_chatbot_settings',
  chatbotConversations: 'pia_chatbot_conversations',
  usersRoles: 'pia_users_roles',
  auditLogs: 'pia_audit_logs',
  pageVisits: 'pia_page_visits',
  pageVisitEvents: 'pia_page_visit_events',
  storageMigrations: 'pia_storage_migrations'
});

// Colecciones hijas: sus reglas verifican con exists() que el padre ya exista.
// exists() ve el estado ANTERIOR al lote, por eso los padres se escriben en un lote previo.
export const CHILD_COLLECTIONS = Object.freeze([
  COLLECTIONS.directorioEnlaces,
  COLLECTIONS.riesgoInstituciones,
  COLLECTIONS.vehiculosCriterios,
  COLLECTIONS.vehiculosDocumentos,
  COLLECTIONS.vehiculos
]);

// Claves de módulo tal como las usa el panel de administración (admin/js/user-manager.js).
export const MODULE_KEYS = Object.freeze([
  'canales', 'directorio', 'tableros', 'riesgo', 'vehiculos', 'page-visibility', 'portal',
  'visits', 'chatbot', 'users', 'audit', 'database', 'multilingual-guide', 'guide'
]);

// Módulos con datos propios (KPIs, fondos y textos por módulo).
export const DATA_MODULE_KEYS = Object.freeze(['canales', 'directorio', 'tableros', 'riesgo', 'vehiculos']);

// Módulos con textos editables (pia_site_texts.module_key y paquetes texts_*).
export const TEXT_MODULE_KEYS = Object.freeze(['portal', 'directorio', 'tableros', 'canales', 'riesgo']);

export const PAGE_KEYS = Object.freeze(['directorio', 'vehiculos', 'tableros', 'riesgo', 'canales']);

export const SECTORES = Object.freeze(['Ministerios', 'Secretarías', 'Gobernaciones Departamentales', 'Otras dependencias']);

export const CRITERIO_ESTADOS = Object.freeze(['', 'cumple', 'proceso', 'nocumple']);

// Paquetes públicos: clave -> módulos que pueden regenerarlo (debe coincidir con firestore.rules).
export const BUNDLE_KEYS = Object.freeze([
  'canales', 'directorio', 'tableros', 'riesgo', 'portal', 'vehiculos_instituciones',
  'ui_config', 'canales_settings', 'pages_visibility',
  'texts_portal', 'texts_directorio', 'texts_tableros', 'texts_canales', 'texts_riesgo',
  'multilingual'
]);

export const BUNDLE_MODULES = Object.freeze({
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

// ============================================================================
// UTILIDADES DE NORMALIZACIÓN
// ============================================================================

function str(v, maxLen = 4000, fallback = '') {
  if (v === null || v === undefined) return fallback;
  return String(v).slice(0, maxLen);
}

function int(v, min = 0, max = 1000000000, fallback = 0) {
  const n = Number.parseInt(v, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function num(v, min = -180, max = 180, fallback = 0) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function bool(v) {
  if (typeof v === 'boolean') return v;
  const s = String(v ?? '').trim().toLowerCase();
  return v === 1 || s === '1' || s === 'true' || s === 'sí' || s === 'si';
}

function isPlainObject(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function byNumber(field) {
  return (a, b) => (Number(a?.[field]) || 0) - (Number(b?.[field]) || 0);
}

function mkDoc(collection, data) {
  return { collection, id: data.docId, data };
}

// Copia profunda apta para Firestore (sin undefined, sin claves peligrosas).
function cleanJson(value) {
  if (value === undefined) return null;
  return JSON.parse(JSON.stringify(value, (k, v) => (k === '__proto__' || k === 'constructor' || k === 'prototype') ? undefined : v));
}

/**
 * Genera un ID de documento seguro: prefijo + texto sin tildes ni símbolos, máx. 120 caracteres.
 * @param {string} prefix
 * @param {*} raw
 * @param {number} [idx=0] posición usada si `raw` queda vacío
 */
export function toSafeDocId(prefix, raw, idx = 0) {
  const cleaned = String(raw ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `${prefix}_${cleaned || String(idx + 1)}`.slice(0, 120);
}

/**
 * Placa canónica guatemalteca en mayúsculas: `TIPO-123ABC` (estándar) o `TIPO-1234` (formato antiguo).
 * Devuelve '' si no coincide con ninguno de los dos formatos.
 * Acepta la forma de SAT, que escribe el tipo con un cero detrás (`O0-648BCB`, `P0648BCB`,
 * `M0-358FBQ`): en el formato estándar ese cero se quita (`O-648BCB`). El formato antiguo
 * numérico no se toca (`M0-80296` sigue siendo `M-080296`: no hay forma segura de saber si el
 * cero es de SAT o del número).
 * Mantener igual a la copia síncrona de js/pia-data.js (lo verifica tests/unit/placa.test.mjs).
 */
export function normalizePlate(raw) {
  const clean = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) return '';
  const std = clean.match(/^([A-Z]{1,3})(\d{3})([A-Z]{3})$/);
  if (std) return `${std[1]}-${std[2]}${std[3]}`;
  const sat = clean.match(/^([A-Z]{1,3})0(\d{3})([A-Z]{3})$/);
  if (sat) return `${sat[1]}-${sat[2]}${sat[3]}`;
  const legacy = clean.match(/^([A-Z]{1,3})(\d{3,6})$/);
  if (legacy) return `${legacy[1]}-${legacy[2]}`;
  return '';
}

/**
 * Placas canónicas a consultar, en orden, para lo que escribió la persona ([] si no es una placa).
 * Las fuentes confunden moto (`M`, que SAT escribe `M0`) con moto oficial (`MO`): para esos dos
 * tipos se prueba también el otro con el mismo número. Máximo dos candidatas; la primera es
 * siempre la placa normalizada.
 */
export function plateCandidates(raw) {
  const plate = normalizePlate(raw);
  if (!plate) return [];
  const dash = plate.indexOf('-');
  const type = plate.slice(0, dash);
  const number = plate.slice(dash + 1);
  if (type === 'M') return [plate, `MO-${number}`];
  if (type === 'MO') return [plate, `M-${number}`];
  return [plate];
}

/** ID del documento de un vehículo: `veh_` + placa canónica ('' si la placa no es válida). */
export function vehicleDocId(plate) {
  const p = normalizePlate(plate);
  return p ? `veh_${p}` : '';
}

/** Sector homologado (los cuatro valores de SECTORES). */
export function normalizeSector(raw) {
  const v = str(raw).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!v) return 'Otras dependencias';
  if (v.includes('ministerio')) return 'Ministerios';
  if (v.includes('secretar')) return 'Secretarías';
  if (v.includes('gobernacion')) return 'Gobernaciones Departamentales';
  return 'Otras dependencias';
}

/** Cantidad de canales de denuncia de una institución (misma regla que el servidor). */
export function computeCanalesCount(item) {
  let count = 0;
  if (item.telefono && String(item.telefono).trim()) count++;
  if (item.correo && String(item.correo).trim()) count++;
  if (item.formulario && String(item.formulario).trim()) count++;
  const dirStr = String(item.direccion || item.ubicacion || '');
  const tipocom = String(item.tipocom || '').toLowerCase();
  if (dirStr.trim().length > 0 || tipocom.includes('presencial') || tipocom.includes('oficina')) count++;
  if (item.otro && String(item.otro).trim()) count++;
  return count > 0 ? count : 1;
}

// ============================================================================
// CANALES POR LA INTEGRIDAD (pia_canales_integridad)
// ============================================================================

/** Un registro de canales -> documento. `id` numérico; si falta se usa la posición. */
export function canalToDoc(row, idx = 0) {
  const id = int(row?.id ?? idx + 1, 0, 1000000, idx + 1);
  const r = row || {};
  return mkDoc(COLLECTIONS.canales, {
    docId: toSafeDocId('canal', id, idx),
    id,
    institucion: str(r.institucion, 300) || 'Institución sin nombre',
    tipo: normalizeSector(r.tipo),
    canales: int(r.canales ?? computeCanalesCount(r), 0, 500, 1),
    correo: str(r.correo, 300),
    telefono: str(r.telefono, 200),
    formulario: str(r.formulario, 700),
    tipocom: str(r.tipocom, 250),
    otro: str(r.otro, 600),
    direccion: str(r.direccion, 600),
    ubicacion: str(r.ubicacion, 600),
    horario: str(r.horario, 300),
    protocolo_actuacion: bool(r['Protocolo de actuación'] ?? r.protocolo_actuacion)
  });
}

export function canalesToDocs(list) {
  return (Array.isArray(list) ? list : []).map((row, i) => canalToDoc(row, i));
}

export function canalDocToJson(d) {
  return {
    id: int(d.id, 0, 1000000, 0),
    institucion: str(d.institucion),
    tipo: normalizeSector(d.tipo),
    canales: int(d.canales, 0, 500, 1),
    correo: str(d.correo),
    telefono: str(d.telefono),
    formulario: str(d.formulario),
    tipocom: str(d.tipocom),
    otro: str(d.otro),
    direccion: str(d.direccion),
    ubicacion: str(d.ubicacion),
    horario: str(d.horario),
    'Protocolo de actuación': bool(d.protocolo_actuacion)
  };
}

export function docsToCanales(docs) {
  return [...(docs || [])].sort(byNumber('id')).map(canalDocToJson);
}

// ============================================================================
// DIRECTORIO DE ACCESO (pia_directorio_acceso + pia_directorio_enlaces)
// ============================================================================

/** Enlaces hijos de una institución del directorio. */
export function directorioEnlacesToDocs(parentDocId, numericId, enlacesSolicitud = [], enlacesOficio = []) {
  const out = [];
  const push = (items, tipo, tag) => {
    (Array.isArray(items) ? items : []).forEach((item, idx) => {
      const url = str(typeof item === 'string' ? item : (item?.url || ''), 800).trim();
      if (!url) return;
      out.push(mkDoc(COLLECTIONS.directorioEnlaces, {
        docId: toSafeDocId('enlace', `${numericId}_${tag}_${idx + 1}`, idx),
        fk_directorio_doc_id: parentDocId,
        directorio_id: int(numericId, 0, 1000000, 0),
        tipo_enlace: tipo,
        url,
        orden: int(idx + 1, 0, 500, idx + 1)
      }));
    });
  };
  push(enlacesSolicitud, 'solicitud', 'sol');
  push(enlacesOficio, 'oficio', 'of');
  return out;
}

/** Un registro del directorio -> [documento padre, ...enlaces]. */
export function directorioRecordToDocs(row, idx = 0) {
  const r = row || {};
  const id = int(r.id ?? idx + 1, 0, 1000000, idx + 1);
  const docId = toSafeDocId('dir', id, idx);
  const parent = mkDoc(COLLECTIONS.directorio, {
    docId,
    id,
    nombre_institucion: str(r.nombre_institucion, 300) || 'Institución',
    siglas: str(r.siglas, 100),
    sector: normalizeSector(r.sector),
    correo: str(r.correo, 300),
    telefono: str(r.telefono, 200),
    direccion: str(r.direccion, 600),
    horario_atencion: str(r.horario_atencion, 300),
    solicitud_en_linea: bool(r.solicitud_en_linea),
    informacion_publica_oficio: bool(r.informacion_publica_oficio),
    sitio_web: str(r.sitio_web, 600),
    latitud: num(r.latitud, -90, 90, 0),
    longitud: num(r.longitud, -180, 180, 0),
    ultima_actualizacion: str(r.ultima_actualizacion, 50)
  });
  return [parent, ...directorioEnlacesToDocs(docId, id, r.enlaces_solicitud, r.enlaces_oficio)];
}

export function directorioToDocs(list) {
  return (Array.isArray(list) ? list : []).flatMap((row, i) => directorioRecordToDocs(row, i));
}

export function directorioDocToJson(d, enlaces = []) {
  const sorted = [...enlaces].sort(byNumber('orden'));
  return {
    id: int(d.id, 0, 1000000, 0),
    nombre_institucion: str(d.nombre_institucion),
    siglas: str(d.siglas),
    sector: normalizeSector(d.sector),
    correo: str(d.correo),
    telefono: str(d.telefono),
    direccion: str(d.direccion),
    horario_atencion: str(d.horario_atencion),
    solicitud_en_linea: bool(d.solicitud_en_linea),
    informacion_publica_oficio: bool(d.informacion_publica_oficio),
    sitio_web: str(d.sitio_web),
    latitud: Number(d.latitud) || 0,
    longitud: Number(d.longitud) || 0,
    ultima_actualizacion: str(d.ultima_actualizacion),
    enlaces_solicitud: sorted.filter(e => e.tipo_enlace === 'solicitud' && e.url).map(e => str(e.url)),
    enlaces_oficio: sorted.filter(e => e.tipo_enlace === 'oficio' && e.url).map(e => str(e.url))
  };
}

export function docsToDirectorio(parents, enlaces = []) {
  const byFk = groupBy(enlaces, 'fk_directorio_doc_id');
  return [...(parents || [])].sort(byNumber('id')).map(p => directorioDocToJson(p, byFk.get(p.docId) || []));
}

// ============================================================================
// TU GOBIERNO EN NÚMEROS (pia_tableros_gobierno)
// ============================================================================

export function tableroToDoc(row, idx = 0) {
  const r = row || {};
  const id = int(r.id ?? idx + 1, 0, 1000000, idx + 1);
  return mkDoc(COLLECTIONS.tableros, {
    docId: toSafeDocId('tab', id, idx),
    id,
    nombre_institucion: str(r.nombre_institucion, 300) || 'Institución',
    siglas: str(r.siglas, 100),
    tipo_dependencia: normalizeSector(r.tipo_dependencia || r.sector),
    dependencia: str(r.dependencia, 350),
    link_tablero: str(r.link_tablero, 700),
    descripcion: str(r.descripcion, 2000),
    fecha_actualizacion: str(r.fecha_actualizacion, 50),
    estado: str(r.estado, 80) || 'Disponible'
  });
}

export function tablerosToDocs(list) {
  return (Array.isArray(list) ? list : []).map((row, i) => tableroToDoc(row, i));
}

export function tableroDocToJson(d) {
  return {
    id: int(d.id, 0, 1000000, 0),
    nombre_institucion: str(d.nombre_institucion),
    siglas: str(d.siglas),
    tipo_dependencia: normalizeSector(d.tipo_dependencia),
    dependencia: str(d.dependencia),
    link_tablero: str(d.link_tablero),
    descripcion: str(d.descripcion),
    fecha_actualizacion: str(d.fecha_actualizacion),
    estado: str(d.estado) || 'Disponible'
  };
}

export function docsToTableros(docs) {
  return [...(docs || [])].sort(byNumber('id')).map(tableroDocToJson);
}

// ============================================================================
// RIESGO EN LA MIRA (pia_riesgo_ciclos, pia_riesgo_instituciones, pia_riesgo_frecuentes)
// ============================================================================

export function riesgoCicloDocId(anio) {
  return toSafeDocId('ciclo', anio);
}

// ribbonStats conserva las claves que usa la página: { icono, valor, etiqueta }.
// `valor` puede ser número o texto ("21%") y se guarda tal cual.
function ribbonStatToDoc(s) {
  const valor = typeof s?.valor === 'number' && Number.isFinite(s.valor) ? s.valor : str(s?.valor, 60);
  return { icono: str(s?.icono, 80), valor, etiqueta: str(s?.etiqueta, 120) };
}

export function riesgoCicloToDoc(anio, y = {}) {
  const a = str(anio, 12) || '2025';
  return mkDoc(COLLECTIONS.riesgoCiclos, {
    docId: riesgoCicloDocId(a),
    anio: a,
    estado_recoleccion: str(y.estadoRecoleccion, 80) || 'activo',
    fecha_actualizacion: str(y.fechaActualizacion, 50),
    ribbon_stats: (Array.isArray(y.ribbonStats) ? y.ribbonStats : []).slice(0, 20).map(ribbonStatToDoc)
  });
}

export function riesgoInstitucionToDoc(anio, inst, idx = 0) {
  const a = str(anio, 12) || '2025';
  const r = inst || {};
  const id = int(r.id ?? idx + 1, 0, 1000000, idx + 1);
  const checks = isPlainObject(r.checks) ? r.checks : {};
  return mkDoc(COLLECTIONS.riesgoInstituciones, {
    docId: toSafeDocId('rinst', `${a}_${id}`, idx),
    fk_ciclo_doc_id: riesgoCicloDocId(a),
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

export function riesgoFrecuenteToDoc(rf, idx = 0) {
  const r = rf || {};
  return mkDoc(COLLECTIONS.riesgoFrecuentes, {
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

/** Objeto completo de riesgo/datos.json -> documentos (ciclos, instituciones, frecuentes). */
export function riesgoToDocs(obj) {
  const data = isPlainObject(obj) ? obj : {};
  const out = [];
  for (const [anio, y] of Object.entries(isPlainObject(data.years) ? data.years : {})) {
    out.push(riesgoCicloToDoc(anio, y || {}));
    (Array.isArray(y?.instituciones) ? y.instituciones : []).forEach((inst, j) => out.push(riesgoInstitucionToDoc(anio, inst, j)));
  }
  (Array.isArray(data.riesgosFrecuentes) ? data.riesgosFrecuentes : []).forEach((rf, i) => out.push(riesgoFrecuenteToDoc(rf, i)));
  return out;
}

export function riesgoInstitucionDocToJson(d) {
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

export function riesgoFrecuenteDocToJson(f) {
  return {
    icono: str(f.icono),
    texto: str(f.texto),
    descripcionBreve: str(f.descripcion_breve),
    detalleCompleto: str(f.detalle_completo),
    fuente: str(f.fuente),
    categoria: str(f.categoria)
  };
}

/** Documentos -> objeto { years, riesgosFrecuentes } como riesgo/datos.json. */
export function docsToRiesgo(ciclos = [], instituciones = [], frecuentes = []) {
  const years = {};
  const sortedCiclos = [...ciclos].sort((a, b) => String(a.anio).localeCompare(String(b.anio)));
  for (const c of sortedCiclos) {
    years[String(c.anio)] = {
      estadoRecoleccion: str(c.estado_recoleccion) || 'activo',
      fechaActualizacion: str(c.fecha_actualizacion),
      ribbonStats: Array.isArray(c.ribbon_stats)
        ? c.ribbon_stats.map(s => ({ icono: str(s?.icono), valor: s?.valor ?? '', etiqueta: str(s?.etiqueta) }))
        : [],
      instituciones: []
    };
  }
  const sortedInsts = [...instituciones].sort((a, b) => {
    const cmp = String(a.anio).localeCompare(String(b.anio));
    return cmp !== 0 ? cmp : (Number(a.id) || 0) - (Number(b.id) || 0);
  });
  for (const row of sortedInsts) {
    const anio = String(row.anio || '2025');
    if (!years[anio]) years[anio] = { estadoRecoleccion: 'activo', fechaActualizacion: '', ribbonStats: [], instituciones: [] };
    years[anio].instituciones.push(riesgoInstitucionDocToJson(row));
  }
  const riesgosFrecuentes = [...frecuentes].sort(byNumber('orden')).map(riesgoFrecuenteDocToJson);
  return { years, riesgosFrecuentes };
}

// ============================================================================
// TRANSPARENCIA VEHICULAR
// (pia_vehiculos_instituciones, pia_vehiculos_institucion_criterios,
//  pia_vehiculos_institucion_documentos, pia_vehiculos)
// ============================================================================

export function vehiculoInstitucionDocId(rawInstId) {
  return toSafeDocId('vinst', rawInstId);
}

/** Criterios y documentos públicos hijos de una institución. */
export function vehiculoInstitucionChildDocs(instDocId, rawInstId, criterios = {}, documentosPublicos = []) {
  const out = [];
  let idx = 0;
  for (const [clave, c] of Object.entries(isPlainObject(criterios) ? criterios : {})) {
    if (!isPlainObject(c)) continue;
    idx += 1;
    const cleanClave = str(clave, 120) || `criterio_${idx}`;
    const estado = CRITERIO_ESTADOS.includes(c.estado) ? c.estado : '';
    out.push(mkDoc(COLLECTIONS.vehiculosCriterios, {
      docId: toSafeDocId('vcrit', `${instDocId}_${cleanClave}`, idx - 1),
      fk_institucion_doc_id: instDocId,
      institucion_id: str(rawInstId, 191),
      clave_criterio: cleanClave,
      label: str(c.label, 350) || cleanClave,
      cumple: bool(c.cumple),
      estado,
      doc_url: str(c.docUrl, 700),
      doc_nombre: str(c.docNombre, 350)
    }));
  }
  (Array.isArray(documentosPublicos) ? documentosPublicos : []).forEach((d, j) => {
    if (!isPlainObject(d)) return;
    out.push(mkDoc(COLLECTIONS.vehiculosDocumentos, {
      docId: toSafeDocId('vdoc', `${instDocId}_${j + 1}`, j),
      fk_institucion_doc_id: instDocId,
      institucion_id: str(rawInstId, 191),
      tipo: str(d.tipo, 180),
      titulo: str(d.titulo || d.tipo, 350) || `Documento ${j + 1}`,
      url: str(d.url, 700),
      orden: int(j + 1, 0, 500, j + 1)
    }));
  });
  return out;
}

/** Una institución del catálogo -> [documento institución, ...criterios, ...documentos]. */
export function vehiculoInstitucionToDocs(inst, idx = 0) {
  const r = inst || {};
  const rawInstId = str(r.id || r.nombre, 191).trim() || `inst_${idx + 1}`;
  const docId = vehiculoInstitucionDocId(rawInstId);
  const parent = mkDoc(COLLECTIONS.vehiculosInstituciones, {
    docId,
    id: rawInstId,
    nombre: str(r.nombre, 300) || rawInstId,
    siglas: str(r.siglas, 100),
    sector: str(r.sector, 160)
  });
  return [parent, ...vehiculoInstitucionChildDocs(docId, rawInstId, r.criterios, r.documentosPublicos)];
}

/** Resuelve la institución de un vehículo por id o nombre del catálogo ('' si no existe). */
export function resolveVehiculoInstitucionDocId(department, instDocs = []) {
  const target = str(department, 300).trim();
  if (!target) return '';
  const match = instDocs.find(i => String(i.id || '').trim() === target || String(i.nombre || '').trim() === target);
  return match ? match.docId : '';
}

function vehicleYear(v) {
  const n = Number.parseInt(v, 10);
  if (!Number.isFinite(n) || n < 1900 || n > 2100) return 0; // 0 = desconocido
  return n;
}

/**
 * Un vehículo JSON -> documento, o null si la placa no es válida.
 * @param {object} v registro con la forma JSON (plate, plateType, department, ...)
 * @param {Array<{docId,id,nombre}>} instDocs datos de pia_vehiculos_instituciones para resolver la FK
 */
export function vehicleToDoc(v, instDocs = []) {
  const r = v || {};
  const plate = normalizePlate(r.plate);
  if (!plate) return null;
  const department = str(r.department || r.institucion, 300) || 'Sin especificar';
  const fk = r.fk_institucion_doc_id !== undefined
    ? str(r.fk_institucion_doc_id, 128)
    : resolveVehiculoInstitucionDocId(department, instDocs);
  return mkDoc(COLLECTIONS.vehiculos, {
    docId: `veh_${plate}`,
    fk_institucion_doc_id: fk,
    plate,
    plate_type: str(r.plateType ?? r.plate_type, 40) || plate.split('-')[0],
    department,
    tipo_inst: str(r.tipoInst ?? r.tipo_inst, 160),
    brand: str(r.brand, 120),
    model: str(r.model, 120),
    color: str(r.color, 80),
    year: vehicleYear(r.year),
    authorized_use: str(r.authorizedUse ?? r.authorized_use, 300),
    vehicle_type: str(r.vehicleType ?? r.vehicle_type, 120),
    unidad_ejecutora: str(r.unidadEjecutora ?? r.unidad_ejecutora, 300),
    last_update: str(r.lastUpdate ?? r.last_update, 60)
  });
}

function updateTime(v) {
  const t = Date.parse(v?.lastUpdate ?? v?.last_update ?? '');
  return Number.isFinite(t) ? t : -Infinity;
}

/**
 * Deja un solo registro por placa canónica: el de `lastUpdate` más reciente
 * (en empate gana el que aparece después). Los registros sin placa válida se descartan.
 * @returns {{ vehicles: object[], skipped: object[] }}
 */
export function dedupeVehiclesByPlate(vehicles) {
  const best = new Map();
  const skipped = [];
  for (const v of Array.isArray(vehicles) ? vehicles : []) {
    const plate = normalizePlate(v?.plate);
    if (!plate) { skipped.push(v); continue; }
    const prev = best.get(plate);
    if (!prev || updateTime(v) >= updateTime(prev)) best.set(plate, v);
  }
  return { vehicles: [...best.values()], skipped };
}

/** Mapa docId de institución -> sector, para completar el sector de cada vehículo. */
export function sectorMapFromInstitutions(instDocsOrCatalog = []) {
  const m = new Map();
  for (const i of instDocsOrCatalog) {
    const docId = i.docId || vehiculoInstitucionDocId(i.id || i.nombre);
    m.set(docId, str(i.sector));
  }
  return m;
}

/** Documento de vehículo -> forma JSON que leen las páginas. */
export function vehicleDocToJson(d, sectorByInstDocId = new Map()) {
  const plate = str(d.plate);
  return {
    id: plate,
    plate,
    plateType: str(d.plate_type),
    department: str(d.department),
    tipoInst: str(d.tipo_inst),
    sector: sectorByInstDocId.get(d.fk_institucion_doc_id) || normalizeSector(d.tipo_inst),
    brand: str(d.brand),
    model: str(d.model),
    color: str(d.color),
    year: int(d.year, 0, 2100, 0),
    authorizedUse: str(d.authorized_use),
    vehicleType: str(d.vehicle_type),
    unidadEjecutora: str(d.unidad_ejecutora),
    lastUpdate: str(d.last_update)
  };
}

/**
 * vehiculos.json { catalogInstituciones, vehicles } -> documentos.
 * Los vehículos se deduplican por placa (ver dedupeVehiclesByPlate).
 */
export function vehiculosToDocs(obj) {
  const data = isPlainObject(obj) ? obj : {};
  const instTree = (Array.isArray(data.catalogInstituciones) ? data.catalogInstituciones : [])
    .flatMap((inst, i) => vehiculoInstitucionToDocs(inst, i));
  const instDocs = instTree.filter(d => d.collection === COLLECTIONS.vehiculosInstituciones).map(d => d.data);
  const { vehicles } = dedupeVehiclesByPlate(data.vehicles);
  const vehDocs = vehicles.map(v => vehicleToDoc(v, instDocs)).filter(Boolean);
  return [...instTree, ...vehDocs];
}

/** Cuenta vehículos por FK de institución. */
export function countVehiclesByInstitution(vehicleDocs = []) {
  const counts = {};
  for (const v of vehicleDocs) {
    const fk = v?.fk_institucion_doc_id;
    if (fk) counts[fk] = (counts[fk] || 0) + 1;
  }
  return counts;
}

export function vehiculoInstitucionDocToJson(d, critDocs = [], docDocs = []) {
  const criterios = {};
  for (const c of critDocs) {
    if (!c.clave_criterio) continue;
    const item = {
      label: str(c.label),
      cumple: bool(c.cumple),
      docUrl: c.doc_url ? str(c.doc_url) : null,
      docNombre: str(c.doc_nombre)
    };
    if (c.estado) item.estado = str(c.estado);
    criterios[c.clave_criterio] = item;
  }
  return {
    id: str(d.id || d.nombre),
    nombre: str(d.nombre),
    siglas: str(d.siglas),
    sector: str(d.sector),
    criterios,
    documentosPublicos: [...docDocs].sort(byNumber('orden')).map(x => ({ tipo: str(x.tipo), titulo: str(x.titulo), url: str(x.url) }))
  };
}

/**
 * Documentos -> catálogo de instituciones (sin la flota).
 * @param {object} [vehicleCounts] mapa docId de institución -> total; si se da, agrega `totalVehiculos`.
 */
export function docsToVehiculosInstituciones(insts = [], crits = [], docs = [], vehicleCounts = null) {
  const critByFk = groupBy(crits, 'fk_institucion_doc_id');
  const docByFk = groupBy(docs, 'fk_institucion_doc_id');
  return [...insts]
    .sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es'))
    .map(i => {
      const json = vehiculoInstitucionDocToJson(i, critByFk.get(i.docId) || [], docByFk.get(i.docId) || []);
      if (vehicleCounts) json.totalVehiculos = int(vehicleCounts[i.docId], 0, 1000000000, 0);
      return json;
    });
}

// ============================================================================
// PORTAL (pia_portal_metricas)
// ============================================================================

export function portalToDocs(p) {
  const r = isPlainObject(p) ? p : {};
  const metricas = (Array.isArray(r.metricas) ? r.metricas : []).slice(0, 30).map((m, i) => ({
    id: int(m?.id ?? i + 1, 0, 1000, i + 1),
    clave: str(m?.clave, 80) || `custom_${i + 1}`,
    valor: int(m?.valor, 0, 10000000, 0),
    sufijo: str(m?.sufijo, 20),
    titulo: str(m?.titulo, 160),
    descripcion: str(m?.descripcion, 300),
    icono: str(m?.icono, 100) || 'fas fa-chart-line',
    activo: m?.activo !== false,
    orden: int(m?.orden ?? i + 1, 0, 100, i + 1)
  }));
  return [mkDoc(COLLECTIONS.portalMetricas, {
    docId: 'portal_1',
    id: 1,
    oficinas_probidad: int(r.oficinasProbidad, 0, 100000, 0),
    canales_denuncia: int(r.canalesDenuncia, 0, 100000, 0),
    denuncias_penales: int(r.denunciasPenales, 0, 100000, 0),
    plataformas_activas: int(r.plataformasActivas, 0, 1000, 0),
    metricas
  })];
}

/** Documentos -> objeto como data_portal.json. */
export function docsToPortal(docs = []) {
  const r = [...docs].sort(byNumber('id'))[0];
  if (!r) return { oficinasProbidad: 0, canalesDenuncia: 0, denunciasPenales: 0, plataformasActivas: 0, metricas: [] };
  return {
    oficinasProbidad: int(r.oficinas_probidad, 0, 100000, 0),
    canalesDenuncia: int(r.canales_denuncia, 0, 100000, 0),
    denunciasPenales: int(r.denuncias_penales, 0, 100000, 0),
    plataformasActivas: int(r.plataformas_activas, 0, 1000, 0),
    metricas: (Array.isArray(r.metricas) ? r.metricas : []).map((m, i) => ({
      id: int(m.id ?? i + 1, 0, 1000, i + 1),
      clave: str(m.clave) || `custom_${i + 1}`,
      valor: int(m.valor, 0, 10000000, 0),
      sufijo: str(m.sufijo),
      titulo: str(m.titulo),
      descripcion: str(m.descripcion),
      icono: str(m.icono) || 'fas fa-chart-line',
      activo: m.activo !== false,
      orden: int(m.orden ?? i + 1, 0, 100, i + 1)
    }))
  };
}

// ============================================================================
// VISIBILIDAD DE PÁGINAS (pia_pages_visibility) y CONFIGURACIÓN DE CANALES (pia_canales_config)
// ============================================================================

/** data/pages_visibility.json -> un documento por página. */
export function pagesVisibilityToDocs(obj) {
  const r = isPlainObject(obj) ? obj : {};
  const pages = isPlainObject(r.pages) ? r.pages : {};
  return PAGE_KEYS.map(pk => mkDoc(COLLECTIONS.pagesVisibility, {
    docId: `page_${pk}`,
    page_key: pk,
    visible: pages[pk] === undefined ? pk !== 'vehiculos' : bool(pages[pk]),
    updated_at_iso: str(r.updatedAt, 50),
    updated_by: str(r.updatedBy, 150)
  }));
}

export function docsToPagesVisibility(docs = []) {
  const pages = {};
  let updatedAt = '';
  let updatedBy = '';
  for (const pk of PAGE_KEYS) pages[pk] = pk !== 'vehiculos';
  for (const d of docs) {
    if (!PAGE_KEYS.includes(d.page_key)) continue;
    pages[d.page_key] = bool(d.visible);
    if (str(d.updated_at_iso) >= updatedAt) { updatedAt = str(d.updated_at_iso); updatedBy = str(d.updated_by); }
  }
  return { pages, updatedAt, updatedBy };
}

export function canalesSettingsToDocs(obj) {
  const r = isPlainObject(obj) ? obj : {};
  return [mkDoc(COLLECTIONS.canalesConfig, {
    docId: 'config_1',
    id: 1,
    show_protocolos: bool(r.showProtocolos),
    show_dashboard_cnc: bool(r.showDashboardCnc),
    updated_at_iso: str(r.updatedAt, 50),
    updated_by: str(r.updatedBy, 150)
  })];
}

export function docsToCanalesSettings(docs = []) {
  const d = docs[0] || {};
  return {
    showProtocolos: bool(d.show_protocolos),
    showDashboardCnc: bool(d.show_dashboard_cnc),
    updatedAt: str(d.updated_at_iso),
    updatedBy: str(d.updated_by)
  };
}

// ============================================================================
// CONFIGURACIÓN VISUAL (pia_modules_ui_kpis, pia_modules_ui_backgrounds, pia_modules_ui_section_images)
// ============================================================================

/** Módulo dueño de un documento de UI: su module_key si es un módulo de datos, si no 'portal'. */
export function uiOwnerModule(moduleKey) {
  return DATA_MODULE_KEYS.includes(moduleKey) ? moduleKey : 'portal';
}

export function uiKpiToDoc(modKey, k, i = 0) {
  const mod = str(modKey, 40) || 'portal';
  const kpiId = int(k?.id ?? i + 1, 0, 100000, i + 1);
  const modo = k?.modoValor ?? k?.modo_valor ?? k?.modo;
  return mkDoc(COLLECTIONS.uiKpis, {
    docId: toSafeDocId('kpi', `${mod}_${kpiId}`, i),
    module_key: mod,
    kpi_id: kpiId,
    clave: str(k?.clave, 80),
    modo_valor: modo === 'auto' ? 'auto' : 'manual',
    auto_key: str(k?.autoKey ?? k?.auto_key, 80),
    valor: str(k?.valor ?? '0', 60),
    sufijo: str(k?.sufijo, 20),
    titulo: str(k?.titulo, 160) || `KPI ${kpiId}`,
    descripcion: str(k?.descripcion, 300),
    icono: str(k?.icono, 100) || 'fas fa-chart-line',
    requires_config_flag: str(k?.requiresConfigFlag ?? k?.requires_config_flag, 60),
    activo: k?.activo !== false,
    orden: int(k?.orden ?? i + 1, 0, 500, i + 1)
  });
}

export function uiBackgroundToDoc(modKey, bg, i = 0) {
  const mod = str(modKey, 40) || 'portal';
  const bgId = int(bg?.id ?? i + 1, 0, 100000, i + 1);
  return mkDoc(COLLECTIONS.uiBackgrounds, {
    docId: toSafeDocId('bg', `${mod}_${bgId}`, i),
    module_key: mod,
    bg_id: bgId,
    url: str(bg?.url, 600) || '/',
    titulo: str(bg?.titulo, 150),
    activo: bg?.activo !== false,
    orden: int(bg?.orden ?? i + 1, 0, 500, i + 1)
  });
}

/** data/modules_ui_config.json -> documentos de KPIs, fondos e imágenes de sección. */
export function uiConfigToDocs(obj) {
  const r = isPlainObject(obj) ? obj : {};
  const out = [];
  for (const [mod, arr] of Object.entries(isPlainObject(r.kpis) ? r.kpis : {})) {
    (Array.isArray(arr) ? arr : []).forEach((k, i) => out.push(uiKpiToDoc(mod, k, i)));
  }
  for (const [mod, arr] of Object.entries(isPlainObject(r.backgrounds) ? r.backgrounds : {})) {
    (Array.isArray(arr) ? arr : []).forEach((bg, i) => out.push(uiBackgroundToDoc(mod, bg, i)));
  }
  for (const [secKey, val] of Object.entries(isPlainObject(r.sectionImages) ? r.sectionImages : {})) {
    const mod = str(secKey, 40) || 'portal';
    const entries = typeof val === 'string' ? [['default', val]] : Object.entries(isPlainObject(val) ? val : {});
    for (const [subKey, subVal] of entries) {
      const url = typeof subVal === 'string' ? subVal : (subVal?.url || subVal?.imageUrl || '');
      if (!url) continue;
      out.push(mkDoc(COLLECTIONS.uiSectionImages, {
        docId: toSafeDocId('secimg', `${mod}_${subKey}`),
        module_key: mod,
        section_key: str(subKey, 80) || 'section',
        image_url: str(url, 600),
        updated_by: str(r.updatedBy, 150)
      }));
    }
  }
  return out;
}

/** Documentos -> objeto { backgrounds, sectionImages, kpis } como data/modules_ui_config.json. */
export function docsToUiConfig(kpis = [], backgrounds = [], sectionImages = []) {
  const out = { backgrounds: {}, sectionImages: {}, kpis: {} };
  for (const b of [...backgrounds].sort(byNumber('orden'))) {
    (out.backgrounds[b.module_key] ||= []).push({
      id: int(b.bg_id, 0, 100000, 0), url: str(b.url), titulo: str(b.titulo), activo: b.activo !== false, orden: int(b.orden, 0, 500, 0)
    });
  }
  for (const s of sectionImages) {
    if (s.section_key === 'default') out.sectionImages[s.module_key] = str(s.image_url);
    else {
      if (!isPlainObject(out.sectionImages[s.module_key])) out.sectionImages[s.module_key] = {};
      out.sectionImages[s.module_key][s.section_key] = str(s.image_url);
    }
  }
  for (const k of [...kpis].sort(byNumber('orden'))) {
    const item = {
      id: int(k.kpi_id, 0, 100000, 0),
      clave: str(k.clave),
      modoValor: k.modo_valor === 'auto' ? 'auto' : 'manual',
      autoKey: str(k.auto_key),
      valor: str(k.valor),
      sufijo: str(k.sufijo),
      titulo: str(k.titulo),
      descripcion: str(k.descripcion),
      icono: str(k.icono),
      activo: k.activo !== false,
      orden: int(k.orden, 0, 500, 0)
    };
    if (k.requires_config_flag) item.requiresConfigFlag = str(k.requires_config_flag);
    (out.kpis[k.module_key] ||= []).push(item);
  }
  return out;
}

// ============================================================================
// TEXTOS DEL SITIO (pia_site_texts) y GUÍA MULTILINGÜE (pia_multilingual_guide)
// ============================================================================

/**
 * Textos de un módulo -> un documento por clave.
 * @param {string} moduleKey uno de TEXT_MODULE_KEYS
 * @param {{overrides:object, updatedAt?:string, updatedBy?:string}} textsDoc data/portal_texts.json o data/module_texts_*.json
 */
export function siteTextsToDocs(moduleKey, textsDoc) {
  const r = isPlainObject(textsDoc) ? textsDoc : {};
  const overrides = isPlainObject(r.overrides) ? r.overrides : {};
  return Object.entries(overrides).map(([k, v], i) => mkDoc(COLLECTIONS.siteTexts, {
    docId: toSafeDocId('txt', `${moduleKey}_${k}`, i),
    module_key: str(moduleKey, 40),
    text_key: str(k, 150),
    text_value: str(v, 4000),
    updated_by: str(r.updatedBy, 150),
    updated_at_iso: str(r.updatedAt, 50)
  }));
}

/** Documentos -> { [moduleKey]: { overrides, updatedAt, updatedBy } } (todos los TEXT_MODULE_KEYS presentes). */
export function docsToSiteTexts(docs = []) {
  const out = {};
  for (const m of TEXT_MODULE_KEYS) out[m] = { overrides: {}, updatedAt: '', updatedBy: '' };
  for (const d of [...docs].sort((a, b) => String(a.text_key).localeCompare(String(b.text_key)))) {
    const m = out[d.module_key];
    if (!m) continue;
    m.overrides[d.text_key] = str(d.text_value);
    if (str(d.updated_at_iso) >= m.updatedAt) { m.updatedAt = str(d.updated_at_iso); m.updatedBy = str(d.updated_by); }
  }
  return out;
}

export const MULTILINGUAL_SECTIONS = Object.freeze(['portal', 'canales', 'i18n']);

/** data/multilingual_guide.json -> un documento por sección e idioma. */
export function multilingualToDocs(obj) {
  const r = isPlainObject(obj) ? obj : {};
  const out = [];
  for (const sec of MULTILINGUAL_SECTIONS) {
    const secObj = isPlainObject(r[sec]) ? r[sec] : {};
    for (const [lang, payload] of Object.entries(secObj)) {
      const clean = {};
      if (isPlainObject(payload)) {
        for (const [pk, pv] of Object.entries(payload).slice(0, 80)) {
          if (pv === undefined || pv === null) continue;
          clean[String(pk).slice(0, 64)] = cleanJson(pv);
        }
      }
      out.push(mkDoc(COLLECTIONS.multilingualGuide, {
        docId: toSafeDocId('mg', `${sec}_${lang}`),
        section_key: sec,
        lang_key: str(lang, 32),
        payload: clean,
        updated_by: str(r.updatedBy, 150),
        updated_at_iso: str(r.sectionUpdatedAt?.[sec] ?? r.updatedAt, 50)
      }));
    }
  }
  return out;
}

/** Documentos -> { portal, canales, i18n } (cada sección: idioma -> payload). */
export function docsToMultilingual(docs = []) {
  const out = { portal: {}, canales: {}, i18n: {} };
  for (const d of docs) {
    if (!out[d.section_key]) continue;
    out[d.section_key][d.lang_key] = isPlainObject(d.payload) ? cleanJson(d.payload) : {};
  }
  return out;
}

// ============================================================================
// ASISTENTE LUPITA (pia_chatbot_knowledge, pia_chatbot_settings)
// ============================================================================

export function chatbotKnowledgeToDocs(list) {
  return (Array.isArray(list) ? list : []).map((k, i) => {
    const id = str(k?.id, 100) || `kb_${i + 1}`;
    return mkDoc(COLLECTIONS.chatbotKnowledge, {
      docId: toSafeDocId('kb', id, i),
      id,
      title: str(k?.title, 250) || `Artículo ${i + 1}`,
      category: str(k?.category, 100) || 'General',
      content: str(k?.content, 4000) || 'Sin contenido',
      keywords: (Array.isArray(k?.keywords) ? k.keywords : []).slice(0, 50).map(x => str(x, 60)),
      link: str(k?.link, 400) || '/'
    });
  });
}

export function docsToChatbotKnowledge(docs = []) {
  return [...docs].sort((a, b) => String(a.docId).localeCompare(String(b.docId), 'es', { numeric: true })).map(d => ({
    id: str(d.id), title: str(d.title), category: str(d.category), content: str(d.content),
    keywords: Array.isArray(d.keywords) ? d.keywords.map(x => str(x)) : [], link: str(d.link)
  }));
}

export function chatbotSettingsToDocs(obj) {
  const r = isPlainObject(obj) ? obj : {};
  const features = {};
  for (const [fk, fv] of Object.entries(isPlainObject(r.features) ? r.features : {}).slice(0, 20)) {
    features[String(fk).slice(0, 60)] = Boolean(fv);
  }
  return [mkDoc(COLLECTIONS.chatbotSettings, {
    docId: 'settings_1',
    id: 1,
    model: str(r.model, 100) || 'sin-modelo',
    temperature: num(r.temperature, 0, 2, 0.2),
    max_tokens: int(r.maxTokens, 64, 32768, 1024),
    system_prompt: str(r.systemPrompt, 5000),
    enabled: r.enabled !== false,
    features,
    updated_at_iso: str(r.updatedAt, 50)
  })];
}

export function docsToChatbotSettings(docs = []) {
  const d = docs[0] || {};
  return {
    model: str(d.model),
    temperature: Number(d.temperature ?? 0.2),
    maxTokens: int(d.max_tokens, 64, 32768, 1024),
    systemPrompt: str(d.system_prompt),
    enabled: d.enabled === true,
    features: isPlainObject(d.features) ? { ...d.features } : {},
    updatedAt: str(d.updated_at_iso)
  };
}

// ============================================================================
// USUARIOS Y ROLES (pia_users_roles) — el ID del documento es el uid de Firebase Auth
// ============================================================================

/**
 * @param {string} uid uid de Firebase Authentication
 * @param {{email, displayName, role, modules, status, operatorIndex, updatedAt}} u
 */
export function userRoleToDoc(uid, u = {}) {
  return mkDoc(COLLECTIONS.usersRoles, {
    docId: str(uid, 128),
    email: str(u.email, 160).trim().toLowerCase(),
    display_name: str(u.displayName ?? u.display_name ?? u.email, 200) || 'Operador',
    role: (u.role === 'admin') ? 'admin' : 'data_operator',
    modules: (Array.isArray(u.modules) ? u.modules : []).filter(m => MODULE_KEYS.includes(m)).slice(0, 30),
    status: u.status === 'inactive' ? 'inactive' : 'active',
    operator_index: int(u.operatorIndex ?? u.operator_index, 1, 1000, 1),
    updated_at_iso: str(u.updatedAt ?? u.updated_at_iso ?? new Date().toISOString(), 50)
  });
}

export function userRoleDocToJson(d) {
  return {
    uid: str(d.docId),
    email: str(d.email),
    displayName: str(d.display_name),
    role: d.role === 'admin' ? 'admin' : 'data_operator',
    modules: Array.isArray(d.modules) ? d.modules.map(m => str(m)) : [],
    status: d.status === 'inactive' ? 'inactive' : 'active',
    operatorIndex: int(d.operator_index, 1, 1000, 1),
    updatedAt: str(d.updated_at_iso)
  };
}

/** Un usuario puede gestionar un módulo si es admin, o si su lista está vacía (= todos) o lo incluye. */
export function userCanManage(userJson, moduleKeys) {
  if (!userJson || userJson.status !== 'active') return false;
  if (userJson.role === 'admin') return true;
  if (userJson.role !== 'data_operator') return false;
  const keys = Array.isArray(moduleKeys) ? moduleKeys : [moduleKeys];
  return userJson.modules.length === 0 || keys.some(k => userJson.modules.includes(k));
}

// ============================================================================
// BITÁCORA (pia_audit_logs) — solo creación; user_email/user_oid deben ser los del usuario autenticado
// ============================================================================

/**
 * @param {{uid, email, role, action, module, target?, recordId?, details?, timestampIso?, logId?}} e
 */
export function auditLogToDoc(e = {}) {
  const ts = str(e.timestampIso ?? new Date().toISOString(), 50);
  const logId = str(e.logId, 64) || `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return mkDoc(COLLECTIONS.auditLogs, {
    docId: toSafeDocId('audit', logId),
    log_id: logId,
    user_oid: str(e.uid, 128),
    user_email: str(e.email, 160),
    user_role: str(e.role, 60) || 'data_operator',
    action: str(e.action, 150) || 'EVENTO',
    module: str(e.module, 80) || 'sistema',
    target: str(e.target, 250),
    record_id: str(e.recordId, 150),
    details: str(e.details, 1500),
    timestamp_iso: ts
  });
}

export function auditLogDocToJson(d) {
  return {
    id: str(d.log_id), userOid: str(d.user_oid), user: str(d.user_email), userRole: str(d.user_role),
    action: str(d.action), module: str(d.module), target: str(d.target), recordId: str(d.record_id),
    details: str(d.details), timestamp: str(d.timestamp_iso)
  };
}

// ============================================================================
// CONJUNTO COMPLETO Y PAQUETES PÚBLICOS
// ============================================================================

function groupBy(list = [], field) {
  const m = new Map();
  for (const x of list || []) {
    const k = x?.[field] ?? '';
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(x);
  }
  return m;
}

/**
 * Convierte todos los conjuntos JSON en documentos relacionales.
 * @param {object} ds {
 *   canales, directorio, tableros, riesgo, vehiculos, portal,
 *   pagesVisibility, canalesSettings, uiConfig,
 *   texts: { portal, directorio, tableros, canales, riesgo }  (cada uno {overrides,...}),
 *   multilingual, chatbotKnowledge, chatbotSettings
 * }
 * Las claves ausentes se omiten. Devuelve [{collection,id,data}].
 */
export function datasetsToDocs(ds = {}) {
  const out = [];
  if (ds.canales) out.push(...canalesToDocs(ds.canales));
  if (ds.directorio) out.push(...directorioToDocs(ds.directorio));
  if (ds.tableros) out.push(...tablerosToDocs(ds.tableros));
  if (ds.riesgo) out.push(...riesgoToDocs(ds.riesgo));
  if (ds.vehiculos) out.push(...vehiculosToDocs(ds.vehiculos));
  if (ds.portal) out.push(...portalToDocs(ds.portal));
  if (ds.pagesVisibility) out.push(...pagesVisibilityToDocs(ds.pagesVisibility));
  if (ds.canalesSettings) out.push(...canalesSettingsToDocs(ds.canalesSettings));
  if (ds.uiConfig) out.push(...uiConfigToDocs(ds.uiConfig));
  for (const m of TEXT_MODULE_KEYS) if (ds.texts?.[m]) out.push(...siteTextsToDocs(m, ds.texts[m]));
  if (ds.multilingual) out.push(...multilingualToDocs(ds.multilingual));
  if (ds.chatbotKnowledge) out.push(...chatbotKnowledgeToDocs(ds.chatbotKnowledge));
  if (ds.chatbotSettings) out.push(...chatbotSettingsToDocs(ds.chatbotSettings));
  return out;
}

/**
 * Operación inversa: documentos agrupados por colección -> conjuntos JSON (misma forma que datasetsToDocs recibe).
 * @param {Object<string, object[]>} byCollection nombre de colección -> lista de `data`
 */
export function docsToDatasets(byCollection = {}) {
  const c = (name) => byCollection[name] || [];
  const vehDocs = c(COLLECTIONS.vehiculos);
  const instDocs = c(COLLECTIONS.vehiculosInstituciones);
  const sectors = sectorMapFromInstitutions(instDocs);
  const texts = docsToSiteTexts(c(COLLECTIONS.siteTexts));
  return {
    canales: docsToCanales(c(COLLECTIONS.canales)),
    directorio: docsToDirectorio(c(COLLECTIONS.directorio), c(COLLECTIONS.directorioEnlaces)),
    tableros: docsToTableros(c(COLLECTIONS.tableros)),
    riesgo: docsToRiesgo(c(COLLECTIONS.riesgoCiclos), c(COLLECTIONS.riesgoInstituciones), c(COLLECTIONS.riesgoFrecuentes)),
    vehiculos: {
      catalogInstituciones: docsToVehiculosInstituciones(instDocs, c(COLLECTIONS.vehiculosCriterios), c(COLLECTIONS.vehiculosDocumentos)),
      vehicles: [...vehDocs].sort((a, b) => String(a.plate).localeCompare(String(b.plate))).map(v => vehicleDocToJson(v, sectors))
    },
    portal: docsToPortal(c(COLLECTIONS.portalMetricas)),
    pagesVisibility: docsToPagesVisibility(c(COLLECTIONS.pagesVisibility)),
    canalesSettings: docsToCanalesSettings(c(COLLECTIONS.canalesConfig)),
    uiConfig: docsToUiConfig(c(COLLECTIONS.uiKpis), c(COLLECTIONS.uiBackgrounds), c(COLLECTIONS.uiSectionImages)),
    texts,
    multilingual: docsToMultilingual(c(COLLECTIONS.multilingualGuide)),
    chatbotKnowledge: docsToChatbotKnowledge(c(COLLECTIONS.chatbotKnowledge)),
    chatbotSettings: docsToChatbotSettings(c(COLLECTIONS.chatbotSettings))
  };
}

function bundleItemCount(payload) {
  if (Array.isArray(payload)) return payload.length;
  if (payload && Array.isArray(payload.catalogInstituciones)) return payload.catalogInstituciones.length;
  if (payload && payload.years) {
    return Object.values(payload.years).reduce((n, y) => n + (y?.instituciones?.length || 0), 0);
  }
  if (isPlainObject(payload)) return Object.keys(payload).length;
  return 0;
}

/** Crea el documento de un paquete público a partir de su payload (sin updatedAt). */
const PRIVATE_BUNDLE_FIELDS = new Set(['updatedBy', 'updated_by']);

export function makeBundleDoc(key, payload) {
  if (!BUNDLE_KEYS.includes(key)) throw new Error(`Clave de paquete público desconocida: ${key}`);
  // Los paquetes son públicos: nunca llevan quién editó (correo del operador). Ese dato vive solo en
  // las colecciones relacionales y en la bitácora de auditoría, que exigen sesión.
  const text = JSON.stringify(payload ?? null, (k, v) => (PRIVATE_BUNDLE_FIELDS.has(k) ? undefined : v));
  if (text.length > MAX_BUNDLE_PAYLOAD_CHARS) {
    throw new Error(`El paquete "${key}" excede ${MAX_BUNDLE_PAYLOAD_CHARS} caracteres (${text.length}).`);
  }
  return {
    collection: 'published_data',
    id: key,
    data: { docId: key, payload: text, itemCount: bundleItemCount(payload), schemaVersion: SCHEMA_VERSION }
  };
}

/** Lee el payload de un documento de paquete (null si no hay). */
export function parseBundleDoc(data) {
  if (!data || typeof data.payload !== 'string') return null;
  try { return JSON.parse(data.payload); } catch { return null; }
}

/**
 * Payload de un paquete público a partir de los conjuntos JSON (forma de datasetsToDocs/docsToDatasets).
 * Los datos pasan por la ida y vuelta documentos<->JSON, así el paquete es idéntico al que
 * regeneraría el panel de administración desde Firestore.
 * Para `vehiculos_instituciones` se usa `ds.vehicleCounts` (docId institución -> total) si viene;
 * si no, se cuenta a partir de `ds.vehiculos.vehicles`.
 */
export function buildBundlePayload(key, ds = {}) {
  const docsOf = (docs, col) => docs.filter(d => d.collection === col).map(d => d.data);
  switch (key) {
    case 'canales': return docsToCanales(docsOf(canalesToDocs(ds.canales), COLLECTIONS.canales));
    case 'directorio': {
      const docs = directorioToDocs(ds.directorio);
      return docsToDirectorio(docsOf(docs, COLLECTIONS.directorio), docsOf(docs, COLLECTIONS.directorioEnlaces));
    }
    case 'tableros': return docsToTableros(docsOf(tablerosToDocs(ds.tableros), COLLECTIONS.tableros));
    case 'riesgo': {
      const docs = riesgoToDocs(ds.riesgo);
      return docsToRiesgo(docsOf(docs, COLLECTIONS.riesgoCiclos), docsOf(docs, COLLECTIONS.riesgoInstituciones), docsOf(docs, COLLECTIONS.riesgoFrecuentes));
    }
    case 'portal': return docsToPortal(docsOf(portalToDocs(ds.portal), COLLECTIONS.portalMetricas));
    case 'vehiculos_instituciones': {
      const docs = vehiculosToDocs(ds.vehiculos);
      const counts = ds.vehicleCounts || countVehiclesByInstitution(docsOf(docs, COLLECTIONS.vehiculos));
      return {
        catalogInstituciones: docsToVehiculosInstituciones(
          docsOf(docs, COLLECTIONS.vehiculosInstituciones), docsOf(docs, COLLECTIONS.vehiculosCriterios),
          docsOf(docs, COLLECTIONS.vehiculosDocumentos), counts)
      };
    }
    case 'ui_config': {
      const docs = uiConfigToDocs(ds.uiConfig);
      return docsToUiConfig(docsOf(docs, COLLECTIONS.uiKpis), docsOf(docs, COLLECTIONS.uiBackgrounds), docsOf(docs, COLLECTIONS.uiSectionImages));
    }
    case 'canales_settings': return docsToCanalesSettings(docsOf(canalesSettingsToDocs(ds.canalesSettings), COLLECTIONS.canalesConfig));
    case 'pages_visibility': return docsToPagesVisibility(docsOf(pagesVisibilityToDocs(ds.pagesVisibility), COLLECTIONS.pagesVisibility));
    case 'multilingual': return docsToMultilingual(docsOf(multilingualToDocs(ds.multilingual), COLLECTIONS.multilingualGuide));
    default: {
      if (key.startsWith('texts_')) {
        const m = key.slice('texts_'.length);
        if (!TEXT_MODULE_KEYS.includes(m)) break;
        return docsToSiteTexts(siteTextsToDocs(m, ds.texts?.[m]).map(d => d.data))[m].overrides;
      }
    }
  }
  throw new Error(`Clave de paquete público desconocida: ${key}`);
}

/** Construye el documento de un paquete público. */
export function buildBundle(key, ds = {}) {
  return makeBundleDoc(key, buildBundlePayload(key, ds));
}

/** Construye todos los paquetes públicos (BUNDLE_KEYS) -> [{collection:'published_data', id, data}]. */
export function buildBundles(ds = {}) {
  return BUNDLE_KEYS.map(k => buildBundle(k, ds));
}
