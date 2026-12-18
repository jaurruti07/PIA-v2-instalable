// admin/js/firebase-firestore.js
// Cliente Firestore (Cloud Sync) del Panel Administrativo PIA
// Implementa validación de conexión, manejo estructurado de errores y sincronización Producción <-> Preview.

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  collection,
  query,
  where,
  limit,
  getDocs,
  getDocFromServer,
  setDoc,
  writeBatch,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  getFirebaseConfig,
  initFirebaseAuth,
  signInWithGooglePopup,
  ALLOWED_ADMIN_EMAILS,
  ALLOWED_CLOUD_SYNC_EMAILS
} from "./auth.js";

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write'
};

export const TEXT_DOC_IDS = ['portal', 'directorio', 'tableros', 'canales', 'riesgo'];
export const MULTILINGUAL_DOC_IDS = ['portal', 'canales', 'i18n'];
export const DATA_DOC_IDS = ['canales', 'directorio', 'tableros', 'riesgo', 'portal', 'vehiculos', 'ui_config', 'canales_settings', 'pages_visibility', 'chatbot_knowledge', 'chatbot_settings'];

let firestoreDbInstance = null;
let firebaseAuthRef = null;
let activeFirebaseConfig = null;
let connectionTested = false;
let connectionPromise = null;

function buildAuthInfo() {
  const user = firebaseAuthRef?.currentUser || null;
  return {
    userId: user?.uid ?? null,
    email: user?.email ?? null,
    emailVerified: user?.emailVerified ?? null,
    isAnonymous: user?.isAnonymous ?? null,
    tenantId: user?.tenantId ?? null,
    providerInfo: Array.isArray(user?.providerData)
      ? user.providerData.map(provider => ({
          providerId: provider.providerId ?? null,
          email: provider.email ?? null
        }))
      : []
  };
}

export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: buildAuthInfo(),
    operationType,
    path: path ?? null
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(db) {
  if (connectionTested) return;
  if (connectionPromise) return connectionPromise;
  connectionPromise = (async () => {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
    } catch (error) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.error('Please check your Firebase configuration.');
      }
    } finally {
      connectionTested = true;
    }
  })();
  return connectionPromise;
}

export async function ensureFirestore() {
  if (firestoreDbInstance) {
    return { db: firestoreDbInstance, auth: firebaseAuthRef, config: activeFirebaseConfig };
  }

  const config = await getFirebaseConfig();
  if (!config || !config.apiKey || !config.projectId) {
    throw new Error('Configuración de Firebase incompleta.');
  }
  if (!config.firestoreDatabaseId) {
    throw new Error('Falta firestoreDatabaseId en la configuración de Firebase.');
  }

  let app = getApps().length > 0 ? getApp() : null;
  if (!app) {
    app = initializeApp({
      projectId: config.projectId,
      apiKey: config.apiKey,
      authDomain: config.authDomain,
      appId: config.appId,
      storageBucket: config.storageBucket
    });
  }

  activeFirebaseConfig = {
    projectId: config.projectId,
    firestoreDatabaseId: config.firestoreDatabaseId
  };
  firebaseAuthRef = (await initFirebaseAuth()) || getAuth(app);
  firestoreDbInstance = getFirestore(app, config.firestoreDatabaseId);
  await testConnection(firestoreDbInstance);

  return { db: firestoreDbInstance, auth: firebaseAuthRef, config: activeFirebaseConfig };
}

export async function getCloudSyncAuthState() {
  try {
    const { auth } = await ensureFirestore();
    await new Promise(resolve => {
      if (!auth || typeof auth.authStateReady === 'function') {
        if (auth && typeof auth.authStateReady === 'function') {
          auth.authStateReady().then(resolve).catch(resolve);
          return;
        }
      }
      const unsub = onAuthStateChanged(auth, () => {
        unsub();
        resolve();
      });
      setTimeout(() => {
        try { unsub(); } catch (_) {}
        resolve();
      }, 600);
    });

    const user = auth?.currentUser || null;
    const email = (user?.email || '').toLowerCase();
    const isAuthorizedOperator = Boolean(
      user &&
      user.emailVerified === true &&
      (ALLOWED_CLOUD_SYNC_EMAILS || ALLOWED_ADMIN_EMAILS).includes(email)
    );

    return {
      ready: true,
      signedIn: Boolean(user),
      uid: user?.uid || null,
      email: user?.email || null,
      emailVerified: Boolean(user?.emailVerified),
      isAuthorizedOperator
    };
  } catch (err) {
    return {
      ready: false,
      signedIn: false,
      uid: null,
      email: null,
      emailVerified: false,
      isAuthorizedOperator: false,
      error: err?.message || 'Firebase no disponible'
    };
  }
}

