// db/firebaseRepository.js - Repositorio REST Firestore para las 12 colecciones públicas del modelo relacional PIA
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { CONFIGURABLE_MODULES, normalizeModuleKey } from './storageConfig.js';
import { computeCanalesCount, normalizeDirectorioSector } from './sqlRepository.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

let cachedFirebaseConfig = null;
function loadFirebaseConfig() {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  let fileCfg = {};
  try {
    const cfgPath = path.join(ROOT_DIR, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      fileCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    }
  } catch (err) {
    console.error('[FirebaseRepo] Error leyendo firebase-applet-config.json:', err.message);
  }
  cachedFirebaseConfig = {
    projectId: String(process.env.FIREBASE_PROJECT_ID || fileCfg.projectId || '').trim(),
    firestoreDatabaseId: String(process.env.FIRESTORE_DATABASE_ID || fileCfg.firestoreDatabaseId || '').trim()
  };
  return cachedFirebaseConfig;
}

export function isFirebaseConfigured() {
  const cfg = loadFirebaseConfig();
  return Boolean(cfg.projectId && cfg.firestoreDatabaseId);
}

export function getFirebaseEnvironmentInfo() {
  const cfg = loadFirebaseConfig();
  return {
    configured: Boolean(cfg.projectId && cfg.firestoreDatabaseId),
    projectId: cfg.projectId || null,
    firestoreDatabaseId: cfg.firestoreDatabaseId || null
  };
}

function getDocumentsBaseUrl() {
  const { projectId, firestoreDatabaseId } = loadFirebaseConfig();
  if (!projectId || !firestoreDatabaseId) {
    const err = new Error('Firebase Firestore no está configurado en firebase-applet-config.json.');
    err.code = 'FIREBASE_NOT_CONFIGURED';
    err.statusCode = 503;
    throw err;
  }
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents`;
}

function getDocumentResourceName(collectionName, docId) {
  const { projectId, firestoreDatabaseId } = loadFirebaseConfig();
  return `projects/${projectId}/databases/${firestoreDatabaseId}/documents/${collectionName}/${docId}`;
}

function cleanEtag(etag) {
  if (!etag) return null;
  return String(etag).replace(/^W\//i, '').replace(/["']/g, '').trim();
}

export function computeDatasetHash(data) {
  return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
}

function toStr(v, fallback = '', maxLen = 4000) {
  if (v === null || v === undefined) return fallback;
  return String(v).slice(0, maxLen);
}

function toInt(v, min = 0, max = 1000000000, fallback = 0) {
  const n = Number.parseInt(v, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function toNum(v, min = -180, max = 180, fallback = 0) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function toBool(v) {
  return Boolean(v === true || v === 1 || v === '1' || v === 'true' || v === 'Sí' || v === 'si');
}

function toSafeDocId(prefix, rawId, idx = 0) {
  const cleaned = String(rawId ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const base = `${prefix}_${cleaned || String(idx + 1)}`;
  return base.slice(0, 120);
}

// ============================================================================
// CODIFICACIÓN / DECODIFICACIÓN FIRESTORE REST VALUE v1
// ============================================================================

export function decodeFirestoreValue(val) {
  if (!val || typeof val !== 'object') return null;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if (val.arrayValue && typeof val.arrayValue === 'object') {
    const arr = Array.isArray(val.arrayValue.values) ? val.arrayValue.values : [];
    return arr.map(decodeFirestoreValue);
  }
  if (val.mapValue && typeof val.mapValue === 'object') {
    const fields = val.mapValue.fields || {};
    const out = {};
    for (const [k, v] of Object.entries(fields)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return null;
}

export function encodeFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { integerValue: '0' };
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map(item => encodeFirestoreValue(item))
      }
    };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (!k || k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (v === undefined) continue;
      fields[String(k)] = encodeFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function decodeFirestoreDocument(docObj) {
  if (!docObj || !docObj.fields) return null;
  const out = {};
  for (const [k, v] of Object.entries(docObj.fields)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    out[k] = decodeFirestoreValue(v);
  }
  if (!out.docId && docObj.name) {
    out.docId = String(docObj.name).split('/').pop();
  }
  return out;
}

// ============================================================================
// LECTURA Y ESCRITURA REST FIRESTORE
// ============================================================================

const MODULE_CACHE_TTL_MS = 4000;
const STATUS_CACHE_TTL_MS = 5000;
const moduleCache = new Map();
let statusCache = { fetchedAt: 0, data: null };

export function invalidateFirebaseCache(moduleName = null) {
  statusCache = { fetchedAt: 0, data: null };
  if (!moduleName) {
    moduleCache.clear();
    return;
  }
  const canonical = normalizeModuleKey(moduleName);
  moduleCache.delete(canonical);
  moduleCache.delete(String(moduleName).trim().toLowerCase());
  if (canonical === 'vehiculos' || moduleName === 'vehiculos_instituciones') {
    moduleCache.delete('vehiculos');
    moduleCache.delete('vehiculos_instituciones');
  }
}

async function listCollectionDocs(collectionName, { selectFields = null, authToken = null, timeoutMs = 8000 } = {}) {
  const baseUrl = getDocumentsBaseUrl();
  const runQueryUrl = `${baseUrl}:runQuery`;
  const docs = [];
  let cursorRef = null;
  let guard = 0;

  while (guard < 25) {
    guard += 1;
    const structuredQuery = {
      from: [{ collectionId: collectionName }],
      orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
      limit: 500
    };
    if (Array.isArray(selectFields) && selectFields.length > 0) {
      structuredQuery.select = {
        fields: selectFields.map(f => ({ fieldPath: f }))
      };
    }
    if (cursorRef) {
      structuredQuery.startAt = {
        values: [{ referenceValue: cursorRef }],
        before: false
      };
    }

    const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(runQueryUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({ structuredQuery }),
      signal: controller.signal
    }).finally(() => clearTimeout(timer));

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      const err = new Error(`Error consultando Firestore (${collectionName}): HTTP ${res.status} ${errBody.slice(0, 220)}`);
      err.statusCode = res.status === 403 ? 403 : 503;
      err.code = res.status === 403 ? 'FIRESTORE_PERMISSION_DENIED' : 'FIRESTORE_READ_ERROR';
      throw err;
    }

    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) break;

    let batchDocsCount = 0;
    let lastDocName = null;
    for (const row of rows) {
      if (row && row.document) {
        batchDocsCount += 1;
        lastDocName = row.document.name;
        const decoded = decodeFirestoreDocument(row.document);
        if (decoded) docs.push(decoded);
      }
    }

    if (batchDocsCount < 500 || !lastDocName) break;
    cursorRef = lastDocName;
  }

  return docs;
}

async function commitFirestoreOperations(writes, firebaseIdToken) {
  if (!Array.isArray(writes) || writes.length === 0) return;
  if (!firebaseIdToken || typeof firebaseIdToken !== 'string') {
    const err = new Error('Para modificar datos con almacenamiento en Firebase debes iniciar sesión con tu cuenta Google institucional en la barra superior ("Google Cloud Sync").');
    err.code = 'FIREBASE_AUTH_REQUIRED';
    err.statusCode = 403;
    throw err;
  }

  const baseUrl = getDocumentsBaseUrl();
  const commitUrl = `${baseUrl}:commit`;

  const CHUNK_SIZE = 15;
  for (let i = 0; i < writes.length; i += CHUNK_SIZE) {
    const chunk = writes.slice(i, i + CHUNK_SIZE);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(commitUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${firebaseIdToken}`
      },
      body: JSON.stringify({ writes: chunk }),
      signal: controller.signal
    }).finally(() => clearTimeout(timer));

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      let msg = `Error guardando en Firestore (HTTP ${res.status})`;
      try {
        const parsed = JSON.parse(text);
        if (parsed?.error?.message) msg = parsed.error.message;
      } catch (_) {}
      const err = new Error(msg);
      err.statusCode = (res.status === 401 || res.status === 403) ? 403 : 400;
      err.code = (res.status === 401 || res.status === 403) ? 'FIRESTORE_PERMISSION_DENIED' : 'FIRESTORE_WRITE_ERROR';
      throw err;
    }
  }
}

function buildUpsertWrite(collectionName, docData) {
  const cleanPayload = { ...docData };
  delete cleanPayload.updatedAt;
  const encoded = encodeFirestoreValue(cleanPayload);
  return {
    update: {
      name: getDocumentResourceName(collectionName, String(docData.docId)),
      fields: encoded.mapValue.fields
    },
    updateTransforms: [
      { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }
    ]
  };
}

function buildDeleteWrite(collectionName, docId) {
  return {
    delete: getDocumentResourceName(collectionName, String(docId))
  };
}

// ============================================================================
// INSPECCIÓN LIGERA DE COLECCIONES EN FIRESTORE (Para Admin DB Manager)
// ============================================================================

const MODULE_PRIMARY_COLLECTIONS = {
  canales: 'pia_canales_integridad',
  directorio: 'pia_directorio_acceso',
  tableros: 'pia_tableros_gobierno',
  riesgo: 'pia_riesgo_instituciones',
  vehiculos: 'pia_vehiculos',
  portal: 'pia_portal_metricas'
};

export async function inspectFirebaseStorageStatus({ refresh = false } = {}) {
  const envInfo = getFirebaseEnvironmentInfo();
  if (!envInfo.configured) {
    return {
      configured: false,
      connected: false,
      ready: false,
      projectId: null,
      firestoreDatabaseId: null,
      counts: {},
      modulesReady: {},
      error: 'Firebase no está configurado en firebase-applet-config.json'
    };
  }

  const now = Date.now();
  if (!refresh && statusCache.data && (now - statusCache.fetchedAt) < STATUS_CACHE_TTL_MS) {
    return statusCache.data;
  }

  const counts = {};
  const modulesReady = {};
  let connected = false;
  let errorMsg = null;

  try {
    const entries = Object.entries(MODULE_PRIMARY_COLLECTIONS);
    const results = await Promise.all(
      entries.map(async ([modKey, colName]) => {
        const docs = await listCollectionDocs(colName, { selectFields: ['docId'], timeoutMs: 5000 });
        return [modKey, colName, docs.length];
      })
    );
    connected = true;
    for (const [modKey, colName, count] of results) {
      counts[colName] = count;
      modulesReady[modKey] = count > 0;
    }
  } catch (err) {
    errorMsg = err?.message || 'No se pudo consultar Firestore.';
    for (const mod of CONFIGURABLE_MODULES) {
      modulesReady[mod.key] = false;
    }
  }

  const ready = connected && Object.values(modulesReady).every(Boolean);
  const payload = {
    configured: true,
    connected,
    ready,
    projectId: envInfo.projectId,
    firestoreDatabaseId: envInfo.firestoreDatabaseId,
    counts,
    modulesReady,
    error: errorMsg
  };
  statusCache = { fetchedAt: now, data: payload };
  return payload;
}

export function isModuleFirebaseReady(firebaseStatus, moduleKey) {
  if (!firebaseStatus?.configured || !firebaseStatus?.connected) return false;
  const canonical = normalizeModuleKey(moduleKey);
  return Boolean(firebaseStatus?.modulesReady?.[canonical]);
}

// ============================================================================
// MAPPERS FIRESTORE DOC <-> JSON OFICIAL (100% compatible con sqlRepository)
// ============================================================================

function mapCanalDocToJson(doc) {
  return {
    id: toInt(doc.id, 0, 1000000, 0),
    institucion: toStr(doc.institucion),
    tipo: normalizeDirectorioSector(doc.tipo),
    canales: toInt(doc.canales, 0, 500, 1),
    correo: toStr(doc.correo),
    telefono: toStr(doc.telefono),
    formulario: toStr(doc.formulario),
    tipocom: toStr(doc.tipocom),
    otro: toStr(doc.otro),
    direccion: toStr(doc.direccion),
    ubicacion: toStr(doc.ubicacion),
    horario: toStr(doc.horario),
    'Protocolo de actuación': toBool(doc.protocolo_actuacion)
  };
}

function mapDirectorioDocToJson(doc, enlacesDocs = []) {
  const sorted = [...enlacesDocs].sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0));
  const enlaces_solicitud = [];
  const enlaces_oficio = [];
  for (const e of sorted) {
    if (e.tipo_enlace === 'solicitud' && e.url) enlaces_solicitud.push(toStr(e.url));
    else if (e.tipo_enlace === 'oficio' && e.url) enlaces_oficio.push(toStr(e.url));
  }
  return {
    id: toInt(doc.id, 0, 1000000, 0),
    nombre_institucion: toStr(doc.nombre_institucion),
    siglas: toStr(doc.siglas),
    sector: normalizeDirectorioSector(doc.sector),
    correo: toStr(doc.correo),
    telefono: toStr(doc.telefono),
    direccion: toStr(doc.direccion),
    horario_atencion: toStr(doc.horario_atencion),
    solicitud_en_linea: toBool(doc.solicitud_en_linea),
    informacion_publica_oficio: toBool(doc.informacion_publica_oficio),
    sitio_web: toStr(doc.sitio_web),
    latitud: Number(doc.latitud) || 0,
    longitud: Number(doc.longitud) || 0,
    ultima_actualizacion: toStr(doc.ultima_actualizacion),
    enlaces_solicitud,
    enlaces_oficio
  };
}