export async function connectGoogleForCloudSync() {
  const result = await signInWithGooglePopup();
  await ensureFirestore();
  return result;
}

export async function getFirebaseIdToken(forceRefresh = false) {
  try {
    const { auth } = await ensureFirestore();
    if (!auth) return null;
    if (typeof auth.authStateReady === 'function') {
      await auth.authStateReady().catch(() => {});
    }
    const user = auth.currentUser;
    if (!user || typeof user.getIdToken !== 'function') return null;
    return await user.getIdToken(Boolean(forceRefresh));
  } catch (_) {
    return null;
  }
}

if (typeof window !== 'undefined') {
  window.__piaGetFirebaseIdToken = getFirebaseIdToken;
}

export function detectEnvironmentTag() {
  try {
    const host = (window.location?.hostname || '').toLowerCase();
    if (host.startsWith('ais-pre-')) return 'production';
    if (host.startsWith('ais-dev-')) return 'preview';
    if (host === 'localhost' || host === '127.0.0.1') return 'local';
  } catch (_) {}
  return 'preview';
}

export async function fetchPublishedTextsFromCloud(docId) {
  if (!TEXT_DOC_IDS.includes(docId)) {
    throw new Error(`Documento de textos no válido: ${docId}`);
  }
  const { db } = await ensureFirestore();
  const docPath = `published_texts/${docId}`;
  try {
    const snap = await getDocFromServer(doc(db, 'published_texts', docId));
    if (!snap.exists()) {
      return { exists: false, docId, overrides: {}, modifiedCount: 0, clientUpdatedAtIso: null };
    }
    const data = snap.data() || {};
    const rawOverrides = (data.overrides && typeof data.overrides === 'object' && !Array.isArray(data.overrides))
      ? data.overrides
      : {};
    const cleanOverrides = {};
    for (const [k, v] of Object.entries(rawOverrides)) {
      if (typeof k === 'string' && typeof v === 'string') {
        cleanOverrides[k] = v;
      }
    }
    const iso = typeof data.clientUpdatedAtIso === 'string'
      ? data.clientUpdatedAtIso
      : (data.updatedAt && typeof data.updatedAt.toDate === 'function' ? data.updatedAt.toDate().toISOString() : null);

    return {
      exists: true,
      docId,
      overrides: cleanOverrides,
      modifiedCount: Object.keys(cleanOverrides).length,
      clientUpdatedAtIso: iso
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function fetchAllPublishedTextsFromCloud() {
  const results = {};
  for (const id of TEXT_DOC_IDS) {
    results[id] = await fetchPublishedTextsFromCloud(id);
  }
  return results;
}

function sanitizeOverridesForFirestore(overrides) {
  const clean = {};
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) return clean;
  const entries = Object.entries(overrides).slice(0, 200);
  for (const [k, v] of entries) {
    if (typeof k === 'string' && k.length > 0 && k.length <= 120 && typeof v === 'string') {
      clean[k] = v;
    }
  }
  return clean;
}

export async function pushPublishedTextsToCloud(docId, overrides, clientUpdatedAtIso = null, allModulesBundle = null) {
  if (!TEXT_DOC_IDS.includes(docId)) {
    throw new Error(`Documento de textos no válido: ${docId}`);
  }
  const authState = await getCloudSyncAuthState();
  if (!authState.isAuthorizedOperator) {
    return {
      synced: false,
      reason: 'AUTH_REQUIRED',
      authState
    };
  }

  const { db, auth } = await ensureFirestore();
  const cleanOverrides = sanitizeOverridesForFirestore(overrides);
  const nowIso = (typeof clientUpdatedAtIso === 'string' && clientUpdatedAtIso.length >= 10 && clientUpdatedAtIso.length <= 40)
    ? clientUpdatedAtIso
    : new Date().toISOString();

  // Documento público sin PII (estrictamente validado contra firestore.rules)
  const publishedPayload = {
    docId,
    overrides: cleanOverrides,
    modifiedCount: Object.keys(cleanOverrides).length,
    schemaVersion: 1,
    updatedAt: serverTimestamp(),
    clientUpdatedAtIso: nowIso
  };

  const docPath = `published_texts/${docId}`;
  try {
    await setDoc(doc(db, 'published_texts', docId), publishedPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }

  // Respaldo privado multi-módulo con atribución del operador autorizado (cuando se provee el bundle)
  if (allModulesBundle && typeof allModulesBundle === 'object' && Object.keys(allModulesBundle).length > 0) {
    const user = auth?.currentUser;
    const modulesMap = {};
    for (const id of TEXT_DOC_IDS) {
      const m = allModulesBundle[id];
      if (m && typeof m === 'object') {
        const modOverrides = sanitizeOverridesForFirestore(m.overrides || {});
        modulesMap[id] = {
          overrides: modOverrides,
          modifiedCount: Object.keys(modOverrides).length,
          updatedAt: typeof m.updatedAt === 'string' ? m.updatedAt : nowIso
        };
      }
    }
    if (Object.keys(modulesMap).length > 0 && user?.email && user?.uid) {
      const snapPath = 'admin_text_snapshots/latest_bundle';
      try {
        await setDoc(doc(db, 'admin_text_snapshots', 'latest_bundle'), {
          snapshotId: 'latest_bundle',
          updatedBy: String(user.email).toLowerCase(),
          updatedByUid: String(user.uid),
          updatedAt: serverTimestamp(),
          clientUpdatedAtIso: nowIso,
          sourceEnv: detectEnvironmentTag(),
          modules: modulesMap
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, snapPath);
      }
    }
  }

  return {
    synced: true,
    docId,
    modifiedCount: Object.keys(cleanOverrides).length,
    clientUpdatedAtIso: nowIso
  };
}

export function sanitizeForFirestore(val) {
  if (val === undefined) return null;
  if (val === null || typeof val === 'boolean' || typeof val === 'string') return val;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (Array.isArray(val)) {
    return val.map(item => {
      if (Array.isArray(item)) {
        // Firestore no permite arreglos anidados directos
        return item.map(sub => sanitizeForFirestore(sub)).join(', ');
      }
      return sanitizeForFirestore(item);
    });
  }
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (!k || k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (v === undefined) continue;
      out[String(k)] = sanitizeForFirestore(v);
    }
    return out;
  }
  return String(val);
}

export async function fetchPublishedMultilingualFromCloud(section) {
  if (!MULTILINGUAL_DOC_IDS.includes(section)) {
    throw new Error(`Sección multilingüe no válida: ${section}`);
  }
  const { db } = await ensureFirestore();
  const docPath = `published_multilingual/${section}`;
  try {
    const snap = await getDocFromServer(doc(db, 'published_multilingual', section));
    if (!snap.exists()) {
      return { exists: false, docId: section, data: {}, langCount: 0, clientUpdatedAtIso: null };
    }
    const raw = snap.data() || {};
    const iso = typeof raw.clientUpdatedAtIso === 'string'
      ? raw.clientUpdatedAtIso
      : (raw.updatedAt && typeof raw.updatedAt.toDate === 'function' ? raw.updatedAt.toDate().toISOString() : null);
    return {
      exists: true,
      docId: section,
      data: (raw.data && typeof raw.data === 'object') ? raw.data : {},
      langCount: Number(raw.langCount || 0),
      clientUpdatedAtIso: iso
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function pushMultilingualToCloud(section, sectionData, clientUpdatedAtIso = null) {
  if (!MULTILINGUAL_DOC_IDS.includes(section)) {
    throw new Error(`Sección multilingüe no válida: ${section}`);
  }
  const authState = await getCloudSyncAuthState();
  if (!authState.isAuthorizedOperator) {
    return { synced: false, reason: 'AUTH_REQUIRED', authState };
  }

  const { db } = await ensureFirestore();
  const cleanData = sanitizeForFirestore(sectionData || {});
  const langCount = Math.min(16, Object.keys(cleanData).length);
  const nowIso = (typeof clientUpdatedAtIso === 'string' && clientUpdatedAtIso.length >= 10 && clientUpdatedAtIso.length <= 40)
    ? clientUpdatedAtIso
    : new Date().toISOString();

  const payload = {
    docId: section,
    data: cleanData,
    langCount,
    schemaVersion: 1,
    updatedAt: serverTimestamp(),
    clientUpdatedAtIso: nowIso
  };

  const docPath = `published_multilingual/${section}`;
  try {
    await setDoc(doc(db, 'published_multilingual', section), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }

  return {
    synced: true,
    docId: section,
    langCount,
    clientUpdatedAtIso: nowIso
  };
}

export async function fetchPublishedDataFromCloud(docId) {
  if (!DATA_DOC_IDS.includes(docId)) {
    throw new Error(`Documento de datos no válido: ${docId}`);
  }
  const { db } = await ensureFirestore();
  const docPath = `published_data/${docId}`;
  try {
    const snap = await getDocFromServer(doc(db, 'published_data', docId));
    if (!snap.exists()) {
      return { exists: false, docId, data: null, itemCount: 0, clientUpdatedAtIso: null };
    }
    const raw = snap.data() || {};
    const iso = typeof raw.clientUpdatedAtIso === 'string'
      ? raw.clientUpdatedAtIso
      : (raw.updatedAt && typeof raw.updatedAt.toDate === 'function' ? raw.updatedAt.toDate().toISOString() : null);
    return {
      exists: true,
      docId,
      data: raw.data || null,
      itemCount: Number(raw.itemCount || 0),
      clientUpdatedAtIso: iso
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function pushModuleDataToCloud(docId, wrappedData, itemCount = 0, clientUpdatedAtIso = null) {
  if (!DATA_DOC_IDS.includes(docId)) {
    throw new Error(`Documento de datos no válido: ${docId}`);
  }
  const authState = await getCloudSyncAuthState();
  if (!authState.isAuthorizedOperator) {
    return { synced: false, reason: 'AUTH_REQUIRED', authState };
  }

  const { db } = await ensureFirestore();
  let mapData;
  if (Array.isArray(wrappedData)) {
    mapData = { items: sanitizeForFirestore(wrappedData) };
  } else if (wrappedData && typeof wrappedData === 'object' && (wrappedData.items !== undefined || wrappedData.doc !== undefined)) {
    mapData = sanitizeForFirestore(wrappedData);
  } else {
    mapData = { doc: sanitizeForFirestore(wrappedData || {}) };
  }

  const safeCount = Math.max(0, Math.min(5000, Number(itemCount) || 0));
  const nowIso = (typeof clientUpdatedAtIso === 'string' && clientUpdatedAtIso.length >= 10 && clientUpdatedAtIso.length <= 40)
    ? clientUpdatedAtIso
    : new Date().toISOString();

  const payload = {
    docId,
    data: mapData,
    itemCount: safeCount,
    schemaVersion: 1,
    updatedAt: serverTimestamp(),
    clientUpdatedAtIso: nowIso
  };

  const docPath = `published_data/${docId}`;
  try {
    await setDoc(doc(db, 'published_data', docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }

  return {
    synced: true,
    docId,
    itemCount: safeCount,
    clientUpdatedAtIso: nowIso
  };
}

// ============================================================================
// BASE DE DATOS RELACIONAL EN FIRESTORE (28 COLECCIONES)
// Nota: Se activan desde Admin → Almacenamiento de BD (Solo Firebase o Híbrido).
// ============================================================================

export const RELATIONAL_TABLES_SPEC = [
  { name: 'pia_canales_integridad', phase: 1, role: 'Principal', fk: '—', module: 'Canales por la Integridad' },
  { name: 'pia_directorio_acceso', phase: 1, role: 'Padre (1:N)', fk: '—', module: 'Directorio Acceso al Ejecutivo' },
  { name: 'pia_tableros_gobierno', phase: 1, role: 'Principal', fk: '—', module: 'Tu Gobierno en Números' },
  { name: 'pia_riesgo_ciclos', phase: 1, role: 'Padre (1:N)', fk: '—', module: 'Riesgo en la Mira' },
  { name: 'pia_riesgo_frecuentes', phase: 1, role: 'Catálogo', fk: '—', module: 'Riesgo en la Mira' },
  { name: 'pia_vehiculos_instituciones', phase: 1, role: 'Padre (1:N)', fk: '—', module: 'Transparencia Vehicular' },
  { name: 'pia_portal_metricas', phase: 1, role: 'Configuración', fk: '—', module: 'Portal Principal' },
  { name: 'pia_pages_visibility', phase: 1, role: 'Configuración', fk: '—', module: 'Visibilidad de Páginas' },
  { name: 'pia_canales_config', phase: 1, role: 'Configuración', fk: '—', module: 'Banderas Canales CNC' },
  { name: 'pia_modules_ui_kpis', phase: 1, role: 'Configuración UI', fk: '—', module: 'KPIs Dinámicos UI' },
  { name: 'pia_modules_ui_backgrounds', phase: 1, role: 'Configuración UI', fk: '—', module: 'Fondos Hero UI' },
  { name: 'pia_modules_ui_section_images', phase: 1, role: 'Configuración UI', fk: '—', module: 'Imágenes de Sección' },
  { name: 'pia_ui_media_assets', phase: 1, role: 'Multimedia', fk: '—', module: 'Metadatos de Recursos UI' },
  { name: 'pia_site_texts', phase: 1, role: 'Contenidos', fk: '—', module: 'Textos Estáticos Editables' },
  { name: 'pia_multilingual_guide', phase: 1, role: 'Contenidos', fk: '—', module: 'Guía Multilingüe Maya/i18n' },
  { name: 'pia_chatbot_knowledge', phase: 1, role: 'IA / RAG', fk: '—', module: 'Base Conocimiento Lupita' },
  { name: 'pia_chatbot_settings', phase: 1, role: 'IA / Config', fk: '—', module: 'Parámetros IA Lupita' },
  { name: 'pia_chatbot_conversations', phase: 1, role: 'IA / Historial', fk: '—', module: 'Conversaciones Lupita' },
  { name: 'pia_users_roles', phase: 1, role: 'Seguridad RBAC', fk: '—', module: 'Roles RBAC (Sin contraseñas)' },
  { name: 'pia_audit_logs', phase: 1, role: 'Auditoría (Inmutable)', fk: '—', module: 'Bitácora de Auditoría' },
  { name: 'pia_page_visits', phase: 1, role: 'Padre (1:N)', fk: '—', module: 'Analítica Visitas por Ruta' },
  { name: 'pia_storage_migrations', phase: 1, role: 'Migraciones', fk: '—', module: 'Bitácora de Migraciones' },
  { name: 'pia_directorio_enlaces', phase: 2, role: 'Hija (FK)', fk: 'fk_directorio_doc_id → pia_directorio_acceso', module: 'Enlaces de Directorio' },
  { name: 'pia_riesgo_instituciones', phase: 2, role: 'Hija (FK)', fk: 'fk_ciclo_doc_id → pia_riesgo_ciclos', module: 'Instituciones Riesgo' },
  { name: 'pia_vehiculos_institucion_criterios', phase: 2, role: 'Hija (FK)', fk: 'fk_institucion_doc_id → pia_vehiculos_instituciones', module: 'Criterios Vehiculares' },
  { name: 'pia_vehiculos_institucion_documentos', phase: 2, role: 'Hija (FK)', fk: 'fk_institucion_doc_id → pia_vehiculos_instituciones', module: 'Documentos Vehiculares' },
  { name: 'pia_vehiculos', phase: 2, role: 'Hija (FK opcional)', fk: 'fk_institucion_doc_id → pia_vehiculos_instituciones', module: 'Parque Vehicular Activo' },
  { name: 'pia_page_visit_events', phase: 2, role: 'Hija (FK)', fk: 'fk_visit_page_doc_id → pia_page_visits', module: 'Eventos de Visitas' }
];

const PHASE2_CORE_TABLES = [
  'pia_directorio_enlaces',
  'pia_riesgo_instituciones',
  'pia_vehiculos_institucion_criterios',
  'pia_vehiculos_institucion_documentos',
  'pia_vehiculos'
];

function extractMigrationTimestampIso(relMigrationDoc) {
  if (!relMigrationDoc) return null;
  try {
    if (typeof relMigrationDoc.updatedAt?.toDate === 'function') {
      return relMigrationDoc.updatedAt.toDate().toISOString();
    }
  } catch (_) {}
  const match = String(relMigrationDoc.docId || '').match(/mig_fb_rel_(\d{10,15})/);
  if (match) {
    const ms = Number(match[1]);
    if (Number.isFinite(ms) && ms > 0) return new Date(ms).toISOString();
  }
  return null;
}

function buildRelationalStatus({ config, countsOrExists, relMigrationDoc }) {
  const projectId = config?.projectId || 'pia-portal-integridad';
  const firestoreDatabaseId = config?.firestoreDatabaseId || '(default)';
  const environmentKey = `${projectId}/${firestoreDatabaseId}`;
  const populatedCount = RELATIONAL_TABLES_SPEC.filter(
    spec => Number(countsOrExists?.[spec.name] || 0) > 0
  ).length;
  const all28Populated = populatedCount === RELATIONAL_TABLES_SPEC.length;
  const phase2Ready = PHASE2_CORE_TABLES.every(
    colName => Number(countsOrExists?.[colName] || 0) > 0
  );
  const hasRelInitMigration = Boolean(relMigrationDoc);
  const alreadyCreated = Boolean(
    all28Populated || (hasRelInitMigration && populatedCount >= 22 && phase2Ready)
  );

  return {
    environmentKey,
    projectId,
    firestoreDatabaseId,
    populatedCount,
    all28Populated,
    phase2Ready,
    hasRelInitMigration,
    alreadyCreated,
    initializedAt: extractMigrationTimestampIso(relMigrationDoc),
    initializedBy: relMigrationDoc?.executed_by || null
  };
}

async function fetchRelationalInitMarker(db) {
  try {
    const migSnap = await getDocs(
      query(
        collection(db, 'pia_storage_migrations'),
        where('direction', '==', 'json_to_firebase_rel'),
        limit(5)
      )
    );
    let matchedDoc = null;
    migSnap.forEach(d => {
      const data = d.data() || {};
      if (data.module_name === 'all_28_tables' && !matchedDoc) {
        matchedDoc = { docId: d.id, ...data };
      }
    });
    return matchedDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'pia_storage_migrations');
  }
  return null;
}

export async function checkRelationalSchemaStatusInFirestore() {
  const authState = await getCloudSyncAuthState();
  if (!authState.isAuthorizedOperator) {
    return { inspected: false, reason: 'AUTH_REQUIRED', authState, alreadyCreated: false };
  }

  const { db, config } = await ensureFirestore();
  const relMigrationDoc = await fetchRelationalInitMarker(db);
  const existsMap = {};

  for (const spec of RELATIONAL_TABLES_SPEC) {
    try {
      const snap = await getDocs(query(collection(db, spec.name), limit(1)));
      existsMap[spec.name] = snap.size > 0 ? 1 : 0;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, spec.name);
    }
  }

  return {
    inspected: true,
    checkedAt: new Date().toISOString(),
    tableCount: RELATIONAL_TABLES_SPEC.length,
    existsMap,
    ...buildRelationalStatus({ config, countsOrExists: existsMap, relMigrationDoc })
  };
}

export async function inspectRelationalTablesInFirestore() {
  const authState = await getCloudSyncAuthState();
  if (!authState.isAuthorizedOperator) {
    return { inspected: false, reason: 'AUTH_REQUIRED', authState, counts: {}, alreadyCreated: false };
  }

  const { db, config } = await ensureFirestore();
  const relMigrationDoc = await fetchRelationalInitMarker(db);
  const counts = {};

  for (const spec of RELATIONAL_TABLES_SPEC) {
    try {
      const snap = await getDocs(query(collection(db, spec.name), limit(500)));
      counts[spec.name] = snap.size;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, spec.name);
    }
  }

  return {
    inspected: true,
    checkedAt: new Date().toISOString(),
    tableCount: RELATIONAL_TABLES_SPEC.length,
    counts,
    ...buildRelationalStatus({ config, countsOrExists: counts, relMigrationDoc })
  };
}

async function commitBatchedDocs(db, collectionName, docsArray, phase, onProgress) {
  if (!Array.isArray(docsArray) || docsArray.length === 0) return 0;

  let existingIds = null;
  if (collectionName === 'pia_audit_logs' || collectionName === 'pia_storage_migrations') {
    existingIds = new Set();
    try {
      const existingSnap = await getDocs(query(collection(db, collectionName), limit(500)));
      existingSnap.forEach(d => existingIds.add(d.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, collectionName);
    }
  }

  const targetDocs = existingIds
    ? docsArray.filter(row => row && row.docId && !existingIds.has(row.docId))
    : docsArray.filter(row => row && row.docId);

  // Firestore limita a 20 llamadas exists()/get() por writeBatch completo; las tablas Fase 2 ejecutan 1 exists() por documento
  const CHUNK_SIZE = phase === 2 ? 15 : 350;
  let written = 0;

  for (let i = 0; i < targetDocs.length; i += CHUNK_SIZE) {
    const chunk = targetDocs.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const row of chunk) {
      const payload = sanitizeForFirestore(row);
      payload.updatedAt = serverTimestamp();
      batch.set(doc(db, collectionName, String(row.docId)), payload);
    }
    try {
      await batch.commit();
      written += chunk.length;
      if (typeof onProgress === 'function') {
        onProgress({ collectionName, writtenInTable: written, totalInTable: targetDocs.length });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, collectionName);
    }
  }

  return written;
}

export async function prepareRelationalTablesInFirestore(relationalPayload, onProgress = null) {
  const authState = await getCloudSyncAuthState();
  if (!authState.isAuthorizedOperator) {
    return { prepared: false, reason: 'AUTH_REQUIRED', authState };
  }

  const currentStatus = await checkRelationalSchemaStatusInFirestore();
  if (currentStatus?.alreadyCreated) {
    const err = new Error(
      `Las 28 colecciones relacionales ya están creadas en este entorno Firebase (${currentStatus.environmentKey}). No se permite volver a crearlas en el mismo entorno.`
    );
    err.code = 'RELATIONAL_SCHEMA_ALREADY_CREATED';
    err.schemaStatus = currentStatus;
    throw err;
  }

  const tablesData = relationalPayload?.tables && typeof relationalPayload.tables === 'object'
    ? relationalPayload.tables
    : {};

  const { db } = await ensureFirestore();
  const perTableSummary = {};
  let totalWritten = 0;

  // Ejecutar primero Fase 1 (Padres y tablas base) y luego Fase 2 (Hijas con validación FK exists())
  const orderedSpecs = [
    ...RELATIONAL_TABLES_SPEC.filter(s => s.phase === 1),
    ...RELATIONAL_TABLES_SPEC.filter(s => s.phase === 2)
  ];

  for (const spec of orderedSpecs) {
    const rows = Array.isArray(tablesData[spec.name]) ? tablesData[spec.name] : [];
    const written = await commitBatchedDocs(db, spec.name, rows, spec.phase, onProgress);
    perTableSummary[spec.name] = {
      phase: spec.phase,
      sourceRows: rows.length,
      writtenRows: written
    };
    totalWritten += written;
  }

  // Registrar evento real en pia_storage_migrations para garantizar la existencia de bitácora relacional
  const prepDocId = `mig_fb_rel_${Date.now()}`;
  const prepRecord = {
    docId: prepDocId,
    direction: 'json_to_firebase_rel',
    module_name: 'all_28_tables',
    conflict_mode: 'upsert_parent_first',
    inserted_count: totalWritten,
    updated_count: 0,
    skipped_count: 0,
    error_count: 0,
    executed_by: String(authState.email || 'operador@cnc.gob.gt').slice(0, 160),
    details: `Preparación de 28 colecciones relacionales en Firestore (${totalWritten} documentos). Lectura pública NO vinculada.`,
    updatedAt: serverTimestamp()
  };

  try {
    await setDoc(doc(db, 'pia_storage_migrations', prepDocId), prepRecord);
    if (perTableSummary.pia_storage_migrations) {
      perTableSummary.pia_storage_migrations.writtenRows += 1;
    }
    totalWritten += 1;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `pia_storage_migrations/${prepDocId}`);
  }

  return {
    prepared: true,
    readBindingActive: false,
    preparedAt: new Date().toISOString(),
    tableCount: RELATIONAL_TABLES_SPEC.length,
    totalWritten,
    perTableSummary
  };
}