function mapTableroDocToJson(doc) {
  return {
    id: toInt(doc.id, 0, 1000000, 0),
    nombre_institucion: toStr(doc.nombre_institucion),
    siglas: toStr(doc.siglas),
    tipo_dependencia: normalizeDirectorioSector(doc.tipo_dependencia),
    dependencia: toStr(doc.dependencia),
    link_tablero: toStr(doc.link_tablero),
    descripcion: toStr(doc.descripcion),
    fecha_actualizacion: toStr(doc.fecha_actualizacion),
    estado: toStr(doc.estado, 'Disponible')
  };
}

function mapRiesgoInstDocToJson(doc) {
  return {
    id: toInt(doc.id, 0, 1000000, 0),
    siglas: toStr(doc.siglas),
    nombre: toStr(doc.nombre),
    sector: toStr(doc.sector),
    estado: toStr(doc.estado, 'en_proceso'),
    nivel: toStr(doc.nivel, 'Inicial'),
    checks: {
      identificacion: toBool(doc.check_identificacion),
      analisis: toBool(doc.check_analisis),
      presentacion: toBool(doc.check_presentacion)
    },
    buenasPracticas: toBool(doc.buenas_practicas),
    verificacionCGC: toStr(doc.verificacion_cgc),
    fechaActualizacion: toStr(doc.fecha_actualizacion)
  };
}

function mapVehiculoInstDocToJson(doc, critDocs = [], docDocs = []) {
  const criterios = {};
  for (const c of critDocs) {
    if (!c.clave_criterio) continue;
    criterios[c.clave_criterio] = {
      label: toStr(c.label),
      cumple: toBool(c.cumple),
      docUrl: c.doc_url ? toStr(c.doc_url) : null,
      docNombre: toStr(c.doc_nombre)
    };
  }
  const documentosPublicos = [...docDocs]
    .sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0))
    .map(d => ({
      tipo: toStr(d.tipo),
      titulo: toStr(d.titulo),
      url: toStr(d.url)
    }));

  return {
    id: toStr(doc.id || doc.nombre),
    nombre: toStr(doc.nombre),
    siglas: toStr(doc.siglas),
    sector: toStr(doc.sector),
    criterios,
    documentosPublicos
  };
}

function extractVehicleNumericId(doc, fallbackIdx) {
  if (doc.id !== undefined && doc.id !== null && Number.isFinite(Number(doc.id))) {
    return Number(doc.id);
  }
  const m = String(doc.docId || '').match(/^veh_(\d+)(?:_|$)/);
  if (m) return Number(m[1]);
  return fallbackIdx + 1;
}

function mapVehiculoDocToJson(doc, fallbackIdx, sectorByInstDocId = new Map()) {
  const id = extractVehicleNumericId(doc, fallbackIdx);
  const sector = sectorByInstDocId.get(doc.fk_institucion_doc_id) ||
    normalizeDirectorioSector(doc.tipo_inst);
  return {
    id,
    plate: toStr(doc.plate),
    plateType: toStr(doc.plate_type),
    department: toStr(doc.department),
    tipoInst: toStr(doc.tipo_inst),
    sector,
    authorizedUse: toStr(doc.authorized_use),
    brand: toStr(doc.brand),
    model: toStr(doc.model),
    year: doc.year !== null && doc.year !== undefined ? Number(doc.year) : null,
    color: toStr(doc.color),
    status: 'Activo',
    inactiveReason: null,
    lastUpdate: toStr(doc.last_update),
    iscvMoroso: false,
    multas: 0,
    history: []
  };
}

// ============================================================================
// LECTURA DE MÓDULOS Y DOCUMENTOS COMPLETOS EN FIRESTORE
// ============================================================================

async function fetchCanalesRaw() {
  const docs = await listCollectionDocs('pia_canales_integridad');
  return docs.sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
}

async function fetchDirectorioRaw() {
  const [parents, enlaces] = await Promise.all([
    listCollectionDocs('pia_directorio_acceso'),
    listCollectionDocs('pia_directorio_enlaces')
  ]);
  parents.sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
  return { parents, enlaces };
}

async function fetchTablerosRaw() {
  const docs = await listCollectionDocs('pia_tableros_gobierno');
  return docs.sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
}

export async function fetchFullFirebaseRiesgoDocument() {
  const [ciclos, insts, frecuentes] = await Promise.all([
    listCollectionDocs('pia_riesgo_ciclos'),
    listCollectionDocs('pia_riesgo_instituciones'),
    listCollectionDocs('pia_riesgo_frecuentes')
  ]);

  ciclos.sort((a, b) => String(a.anio).localeCompare(String(b.anio)));
  insts.sort((a, b) => {
    const cmp = String(a.anio).localeCompare(String(b.anio));
    return cmp !== 0 ? cmp : ((Number(a.id) || 0) - (Number(b.id) || 0));
  });
  frecuentes.sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0));

  const years = {};
  for (const c of ciclos) {
    years[String(c.anio)] = {
      estadoRecoleccion: toStr(c.estado_recoleccion, 'activo'),
      fechaActualizacion: toStr(c.fecha_actualizacion),
      ribbonStats: Array.isArray(c.ribbon_stats) ? c.ribbon_stats : [],
      instituciones: []
    };
  }
  for (const row of insts) {
    const anio = String(row.anio || '2025');
    if (!years[anio]) {
      years[anio] = {
        estadoRecoleccion: 'activo',
        fechaActualizacion: '',
        ribbonStats: [],
        instituciones: []
      };
    }
    years[anio].instituciones.push(mapRiesgoInstDocToJson(row));
  }

  const riesgosFrecuentes = frecuentes.map(f => ({
    icono: toStr(f.icono),
    texto: toStr(f.texto),
    descripcionBreve: toStr(f.descripcion_breve),
    detalleCompleto: toStr(f.detalle_completo),
    fuente: toStr(f.fuente),
    categoria: toStr(f.categoria)
  }));

  return { years, riesgosFrecuentes };
}

async function fetchVehiculosInstitucionesRaw() {
  const [insts, crits, docs] = await Promise.all([
    listCollectionDocs('pia_vehiculos_instituciones'),
    listCollectionDocs('pia_vehiculos_institucion_criterios'),
    listCollectionDocs('pia_vehiculos_institucion_documentos')
  ]);
  insts.sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es'));
  return { insts, crits, docs };
}

async function fetchVehiculosRaw() {
  const [vehDocs, instDocs] = await Promise.all([
    listCollectionDocs('pia_vehiculos'),
    listCollectionDocs('pia_vehiculos_instituciones')
  ]);
  vehDocs.sort((a, b) => extractVehicleNumericId(a, 0) - extractVehicleNumericId(b, 0));
  return { vehDocs, instDocs };
}

export async function fetchFullFirebaseVehiculosDocument() {
  const [{ insts, crits, docs }, vehDocs] = await Promise.all([
    fetchVehiculosInstitucionesRaw(),
    listCollectionDocs('pia_vehiculos')
  ]);

  const critByFk = new Map();
  for (const c of crits) {
    const key = c.fk_institucion_doc_id || '';
    if (!critByFk.has(key)) critByFk.set(key, []);
    critByFk.get(key).push(c);
  }
  const docByFk = new Map();
  for (const d of docs) {
    const key = d.fk_institucion_doc_id || '';
    if (!docByFk.has(key)) docByFk.set(key, []);
    docByFk.get(key).push(d);
  }
  const sectorByInstDocId = new Map();
  const catalogInstituciones = insts.map(inst => {
    sectorByInstDocId.set(inst.docId, toStr(inst.sector));
    return mapVehiculoInstDocToJson(inst, critByFk.get(inst.docId) || [], docByFk.get(inst.docId) || []);
  });

  vehDocs.sort((a, b) => extractVehicleNumericId(a, 0) - extractVehicleNumericId(b, 0));
  const vehicles = vehDocs.map((v, idx) => mapVehiculoDocToJson(v, idx, sectorByInstDocId));

  return { catalogInstituciones, vehicles };
}

async function fetchPortalRecordsFromFirestore() {
  const docs = await listCollectionDocs('pia_portal_metricas');
  docs.sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
  if (docs.length === 0) {
    return [{
      id: 1,
      oficinasProbidad: 0,
      canalesDenuncia: 0,
      denunciasPenales: 0,
      plataformasActivas: 0
    }];
  }
  const r = docs[0];
  const out = {
    id: toInt(r.id, 1, 1, 1),
    oficinasProbidad: toInt(r.oficinas_probidad, 0, 100000, 0),
    canalesDenuncia: toInt(r.canales_denuncia, 0, 100000, 0),
    denunciasPenales: toInt(r.denuncias_penales, 0, 100000, 0),
    plataformasActivas: toInt(r.plataformas_activas, 0, 1000, 0)
  };
  if (Array.isArray(r.metricas)) {
    out.metricas = r.metricas.map((m, idx) => ({
      id: toInt(m.id ?? idx + 1, 0, 1000, idx + 1),
      clave: toStr(m.clave, `custom_${idx + 1}`, 80),
      valor: toInt(m.valor, 0, 10000000, 0),
      sufijo: toStr(m.sufijo, '', 20),
      titulo: toStr(m.titulo, '', 160),
      descripcion: toStr(m.descripcion, '', 300),
      icono: toStr(m.icono, 'fas fa-chart-line', 100),
      activo: m.activo !== false,
      orden: toInt(m.orden ?? idx + 1, 0, 100, idx + 1)
    }));
  }
  return [out];
}

export async function getFirebaseModuleRecords(moduleName, { bypassCache = false } = {}) {
  const m = String(moduleName || '').trim().toLowerCase();
  const canonical = normalizeModuleKey(m);
  const cacheKey = m === 'vehiculos_instituciones' ? 'vehiculos_instituciones' : canonical;

  const now = Date.now();
  const cached = moduleCache.get(cacheKey);
  if (!bypassCache && cached && (now - cached.fetchedAt) < MODULE_CACHE_TTL_MS) {
    return cached.result;
  }

  let records = [];
  if (m === 'vehiculos_instituciones') {
    const { insts, crits, docs } = await fetchVehiculosInstitucionesRaw();
    const critByFk = new Map();
    for (const c of crits) {
      if (!critByFk.has(c.fk_institucion_doc_id)) critByFk.set(c.fk_institucion_doc_id, []);
      critByFk.get(c.fk_institucion_doc_id).push(c);
    }
    const docByFk = new Map();
    for (const d of docs) {
      if (!docByFk.has(d.fk_institucion_doc_id)) docByFk.set(d.fk_institucion_doc_id, []);
      docByFk.get(d.fk_institucion_doc_id).push(d);
    }
    records = insts.map(inst => mapVehiculoInstDocToJson(inst, critByFk.get(inst.docId) || [], docByFk.get(inst.docId) || []));
  } else if (canonical === 'canales') {
    const raw = await fetchCanalesRaw();
    records = raw.map(mapCanalDocToJson);
  } else if (canonical === 'directorio') {
    const { parents, enlaces } = await fetchDirectorioRaw();
    const enlacesByFk = new Map();
    for (const e of enlaces) {
      if (!enlacesByFk.has(e.fk_directorio_doc_id)) enlacesByFk.set(e.fk_directorio_doc_id, []);
      enlacesByFk.get(e.fk_directorio_doc_id).push(e);
    }
    records = parents.map(p => mapDirectorioDocToJson(p, enlacesByFk.get(p.docId) || []));
  } else if (canonical === 'tableros') {
    const raw = await fetchTablerosRaw();
    records = raw.map(mapTableroDocToJson);
  } else if (canonical === 'riesgo') {
    const full = await fetchFullFirebaseRiesgoDocument();
    const targetYear = full.years?.['2025']
      ? '2025'
      : Object.keys(full.years || {}).sort().pop() || '2025';
    records = full.years?.[targetYear]?.instituciones || [];
  } else if (canonical === 'vehiculos') {
    const { vehDocs, instDocs } = await fetchVehiculosRaw();
    const sectorByInstDocId = new Map();
    for (const inst of instDocs) sectorByInstDocId.set(inst.docId, toStr(inst.sector));
    records = vehDocs.map((v, idx) => mapVehiculoDocToJson(v, idx, sectorByInstDocId));
  } else if (canonical === 'portal') {
    records = await fetchPortalRecordsFromFirestore();
  } else {
    throw new Error(`Módulo Firebase '${moduleName}' no reconocido.`);
  }

  const result = { records, etag: computeDatasetHash(records) };
  moduleCache.set(cacheKey, { fetchedAt: now, result });
  return result;
}

async function assertFirebaseEtagMatches(moduleName, expectedHash) {
  const cleanExpected = cleanEtag(expectedHash);
  if (cleanExpected && cleanExpected !== '*' && /^[a-f0-9]{64}$/i.test(cleanExpected)) {
    const { etag } = await getFirebaseModuleRecords(moduleName, { bypassCache: true });
    if (etag && etag !== cleanExpected) {
      const err = new Error('Conflicto de concurrencia: El registro en Firebase fue modificado por otra persona operadora. Recargue los datos.');
      err.code = 'CONCURRENCY_CONFLICT';
      throw err;
    }
  }
}

// ============================================================================
// OPERACIONES CREATE / UPDATE / DELETE SOBRE COLECCIONES RELACIONALES
// ============================================================================

function buildCanalFirestoreDoc(docId, id, payload) {
  const merged = { ...payload };
  const canalesCount = toInt(computeCanalesCount(merged), 0, 500, 1);
  return {
    docId,
    id: toInt(id, 0, 1000000, 0),
    institucion: toStr(merged.institucion, 'Institución sin nombre', 300) || 'Institución sin nombre',
    tipo: normalizeDirectorioSector(merged.tipo),
    canales: canalesCount,
    correo: toStr(merged.correo, '', 300),
    telefono: toStr(merged.telefono, '', 200),
    formulario: toStr(merged.formulario, '', 700),
    tipocom: toStr(merged.tipocom, '', 250),
    otro: toStr(merged.otro, '', 600),
    direccion: toStr(merged.direccion, '', 600),
    ubicacion: toStr(merged.ubicacion, '', 600),
    horario: toStr(merged.horario, '', 300),
    protocolo_actuacion: toBool(merged['Protocolo de actuación'] ?? merged.protocolo_actuacion)
  };
}

function buildDirectorioFirestoreDoc(docId, id, payload, autoDate) {
  const body = payload || {};
  return {
    docId,
    id: toInt(id, 0, 1000000, 0),
    nombre_institucion: toStr(body.nombre_institucion, 'Institución', 300) || 'Institución',
    siglas: toStr(body.siglas, '', 100),
    sector: normalizeDirectorioSector(body.sector),
    correo: toStr(body.correo, '', 300),
    telefono: toStr(body.telefono, '', 200),
    direccion: toStr(body.direccion, '', 600),
    horario_atencion: toStr(body.horario_atencion, '', 300),
    solicitud_en_linea: toBool(body.solicitud_en_linea),
    informacion_publica_oficio: toBool(body.informacion_publica_oficio),
    sitio_web: toStr(body.sitio_web, '', 600),
    latitud: toNum(body.latitud, -90, 90, 0),
    longitud: toNum(body.longitud, -180, 180, 0),
    ultima_actualizacion: toStr(autoDate || body.ultima_actualizacion, '', 50)
  };
}

function buildDirectorioEnlaceDocs(parentDocId, numericId, enlacesSolicitud = [], enlacesOficio = []) {
  const list = [];
  if (Array.isArray(enlacesSolicitud)) {
    enlacesSolicitud.forEach((item, idx) => {
      const urlStr = typeof item === 'string' ? item : (item?.url || '');
      const url = toStr(urlStr, '', 800).trim();
      if (!url) return;
      list.push({
        docId: toSafeDocId('enlace', `${numericId}_sol_${idx + 1}`, idx),
        fk_directorio_doc_id: parentDocId,
        directorio_id: toInt(numericId, 0, 1000000, 0),
        tipo_enlace: 'solicitud',
        url,
        orden: toInt(idx + 1, 0, 500, idx + 1)
      });
    });
  }
  if (Array.isArray(enlacesOficio)) {
    enlacesOficio.forEach((item, idx) => {
      const urlStr = typeof item === 'string' ? item : (item?.url || '');
      const url = toStr(urlStr, '', 800).trim();
      if (!url) return;
      list.push({
        docId: toSafeDocId('enlace', `${numericId}_of_${idx + 1}`, idx),
        fk_directorio_doc_id: parentDocId,
        directorio_id: toInt(numericId, 0, 1000000, 0),
        tipo_enlace: 'oficio',
        url,
        orden: toInt(idx + 1, 0, 500, idx + 1)
      });
    });
  }
  return list;
}

function buildTableroFirestoreDoc(docId, id, payload, autoDate) {
  const body = payload || {};
  return {
    docId,
    id: toInt(id, 0, 1000000, 0),
    nombre_institucion: toStr(body.nombre_institucion, 'Institución', 300) || 'Institución',
    siglas: toStr(body.siglas, '', 100),
    tipo_dependencia: normalizeDirectorioSector(body.tipo_dependencia || body.sector),
    dependencia: toStr(body.dependencia, '', 350),
    link_tablero: toStr(body.link_tablero, '', 700),
    descripcion: toStr(body.descripcion, '', 2000),
    fecha_actualizacion: toStr(autoDate || body.fecha_actualizacion, '', 50),
    estado: toStr(body.estado, 'Disponible', 80) || 'Disponible'
  };
}

function buildRiesgoInstFirestoreDoc(docId, fkCicloDocId, id, anio, payload) {
  const body = payload || {};
  const checks = body.checks && typeof body.checks === 'object' ? body.checks : {};
  return {
    docId,
    fk_ciclo_doc_id: fkCicloDocId,
    id: toInt(id, 0, 1000000, 0),
    anio: toStr(anio, '2025', 12) || '2025',
    siglas: toStr(body.siglas, '', 100),
    nombre: toStr(body.nombre, 'Institución', 300) || 'Institución',
    sector: toStr(body.sector, '', 160),
    estado: toStr(body.estado, 'en_proceso', 80) || 'en_proceso',
    nivel: toStr(body.nivel, 'Inicial', 100) || 'Inicial',
    check_identificacion: toBool(checks.identificacion ?? body.check_identificacion),
    check_analisis: toBool(checks.analisis ?? body.check_analisis),
    check_presentacion: toBool(checks.presentacion ?? body.check_presentacion),
    buenas_practicas: toBool(body.buenasPracticas ?? body.buenas_practicas),
    verificacion_cgc: toStr(body.verificacionCGC ?? body.verificacion_cgc, '', 300),
    fecha_actualizacion: toStr(body.fechaActualizacion ?? body.fecha_actualizacion, '', 50)
  };
}

function buildVehiculoInstChildDocs(instDocId, rawInstId, criterios = {}, documentosPublicos = []) {
  const critDocs = [];
  if (criterios && typeof criterios === 'object') {
    let idx = 0;
    for (const [clave, c] of Object.entries(criterios)) {
      if (!c || typeof c !== 'object') continue;
      idx += 1;
      const cleanClave = toStr(clave, `criterio_${idx}`, 120) || `criterio_${idx}`;
      critDocs.push({
        docId: toSafeDocId('vcrit', `${instDocId}_${cleanClave}`, idx - 1),
        fk_institucion_doc_id: instDocId,
        institucion_id: toStr(rawInstId, '', 191),
        clave_criterio: cleanClave,
        label: toStr(c.label || cleanClave, cleanClave, 350) || cleanClave,
        cumple: toBool(c.cumple),
        doc_url: toStr(c.docUrl, '', 700),
        doc_nombre: toStr(c.docNombre, '', 350)
      });
    }
  }

  const docDocs = [];
  if (Array.isArray(documentosPublicos)) {
    documentosPublicos.forEach((d, idx) => {
      if (!d || typeof d !== 'object') return;
      docDocs.push({
        docId: toSafeDocId('vdoc', `${instDocId}_${idx + 1}`, idx),
        fk_institucion_doc_id: instDocId,
        institucion_id: toStr(rawInstId, '', 191),
        tipo: toStr(d.tipo, '', 180),
        titulo: toStr(d.titulo || d.tipo, `Documento ${idx + 1}`, 350) || `Documento ${idx + 1}`,
        url: toStr(d.url, '', 700),
        orden: toInt(idx + 1, 0, 500, idx + 1)
      });
    });
  }

  return { critDocs, docDocs };
}

function resolveVehiculoFkDocId(department, instDocs = []) {
  const target = toStr(department, '', 300).trim();
  if (!target) return '';
  const match = instDocs.find(
    inst => String(inst.id || '').trim() === target || String(inst.nombre || '').trim() === target
  );
  return match ? match.docId : '';
}

function buildVehiculoFirestoreDoc(docId, payload, fkDocId) {
  const v = payload || {};
  const currentYear = new Date().getFullYear();
  return {
    docId,
    fk_institucion_doc_id: toStr(fkDocId, '', 128),
    plate: toStr(v.plate, 'SIN-PLACA', 40) || 'SIN-PLACA',
    plate_type: toStr(v.plateType ?? v.plate_type, '', 40),
    department: toStr(v.department || v.institucion, 'Sin especificar', 300) || 'Sin especificar',
    tipo_inst: toStr(v.tipoInst ?? v.tipo_inst, '', 160),
    brand: toStr(v.brand, '', 120),
    model: toStr(v.model, '', 120),
    color: toStr(v.color, '', 80),
    year: toInt(v.year, 1950, 2100, Math.max(1950, Math.min(2100, currentYear))),
    authorized_use: toStr(v.authorizedUse ?? v.authorized_use, '', 300),
    last_update: toStr(v.lastUpdate ?? v.last_update, new Date().toISOString(), 60)
  };
}

function buildPortalFirestoreDoc(payload) {
  const p = payload || {};
  const metricas = Array.isArray(p.metricas)
    ? p.metricas.slice(0, 30).map((m, idx) => ({
        id: toInt(m.id ?? idx + 1, 0, 1000, idx + 1),
        clave: toStr(m.clave, `custom_${idx + 1}`, 80),
        valor: toInt(m.valor, 0, 10000000, 0),
        sufijo: toStr(m.sufijo, '', 20),
        titulo: toStr(m.titulo, `Métrica ${idx + 1}`, 160),
        descripcion: toStr(m.descripcion, '', 300),
        icono: toStr(m.icono, 'fas fa-chart-line', 100),
        activo: m.activo !== false,
        orden: toInt(m.orden ?? idx + 1, 0, 100, idx + 1)
      }))
    : [];
  return {
    docId: 'portal_1',
    id: 1,
    oficinas_probidad: toInt(p.oficinasProbidad, 0, 100000, 0),
    canales_denuncia: toInt(p.canalesDenuncia, 0, 100000, 0),
    denuncias_penales: toInt(p.denunciasPenales, 0, 100000, 0),
    plataformas_activas: toInt(p.plataformasActivas, 0, 1000, 0),
    metricas
  };
}

export async function createFirebaseModuleRecord(moduleName, payload, expectedHash = null, { firebaseIdToken } = {}) {
  await assertFirebaseEtagMatches(moduleName, expectedHash);
  const m = String(moduleName || '').trim().toLowerCase();
  const canonical = normalizeModuleKey(m);
  let createdRecord = null;

  if (canonical === 'canales') {
    const existing = await fetchCanalesRaw();
    const nextId = existing.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
    const docId = toSafeDocId('canal', nextId, existing.length);
    const fsDoc = buildCanalFirestoreDoc(docId, nextId, payload || {});
    await commitFirestoreOperations([buildUpsertWrite('pia_canales_integridad', fsDoc)], firebaseIdToken);
    createdRecord = mapCanalDocToJson(fsDoc);
  } else if (canonical === 'directorio') {
    const { parents } = await fetchDirectorioRaw();
    const nextId = parents.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
    const docId = toSafeDocId('dir', nextId, parents.length);
    const autoDate = new Date().toISOString().split('T')[0];
    const fsDoc = buildDirectorioFirestoreDoc(docId, nextId, payload || {}, autoDate);
    // Padre antes que hijas por validación FK exists() en firestore.rules
    await commitFirestoreOperations([buildUpsertWrite('pia_directorio_acceso', fsDoc)], firebaseIdToken);
    const enlaceDocs = buildDirectorioEnlaceDocs(docId, nextId, payload?.enlaces_solicitud, payload?.enlaces_oficio);
    if (enlaceDocs.length > 0) {
      await commitFirestoreOperations(enlaceDocs.map(e => buildUpsertWrite('pia_directorio_enlaces', e)), firebaseIdToken);
    }
    createdRecord = mapDirectorioDocToJson(fsDoc, enlaceDocs);
  } else if (canonical === 'tableros') {
    const existing = await fetchTablerosRaw();
    const nextId = existing.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
    const docId = toSafeDocId('tab', nextId, existing.length);
    const autoDate = new Date().toISOString().split('T')[0];
    const fsDoc = buildTableroFirestoreDoc(docId, nextId, payload || {}, autoDate);
    await commitFirestoreOperations([buildUpsertWrite('pia_tableros_gobierno', fsDoc)], firebaseIdToken);
    createdRecord = mapTableroDocToJson(fsDoc);
  } else if (canonical === 'riesgo') {
    const anio = toStr(payload?.anio, '2025', 12) || '2025';
    const [ciclos, insts] = await Promise.all([
      listCollectionDocs('pia_riesgo_ciclos'),
      listCollectionDocs('pia_riesgo_instituciones')
    ]);
    let cicloDoc = ciclos.find(c => String(c.anio) === anio);
    if (!cicloDoc) {
      cicloDoc = {
        docId: toSafeDocId('ciclo', anio, ciclos.length),
        anio,
        estado_recoleccion: 'activo',
        fecha_actualizacion: new Date().toISOString().slice(0, 10),
        ribbon_stats: []
      };
      await commitFirestoreOperations([buildUpsertWrite('pia_riesgo_ciclos', cicloDoc)], firebaseIdToken);
    }
    const yearInsts = insts.filter(r => String(r.anio) === anio);
    const nextId = Number(payload?.id) || (yearInsts.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1);
    const docId = toSafeDocId('rinst', `${anio}_${nextId}`, yearInsts.length);
    const fsDoc = buildRiesgoInstFirestoreDoc(docId, cicloDoc.docId, nextId, anio, {
      fechaActualizacion: new Date().toISOString().slice(0, 10),
      ...(payload || {})
    });
    await commitFirestoreOperations([buildUpsertWrite('pia_riesgo_instituciones', fsDoc)], firebaseIdToken);
    createdRecord = mapRiesgoInstDocToJson(fsDoc);
  } else if (m === 'vehiculos_instituciones') {
    const rawInstId = toStr(payload?.id || payload?.nombre, '', 191).trim();
    if (!rawInstId) throw new Error('El identificador o nombre de la institución es obligatorio.');
    const instDocId = toSafeDocId('vinst', rawInstId);
    const fsDoc = {
      docId: instDocId,
      id: rawInstId,
      nombre: toStr(payload?.nombre || rawInstId, rawInstId, 300) || rawInstId,
      siglas: toStr(payload?.siglas, '', 100),
      sector: toStr(payload?.sector, '', 160)
    };
    await commitFirestoreOperations([buildUpsertWrite('pia_vehiculos_instituciones', fsDoc)], firebaseIdToken);
    const { critDocs, docDocs } = buildVehiculoInstChildDocs(instDocId, rawInstId, payload?.criterios, payload?.documentosPublicos);
    const childWrites = [
      ...critDocs.map(c => buildUpsertWrite('pia_vehiculos_institucion_criterios', c)),
      ...docDocs.map(d => buildUpsertWrite('pia_vehiculos_institucion_documentos', d))
    ];
    if (childWrites.length > 0) {
      await commitFirestoreOperations(childWrites, firebaseIdToken);
    }
    createdRecord = mapVehiculoInstDocToJson(fsDoc, critDocs, docDocs);
  } else if (canonical === 'vehiculos') {
    const { vehDocs, instDocs } = await fetchVehiculosRaw();
    const nextId = vehDocs.reduce((max, r, idx) => Math.max(max, extractVehicleNumericId(r, idx)), 0) + 1;
    const plateClean = toStr(payload?.plate || `VEH_${nextId}`, `VEH_${nextId}`, 40);
    const docId = toSafeDocId('veh', `${nextId}_${plateClean}`, vehDocs.length);
    const fkDocId = resolveVehiculoFkDocId(payload?.department || payload?.institucion, instDocs);
    const fsDoc = buildVehiculoFirestoreDoc(docId, payload || {}, fkDocId);
    await commitFirestoreOperations([buildUpsertWrite('pia_vehiculos', fsDoc)], firebaseIdToken);
    const sectorByInstDocId = new Map(instDocs.map(inst => [inst.docId, toStr(inst.sector)]));
    createdRecord = mapVehiculoDocToJson(fsDoc, nextId - 1, sectorByInstDocId);
  } else if (canonical === 'portal') {
    const fsDoc = buildPortalFirestoreDoc(payload || {});
    await commitFirestoreOperations([buildUpsertWrite('pia_portal_metricas', fsDoc)], firebaseIdToken);
    const records = await fetchPortalRecordsFromFirestore();
    createdRecord = records[0];
  } else {
    throw new Error(`Módulo Firebase '${moduleName}' no soportado para creación.`);
  }

  invalidateFirebaseCache(moduleName);
  const { etag } = await getFirebaseModuleRecords(moduleName, { bypassCache: true });
  return { record: createdRecord, newHash: etag };
}

export async function updateFirebaseModuleRecord(moduleName, id, payload, expectedHash = null, { firebaseIdToken } = {}) {
  await assertFirebaseEtagMatches(moduleName, expectedHash);
  const m = String(moduleName || '').trim().toLowerCase();
  const canonical = normalizeModuleKey(m);
  let updatedRecord = null;

  if (canonical === 'canales') {
    const numId = toInt(id, 0, 1000000, -1);
    const rows = await fetchCanalesRaw();
    const existing = rows.find(r => Number(r.id) === numId);
    if (!existing) return null;
    const merged = { ...mapCanalDocToJson(existing), ...(payload || {}), id: numId };
    const fsDoc = buildCanalFirestoreDoc(existing.docId, numId, merged);
    await commitFirestoreOperations([buildUpsertWrite('pia_canales_integridad', fsDoc)], firebaseIdToken);
    updatedRecord = mapCanalDocToJson(fsDoc);
  } else if (canonical === 'directorio') {
    const numId = toInt(id, 0, 1000000, -1);
    const { parents, enlaces } = await fetchDirectorioRaw();
    const existing = parents.find(r => Number(r.id) === numId);
    if (!existing) return null;
    const oldEnlaces = enlaces.filter(e => e.fk_directorio_doc_id === existing.docId);
    const merged = { ...mapDirectorioDocToJson(existing, oldEnlaces), ...(payload || {}), id: numId };
    const autoDate = new Date().toISOString().split('T')[0];
    const fsDoc = buildDirectorioFirestoreDoc(existing.docId, numId, merged, autoDate);
    const newEnlaces = buildDirectorioEnlaceDocs(existing.docId, numId, merged.enlaces_solicitud, merged.enlaces_oficio);
    const writes = [
      buildUpsertWrite('pia_directorio_acceso', fsDoc),
      ...oldEnlaces.map(e => buildDeleteWrite('pia_directorio_enlaces', e.docId)),
      ...newEnlaces.map(e => buildUpsertWrite('pia_directorio_enlaces', e))
    ];
    await commitFirestoreOperations(writes, firebaseIdToken);
    updatedRecord = mapDirectorioDocToJson(fsDoc, newEnlaces);
  } else if (canonical === 'tableros') {
    const numId = toInt(id, 0, 1000000, -1);
    const rows = await fetchTablerosRaw();
    const existing = rows.find(r => Number(r.id) === numId);
    if (!existing) return null;
    const merged = { ...mapTableroDocToJson(existing), ...(payload || {}), id: numId };
    const autoDate = new Date().toISOString().split('T')[0];
    const fsDoc = buildTableroFirestoreDoc(existing.docId, numId, merged, autoDate);
    await commitFirestoreOperations([buildUpsertWrite('pia_tableros_gobierno', fsDoc)], firebaseIdToken);
    updatedRecord = mapTableroDocToJson(fsDoc);
  } else if (canonical === 'riesgo') {
    const numId = toInt(id, 0, 1000000, -1);
    const anio = toStr(payload?.anio, '2025', 12) || '2025';
    const insts = await listCollectionDocs('pia_riesgo_instituciones');
    const existing = insts.find(r => String(r.anio) === anio && Number(r.id) === numId);
    if (!existing) return null;
    const current = mapRiesgoInstDocToJson(existing);
    const merged = {
      ...current,
      ...(payload || {}),
      id: numId,
      checks: { ...current.checks, ...(payload?.checks || {}) }
    };
    // Inmutable fk_ciclo_doc_id en update según firestore.rules
    const fsDoc = buildRiesgoInstFirestoreDoc(existing.docId, existing.fk_ciclo_doc_id, numId, existing.anio, merged);
    await commitFirestoreOperations([buildUpsertWrite('pia_riesgo_instituciones', fsDoc)], firebaseIdToken);
    updatedRecord = mapRiesgoInstDocToJson(fsDoc);
  } else if (m === 'vehiculos_instituciones') {
    const strId = String(id || '').trim();
    const { insts, crits, docs } = await fetchVehiculosInstitucionesRaw();
    const existing = insts.find(r => String(r.id) === strId || String(r.nombre) === strId);
    if (!existing) return null;
    const oldCrits = crits.filter(c => c.fk_institucion_doc_id === existing.docId);
    const oldDocs = docs.filter(d => d.fk_institucion_doc_id === existing.docId);
    const current = mapVehiculoInstDocToJson(existing, oldCrits, oldDocs);
    const merged = { ...current, ...(payload || {}), id: existing.id };
    const fsDoc = {
      docId: existing.docId,
      id: toStr(existing.id, existing.docId, 191),
      nombre: toStr(merged.nombre, existing.nombre, 300) || existing.nombre,
      siglas: toStr(merged.siglas, '', 100),
      sector: toStr(merged.sector, '', 160)
    };
    const writes = [buildUpsertWrite('pia_vehiculos_instituciones', fsDoc)];
    let finalCrits = oldCrits;
    let finalDocs = oldDocs;
    if (payload?.criterios !== undefined || payload?.documentosPublicos !== undefined) {
      const built = buildVehiculoInstChildDocs(existing.docId, existing.id, merged.criterios, merged.documentosPublicos);
      finalCrits = built.critDocs;
      finalDocs = built.docDocs;
      writes.push(...oldCrits.map(c => buildDeleteWrite('pia_vehiculos_institucion_criterios', c.docId)));
      writes.push(...oldDocs.map(d => buildDeleteWrite('pia_vehiculos_institucion_documentos', d.docId)));
      writes.push(...finalCrits.map(c => buildUpsertWrite('pia_vehiculos_institucion_criterios', c)));
      writes.push(...finalDocs.map(d => buildUpsertWrite('pia_vehiculos_institucion_documentos', d)));
    }
    await commitFirestoreOperations(writes, firebaseIdToken);
    updatedRecord = mapVehiculoInstDocToJson(fsDoc, finalCrits, finalDocs);
  } else if (canonical === 'vehiculos') {
    const numId = toInt(id, 0, 1000000, -1);
    const { vehDocs, instDocs } = await fetchVehiculosRaw();
    const sectorByInstDocId = new Map(instDocs.map(inst => [inst.docId, toStr(inst.sector)]));
    const idx = vehDocs.findIndex((r, i) => extractVehicleNumericId(r, i) === numId);
    if (idx === -1) return null;
    const existing = vehDocs[idx];
    const current = mapVehiculoDocToJson(existing, idx, sectorByInstDocId);
    const merged = { ...current, ...(payload || {}), id: numId };
    const fkDocId = (payload?.department !== undefined)
      ? resolveVehiculoFkDocId(merged.department, instDocs)
      : toStr(existing.fk_institucion_doc_id, '', 128);
    const fsDoc = buildVehiculoFirestoreDoc(existing.docId, merged, fkDocId);
    await commitFirestoreOperations([buildUpsertWrite('pia_vehiculos', fsDoc)], firebaseIdToken);
    updatedRecord = mapVehiculoDocToJson(fsDoc, idx, sectorByInstDocId);
  } else if (canonical === 'portal') {
    const currentList = await fetchPortalRecordsFromFirestore();
    const current = currentList[0] || {};
    const merged = { ...current, ...(payload || {}), id: 1 };
    const fsDoc = buildPortalFirestoreDoc(merged);
    await commitFirestoreOperations([buildUpsertWrite('pia_portal_metricas', fsDoc)], firebaseIdToken);
    const rows = await fetchPortalRecordsFromFirestore();
    updatedRecord = rows[0];
  } else {
    return null;
  }

  if (!updatedRecord) return null;
  invalidateFirebaseCache(moduleName);
  const { etag } = await getFirebaseModuleRecords(moduleName, { bypassCache: true });
  return { record: updatedRecord, newHash: etag };
}

export async function deleteFirebaseModuleRecord(moduleName, id, expectedHash = null, { firebaseIdToken } = {}) {
  await assertFirebaseEtagMatches(moduleName, expectedHash);
  const m = String(moduleName || '').trim().toLowerCase();
  const canonical = normalizeModuleKey(m);
  let writes = [];

  if (canonical === 'canales') {
    const numId = toInt(id, 0, 1000000, -1);
    const rows = await fetchCanalesRaw();
    const existing = rows.find(r => Number(r.id) === numId);
    if (!existing) return null;
    writes = [buildDeleteWrite('pia_canales_integridad', existing.docId)];
  } else if (canonical === 'directorio') {
    const numId = toInt(id, 0, 1000000, -1);
    const { parents, enlaces } = await fetchDirectorioRaw();
    const existing = parents.find(r => Number(r.id) === numId);
    if (!existing) return null;
    const childEnlaces = enlaces.filter(e => e.fk_directorio_doc_id === existing.docId);
    writes = [
      ...childEnlaces.map(e => buildDeleteWrite('pia_directorio_enlaces', e.docId)),
      buildDeleteWrite('pia_directorio_acceso', existing.docId)
    ];
  } else if (canonical === 'tableros') {
    const numId = toInt(id, 0, 1000000, -1);
    const rows = await fetchTablerosRaw();
    const existing = rows.find(r => Number(r.id) === numId);
    if (!existing) return null;
    writes = [buildDeleteWrite('pia_tableros_gobierno', existing.docId)];
  } else if (canonical === 'riesgo') {
    const numId = toInt(id, 0, 1000000, -1);
    const insts = await listCollectionDocs('pia_riesgo_instituciones');
    const existing = insts.find(r => String(r.anio) === '2025' && Number(r.id) === numId) ||
      insts.find(r => Number(r.id) === numId);
    if (!existing) return null;
    writes = [buildDeleteWrite('pia_riesgo_instituciones', existing.docId)];
  } else if (m === 'vehiculos_instituciones') {
    const strId = String(id || '').trim();
    const { insts, crits, docs } = await fetchVehiculosInstitucionesRaw();
    const existing = insts.find(r => String(r.id) === strId || String(r.nombre) === strId);
    if (!existing) return null;
    const childCrits = crits.filter(c => c.fk_institucion_doc_id === existing.docId);
    const childDocs = docs.filter(d => d.fk_institucion_doc_id === existing.docId);
    writes = [
      ...childCrits.map(c => buildDeleteWrite('pia_vehiculos_institucion_criterios', c.docId)),
      ...childDocs.map(d => buildDeleteWrite('pia_vehiculos_institucion_documentos', d.docId)),
      buildDeleteWrite('pia_vehiculos_instituciones', existing.docId)
    ];
  } else if (canonical === 'vehiculos') {
    const numId = toInt(id, 0, 1000000, -1);
    const { vehDocs } = await fetchVehiculosRaw();
    const existing = vehDocs.find((r, i) => extractVehicleNumericId(r, i) === numId);
    if (!existing) return null;
    writes = [buildDeleteWrite('pia_vehiculos', existing.docId)];
  } else {
    return null;
  }

  await commitFirestoreOperations(writes, firebaseIdToken);
  invalidateFirebaseCache(moduleName);
  const { etag } = await getFirebaseModuleRecords(moduleName, { bypassCache: true });
  return { deleted: true, newHash: etag };
}
