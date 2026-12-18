import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { testSqlConnection, isSqlConfigured, getSqlPool } from './db/sqlClient.js';
import { initializeDatabaseSchema, inspectSchemaStatus, isModuleSqlReady } from './db/schemaInit.js';
import { StorageConfigManager, CONFIGURABLE_MODULES, VALID_STORAGE_MODES, VALID_SOURCES, normalizeModuleKey } from './db/storageConfig.js';
import { createHybridStorage } from './db/hybridStorage.js';
import { importJsonToSql, exportSqlToJson } from './db/migrationService.js';
import {
  inspectFirebaseStorageStatus,
  isModuleFirebaseReady,
  isFirebaseConfigured,
  invalidateFirebaseCache
} from './db/firebaseRepository.js';
import { createDatabaseManager } from './admin/database-manager.js';
import {
  PORTAL_TEXT_SECTIONS,
  PORTAL_TEXT_CATALOG,
  PORTAL_TEXT_CATALOG_MAP,
  sanitizeAndValidatePortalText,
  normalizePortalTextsDoc
} from './db/portalTextsCatalog.js';
import {
  TEXT_MODULES_ORDER,
  normalizeTextModuleKey,
  getModuleTextsDefinition,
  sanitizeAndValidateModuleText,
  normalizeModuleTextsDoc
} from './db/moduleTextsCatalog.js';
import {
  MULTILINGUAL_SECTIONS,
  PORTAL_LANG_ORDER,
  CANALES_LANG_ORDER,
  normalizeMultilingualDoc,
  validateMultilingualSectionPayload,
  mergeSectionIntoCurrent,
  buildAdminMultilingualPayload
} from './db/multilingualGuideCatalog.js';
import {
  materializeBakedTextFiles,
  materializeMultilingualCodeFile,
  readBakedTextOverridesFile,
  getBakedFilesStatus
} from './db/codeMaterializer.js';
import {
  invalidateSqlTableCache,
  areSqlTablesReady,
  computeDatasetHash,
  readSiteTextsFromSql,
  writeSiteTextsToSql,
  readMultilingualFromSql,
  writeMultilingualSectionToSql,
  writeFullMultilingualToSql,
  readCanalesConfigFromSql,
  writeCanalesConfigToSql,
  readModulesUiConfigFromSql,
  writeModulesUiConfigToSql,
  saveUiMediaAssetToSql,
  listUiMediaAssetsFromSql,
  getUiMediaAssetFromSql,
  deleteUiMediaAssetFromSql
} from './db/sqlRepository.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbManager = createDatabaseManager();

const app = express();
const PORT = Number(process.env.PORT || process.env.DEFAULT_APP_PORT) || 3000;

// Body Parsers con límites institucionales controlados
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// ========================================================
// 1. GESTIÓN DE RUTAS Y ALMACENAMIENTO PERSISTENTE
// ========================================================

const DATA_DIR = process.env.PIA_DATA_DIR
  ? path.resolve(process.env.PIA_DATA_DIR)
  : path.join(__dirname, 'data');
const IS_EXTERNAL_DATA_DIR = Boolean(process.env.PIA_DATA_DIR);

const BACKUPS_DIR = path.join(DATA_DIR, 'backups');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(BACKUPS_DIR)) fs.mkdirSync(BACKUPS_DIR, { recursive: true });

function resolvePortableDataFile(...relSegments) {
  const repoPath = path.join(__dirname, ...relSegments);
  if (!IS_EXTERNAL_DATA_DIR) return repoPath;

  const externalPath = path.join(DATA_DIR, 'datasets', ...relSegments);
  try {
    const extDir = path.dirname(externalPath);
    if (!fs.existsSync(extDir)) fs.mkdirSync(extDir, { recursive: true });
    if (!fs.existsSync(externalPath) && fs.existsSync(repoPath)) {
      fs.copyFileSync(repoPath, externalPath);
    }
  } catch (err) {
    console.warn(`[PIA_DATA_DIR] No se pudo inicializar ${externalPath}:`, err.message);
  }
  return externalPath;
}

const OPERATORS_FILE = path.join(DATA_DIR, 'authorized_operators.json');
const AUDIT_FILE = path.join(DATA_DIR, 'audit_logs.json');
const VISITS_FILE = path.join(DATA_DIR, 'page_visits.json');
const USERS_FILE = path.join(DATA_DIR, 'users_roles.json');
const CANALES_SETTINGS_FILE = path.join(DATA_DIR, 'canales_settings.json');
const PAGES_VISIBILITY_FILE = path.join(DATA_DIR, 'pages_visibility.json');
const MODULES_UI_CONFIG_FILE = path.join(DATA_DIR, 'modules_ui_config.json');
const PORTAL_TEXTS_FILE = path.join(DATA_DIR, 'portal_texts.json');
const PRESERVED_TEXTS_SNAPSHOT_FILE = path.join(DATA_DIR, 'preserved_texts_snapshot.json');
const MULTILINGUAL_GUIDE_FILE = path.join(DATA_DIR, 'multilingual_guide.json');
const SYNC_STATE_FILE = path.join(DATA_DIR, 'sync_state.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const UPLOADS_BG_DIR = path.join(UPLOADS_DIR, 'backgrounds');
const DATA_UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DATA_UPLOADS_BG_DIR = path.join(DATA_UPLOADS_DIR, 'backgrounds');
if (!fs.existsSync(DATA_UPLOADS_DIR)) fs.mkdirSync(DATA_UPLOADS_DIR, { recursive: true });
if (!fs.existsSync(DATA_UPLOADS_BG_DIR)) fs.mkdirSync(DATA_UPLOADS_BG_DIR, { recursive: true });
try {
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_BG_DIR)) fs.mkdirSync(UPLOADS_BG_DIR, { recursive: true });
} catch (_) {}

function shouldAutoMaterializeCode() {
  const envSkip = String(process.env.PIA_SKIP_CODE_MATERIALIZE || '').trim().toLowerCase();
  if (envSkip === '1' || envSkip === 'true' || envSkip === 'yes') return false;
  const envAllow = String(process.env.PIA_ALLOW_CODE_MATERIALIZE || '').trim().toLowerCase();
  if (process.env.NODE_ENV === 'production' && envAllow !== 'true' && envAllow !== '1') {
    return false;
  }
  return true;
}

function safeWriteJsonBackup(filePath, data, user = 'sistema') {
  try {
    return atomicWriteJson(filePath, data, null, user);
  } catch (err) {
    console.error(`Advertencia guardando respaldo JSON (${path.basename(filePath)}):`, err.message);
    return { success: false, newHash: null, backupCreated: null };
  }
}

function assertEtagMatchValue(currentHash, expectedHash) {
  const cleanExpected = cleanEtag(expectedHash);
  if (cleanExpected && cleanExpected !== '*' && /^[a-f0-9]{64}$/i.test(cleanExpected)) {
    if (currentHash && currentHash !== cleanExpected) {
      const err = new Error('Conflicto de concurrencia: El registro fue modificado por la otra persona operadora. Recargue los datos.');
      err.code = 'CONCURRENCY_CONFLICT';
      throw err;
    }
  }
}

async function isSqlFeatureActive(requiredTables = [], moduleScope = null) {
  if (!isSqlConfigured()) return false;
  const cfg = storageConfig.getConfig();
  if (cfg.mode === 'json') return false;
  if (moduleScope && cfg.mode === 'hybrid') {
    if (storageConfig.resolveModuleSource(moduleScope) !== 'sql') return false;
  }
  return await areSqlTablesReady(requiredTables);
}

const DATASET_CANALES_FILE = resolvePortableDataFile('canales-por-la-integridad', 'data_directorio.json');
const DATASET_DIRECTORIO_FILE = resolvePortableDataFile('directorio', 'data_acceso.json');
const DATASET_TABLEROS_FILE = resolvePortableDataFile('gobierno_en_numeros', 'data_tableros.json');
const DATASET_RIESGO_FILE = resolvePortableDataFile('riesgo', 'datos.json');
const DATASET_VEHICULOS_FILE = resolvePortableDataFile('vehiculos', 'vehiculos.json');
const DATASET_PORTAL_FILE = resolvePortableDataFile('data_portal.json');
const CHATBOT_SETTINGS_PATH_PORTABLE = resolvePortableDataFile('chatbot_settings.json');
const CHATBOT_KNOWLEDGE_PATH_PORTABLE = resolvePortableDataFile('chatbot_knowledge.json');

// Lista blanca estricta de archivos autorizados (Protección contra Path Traversal)
const WHITELIST_JSON_MAP = {
  'canales': DATASET_CANALES_FILE,
  'canales-por-la-integridad': DATASET_CANALES_FILE,
  'data_directorio.json': DATASET_CANALES_FILE,
  'directorio': DATASET_DIRECTORIO_FILE,
  'data_acceso.json': DATASET_DIRECTORIO_FILE,
  'tableros': DATASET_TABLEROS_FILE,
  'gobierno_en_numeros': DATASET_TABLEROS_FILE,
  'data_tableros.json': DATASET_TABLEROS_FILE,
  'riesgo': DATASET_RIESGO_FILE,
  'datos.json': DATASET_RIESGO_FILE,
  'vehiculos': DATASET_VEHICULOS_FILE,
  'vehiculos_instituciones': DATASET_VEHICULOS_FILE,
  'vehiculos.json': DATASET_VEHICULOS_FILE,
  'portal': DATASET_PORTAL_FILE,
  'data_portal.json': DATASET_PORTAL_FILE,
  'chatbot_settings.json': CHATBOT_SETTINGS_PATH_PORTABLE,
  'chatbot_knowledge.json': CHATBOT_KNOWLEDGE_PATH_PORTABLE,
  'visits': VISITS_FILE,
  'page_visits.json': VISITS_FILE
};

// Cálculo de hash SHA-256 para control de concurrencia (ETag)
function computeFileHash(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const content = fs.readFileSync(filePath);
    return crypto.createHash('sha256').update(content).digest('hex');
  } catch (e) {
    return null;
  }
}

// Normalización estricta de ETag (remueve prefijos W/, comillas y espacios)
function cleanEtag(etag) {
  if (!etag) return null;
  return String(etag).replace(/^W\//i, '').replace(/["']/g, '').trim();
}

// Respaldo automático previo a toda modificación
function createBackup(filePath, user = 'sistema') {
  try {
    if (!fs.existsSync(filePath)) return null;
    const filename = path.basename(filePath);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const random = crypto.randomBytes(3).toString('hex');
    const backupName = `${filename}.${timestamp}.${random}.bak`;
    const backupPath = path.join(BACKUPS_DIR, backupName);

    fs.copyFileSync(filePath, backupPath);

    // Rotación: mantener un máximo de 30 copias por archivo
    const allBackups = fs.readdirSync(BACKUPS_DIR)
      .filter(f => f.startsWith(filename) && f.endsWith('.bak'))
      .map(f => ({ name: f, time: fs.statSync(path.join(BACKUPS_DIR, f)).mtimeMs }))
      .sort((a, b) => b.time - a.time);

    if (allBackups.length > 30) {
      for (const old of allBackups.slice(30)) {
        try { fs.unlinkSync(path.join(BACKUPS_DIR, old.name)); } catch (_) {}
      }
    }
    return backupName;
  } catch (err) {
    console.error('Error generando respaldo automático:', err);
    return null;
  }
}

// Escritura atómica mediante archivo temporal y reemplazo
function atomicWriteJson(filePath, data, expectedHash = null, user = 'sistema') {
  if (typeof data !== 'object' || data === null) {
    throw new Error('Estructura de datos JSON inválida.');
  }

  // Control de concurrencia optimista
  if (expectedHash && fs.existsSync(filePath)) {
    const cleanExpected = cleanEtag(expectedHash);
    // Solo verificar si es un hash SHA-256 legítimo (64 caracteres hexadecimales) y no un wildcard
    if (cleanExpected && cleanExpected !== '*' && /^[a-f0-9]{64}$/i.test(cleanExpected)) {
      const currentHash = computeFileHash(filePath);
      if (currentHash && currentHash !== cleanExpected) {
        const err = new Error('Conflicto de concurrencia: El archivo fue modificado por la otra persona operadora. Recargue los datos.');
        err.code = 'CONCURRENCY_CONFLICT';
        throw err;
      }
    }
  }

  const backupCreated = createBackup(filePath, user);

  const tempDir = path.dirname(filePath);
  const tempFile = path.join(tempDir, `.tmp_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`);
  const jsonContent = JSON.stringify(data, null, 2);

  fs.writeFileSync(tempFile, jsonContent, 'utf8');
  fs.renameSync(tempFile, filePath);

  const newHash = computeFileHash(filePath);
  return { success: true, newHash, backupCreated };
}

function readJsonFile(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.error(`Error leyendo ${filePath}:`, err);
    return null;
  }
}

// ========================================================
// 1.1 CONTADOR REAL DE VISITAS Y MÉTRICAS DEL PORTAL
// ========================================================

const INITIAL_PAGES_META = {
  '/': { name: 'Portal Principal / Inicio', section: 'Principal' },
  '/directorio': { name: 'Directorio Acceso al Ejecutivo', section: 'Directorio' },
  '/canales-por-la-integridad': { name: 'Canales por la Integridad', section: 'Denuncias' },
  '/gobierno_en_numeros': { name: 'Tu Gobierno en Números', section: 'Tableros' },
  '/riesgo': { name: 'Riesgo en la Mira', section: 'Riesgo' },
  '/vehiculos': { name: 'Transparencia Vehicular', section: 'Vehículos' }
};

function getVisitsData() {
  try {
    if (!fs.existsSync(VISITS_FILE)) {
      const init = {
        totalVisits: 0,
        createdAt: new Date().toISOString(),
        lastUpdated: new Date().toISOString(),
        pages: {
          '/': { name: 'Portal Principal / Inicio', visits: 0, lastVisit: null },
          '/directorio': { name: 'Directorio Acceso al Ejecutivo', visits: 0, lastVisit: null },
          '/canales-por-la-integridad': { name: 'Canales por la Integridad', visits: 0, lastVisit: null },
          '/gobierno_en_numeros': { name: 'Tu Gobierno en Números', visits: 0, lastVisit: null },
          '/riesgo': { name: 'Riesgo en la Mira', visits: 0, lastVisit: null },
          '/vehiculos': { name: 'Transparencia Vehicular', visits: 0, lastVisit: null }
        },
        recentVisits: []
      };
      fs.writeFileSync(VISITS_FILE, JSON.stringify(init, null, 2), 'utf8');
      return init;
    }
    const data = JSON.parse(fs.readFileSync(VISITS_FILE, 'utf8'));
    if (!data.pages) data.pages = {};
    for (const [k, v] of Object.entries(INITIAL_PAGES_META)) {
      if (!data.pages[k]) {
        data.pages[k] = { name: v.name, visits: 0, lastVisit: null };
      }
    }
    return data;
  } catch (e) {
    console.error('Error leyendo page_visits.json:', e);
    return { totalVisits: 0, pages: {}, recentVisits: [] };
  }
}

function recordPageVisit(pagePath = '/', req = {}) {
  try {
    let norm = String(pagePath || '/').trim();
    if (norm.length > 1 && norm.endsWith('/')) {
      norm = norm.slice(0, -1);
    }
    if (!norm) norm = '/';

    if (norm.startsWith('/api') || norm.startsWith('/admin') || norm.includes('.')) {
      return;
    }

    const data = getVisitsData();
    data.totalVisits = (Number(data.totalVisits) || 0) + 1;
    data.lastUpdated = new Date().toISOString();

    if (!data.pages[norm]) {
      const meta = INITIAL_PAGES_META[norm] || { name: norm, section: 'Sección' };
      data.pages[norm] = { name: meta.name, visits: 0, lastVisit: null };
    }

    data.pages[norm].visits = (Number(data.pages[norm].visits) || 0) + 1;
    data.pages[norm].lastVisit = new Date().toISOString();

    const headers = req.headers || {};
    const rawIp = (headers['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1').split(',')[0].trim();
    const ipParts = rawIp.split('.');
    const maskedIp = ipParts.length === 4 ? `${ipParts[0]}.${ipParts[1]}.***.***` : '127.0.***';
    const userAgent = String(headers['user-agent'] || 'Navegador Web').slice(0, 90);

    if (!Array.isArray(data.recentVisits)) data.recentVisits = [];
    data.recentVisits.unshift({
      id: crypto.randomBytes(4).toString('hex'),
      path: norm,
      pageName: data.pages[norm].name,
      timestamp: new Date().toISOString(),
      maskedIp,
      userAgent
    });

    if (data.recentVisits.length > 60) {
      data.recentVisits = data.recentVisits.slice(0, 60);
    }

    const tempFile = path.join(DATA_DIR, `.tmp_visits_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`);
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tempFile, VISITS_FILE);
  } catch (err) {
    console.error('Error registrando visita:', err);
  }
}

// ========================================================
// 2. AUDITORÍA INSTITUCIONAL CON IDENTIFICACIÓN INDIVIDUAL
// ========================================================

function getAuditLogs() {
  try {
    if (!fs.existsSync(AUDIT_FILE)) return [];
    return JSON.parse(fs.readFileSync(AUDIT_FILE, 'utf8'));
  } catch (err) {
    console.error('Error leyendo auditoría:', err);
    return [];
  }
}

function logAudit({
  user = 'anónimo',
  userOid = '00000000-0000-0000-0000-000000000000',
  userRole = 'data_operator',
  action = 'CONSULTA',
  module = 'general',
  target = '',
  recordId = null,
  details = '',
  backupCreated = null,
  ip = '127.0.0.1'
}) {
  const logs = getAuditLogs();
  const entry = {
    id: logs.length > 0 ? Math.max(...logs.map(l => Number(l.id) || 0)) + 1 : 1,
    userOid,
    user,
    userRole,
    action,
    module,
    target: target || module,
    recordId,
    details,
    backupCreated,
    timestamp: new Date().toISOString(),
    ip
  };

  logs.unshift(entry);
  if (logs.length > 1000) logs.pop();

  try {
    const tempFile = path.join(DATA_DIR, `.tmp_audit_${Date.now()}`);
    fs.writeFileSync(tempFile, JSON.stringify(logs, null, 2), 'utf8');
    fs.renameSync(tempFile, AUDIT_FILE);
  } catch (e) {
    console.error('Error guardando bitácora de auditoría:', e);
  }
  return entry;
}

// ========================================================
// 3. MODELO DE ACCESO CERRADO CON FIREBASE AUTHENTICATION (DOS OPERADORES)
// ========================================================

const FIREBASE_CONFIG_FILE = path.join(__dirname, 'firebase-applet-config.json');
let firebaseConfig = {
  projectId: 'pia-portal-integridad',
  apiKey: '',
  authDomain: 'pia-portal-integridad.firebaseapp.com',
  firestoreDatabaseId: '',
  appId: ''
};

try {
  if (fs.existsSync(FIREBASE_CONFIG_FILE)) {
    const raw = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_FILE, 'utf8'));
    firebaseConfig = { ...firebaseConfig, ...raw };
  }
} catch (e) {
  console.error('Error leyendo firebase-applet-config.json:', e);
}

const FIREBASE_PROJECT_ID = (process.env.FIREBASE_PROJECT_ID || firebaseConfig.projectId || 'pia-portal-integridad').trim();
const FIRESTORE_DATABASE_ID = (process.env.FIRESTORE_DATABASE_ID || firebaseConfig.firestoreDatabaseId || '').trim();

// Cuentas restringidas oficialmente autorizadas para administrar el Portal PIA
const SEED_OPERATOR_EMAILS = [
  'deteccionydenuncia@cnc.gob.gt',
  'apoyogi@cnc.gob.gt'
];

function getAllowedOperatorEmails() {
  try {
    const users = getUsersRoles();
    const emails = users.filter(u => u.status !== 'inactive').map(u => (u.email || '').toLowerCase().trim()).filter(Boolean);
    SEED_OPERATOR_EMAILS.forEach(em => {
      if (!emails.includes(em)) emails.push(em);
    });
    return emails;
  } catch (e) {
    return SEED_OPERATOR_EMAILS;
  }
}

// Carga las dos identidades operativas de la CNC (vía variables de entorno o archivo de configuración privado)
function getAuthorizedOperators() {
  const operators = [
    {
      operatorIndex: 1,
      uid: (process.env.PIA_OPERATOR_1_UID || '').trim(),
      email: 'deteccionydenuncia@cnc.gob.gt',
      upn: 'deteccionydenuncia@cnc.gob.gt',
      displayName: process.env.PIA_OPERATOR_1_NAME || 'Dirección de Apoyo en la Gestión de Irregularidades - DAGI',
      role: 'data_operator',
      status: process.env.PIA_OPERATOR_1_UID ? 'active' : 'pending_first_login',
      notes: 'Operador 1 de la CNC autorizado para administración del Portal PIA mediante Firebase Auth.'
    },
    {
      operatorIndex: 2,
      uid: (process.env.PIA_OPERATOR_2_UID || '').trim(),
      email: 'apoyogi@cnc.gob.gt',
      upn: 'apoyogi@cnc.gob.gt',
      displayName: process.env.PIA_OPERATOR_2_NAME || 'Apoyo GI (CNC)',
      role: 'data_operator',
      status: process.env.PIA_OPERATOR_2_UID ? 'active' : 'pending_first_login',
      notes: 'Operador 2 de la CNC autorizado para administración del Portal PIA mediante Firebase Auth.'
    }
  ];

  // Complemento y persistencia de UIDs desde archivo protegido si existe
  if (fs.existsSync(OPERATORS_FILE)) {
    try {
      const fileOps = JSON.parse(fs.readFileSync(OPERATORS_FILE, 'utf8'));
      if (Array.isArray(fileOps)) {
        for (const op of fileOps.slice(0, 2)) {
          const target = operators.find(o => o.email.toLowerCase() === (op.email || op.upn || '').toLowerCase());
          if (target) {
            const rawUid = (op.uid || '').trim();
            if (rawUid && rawUid !== '00000000-0000-0000-0000-000000000000') {
              target.uid = rawUid;
              target.status = 'active';
            }
            if (op.displayName) target.displayName = op.displayName;
            if (op.notes) target.notes = op.notes;
          }
        }
      }
    } catch (e) {
      console.error('Error leyendo authorized_operators.json:', e);
    }
  }

  return operators;
}

// Guarda actualización de operadores en authorized_operators.json con escritura atómica
function saveAuthorizedOperators(operators) {
  try {
    const tempFile = path.join(DATA_DIR, `.tmp_operators_${Date.now()}`);
    fs.writeFileSync(tempFile, JSON.stringify(operators, null, 2), 'utf8');
    fs.renameSync(tempFile, OPERATORS_FILE);
  } catch (e) {
    console.error('Error guardando authorized_operators.json:', e);
  }
}

// ========================================================
// 3.B GESTIÓN DE ROLES, PERMISOS Y CONTRASEÑAS ENCRIPTADAS
// ========================================================

const DEFAULT_AUTHORIZED_USERS = [
  {
    id: "usr_cnc_01",
    email: "deteccionydenuncia@cnc.gob.gt",
    displayName: "Dirección de Apoyo en la Gestión de Irregularidades - DAGI",
    role: "admin",
    // Contraseña inicial 12345 encriptada con PBKDF2/SHA-512 y sal criptográfica
    passwordHash: "f929ebd07fd2c63da7eb3004213bd3d2:9d5f0b3dc9c5e3160bcd726cfd0104c4b310ba6369d64914435c4de8c1ad5d6fb3723aa263cdcaf84f57ef6160b3634442819a3e43f657c0eeb088fbd317ef59",
    modules: ["canales", "directorio", "tableros", "riesgo", "portal", "visits", "chatbot", "users", "audit", "database", "guide", "multilingual-guide"],
    status: "active",
    operatorIndex: 1,
    lastPasswordChange: "2026-03-30T10:00:00.000Z",
    updatedAt: "2026-03-30T10:00:00.000Z"
  },
  {
    id: "usr_cnc_02",
    email: "apoyogi@cnc.gob.gt",
    displayName: "Apoyo a la Gestión de Irregularidades (CNC)",
    role: "admin",
    // Contraseña inicial 12345 encriptada con PBKDF2/SHA-512 y sal criptográfica
    passwordHash: "29af97fbdcade6df44a7d6fb84022548:b3e638225077f1c21b848b5bc32b9cf95d4b7f083dd3eb246d389a042475d86dd8002e0bb7fa0e47234b7a8164304e5a784af86ba8575357e361c93a5a33137e",
    modules: ["canales", "directorio", "tableros", "riesgo", "portal", "visits", "chatbot", "users", "audit", "database", "guide", "multilingual-guide"],
    status: "active",
    operatorIndex: 2,
    lastPasswordChange: "2026-03-30T10:00:00.000Z",
    updatedAt: "2026-03-30T10:00:00.000Z"
  }
];

function hashPassword(password, salt = null) {
  if (!salt) {
    salt = crypto.randomBytes(16).toString('hex');
  }
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedCombined) {
  if (!storedCombined || typeof storedCombined !== 'string' || !storedCombined.includes(':')) {
    return false;
  }
  const [salt, expectedHash] = storedCombined.split(':');
  if (!salt || !expectedHash) return false;
  try {
    const actualHash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
    return crypto.timingSafeEqual(Buffer.from(actualHash, 'hex'), Buffer.from(expectedHash, 'hex'));
  } catch (e) {
    return false;
  }
}

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const SESSION_HMAC_SECRET = (process.env.PIA_SESSION_SECRET || '').trim() || EPHEMERAL_SESSION_SECRET;

function createLocalSessionToken(user) {
  const payload = {
    uid: user.id || user.uid,
    email: user.email,
    displayName: user.displayName,
    role: user.role || 'admin',
    modules: user.modules || [],
    operatorIndex: user.operatorIndex || 1,
    exp: Date.now() + (12 * 60 * 60 * 1000)
  };
  const bodyB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', SESSION_HMAC_SECRET).update(bodyB64).digest('base64url');
  return `pia_sess_${bodyB64}.${signature}`;
}

function verifyLocalSessionToken(token) {
  if (!token || typeof token !== 'string' || !token.startsWith('pia_sess_')) return null;
  const parts = token.slice('pia_sess_'.length).split('.');
  if (parts.length !== 2) return null;
  const [bodyB64, signature] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_HMAC_SECRET).update(bodyB64).digest('base64url');
  if (signature.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) return null;
  try {
    const payload = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8'));
    if (payload.exp && Date.now() > payload.exp) return null;
    return payload;
  } catch (e) {
    return null;
  }
}

function getUsersRoles() {
  if (fs.existsSync(USERS_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
      if (Array.isArray(data) && data.length > 0) {
        return data;
      }
    } catch (e) {
      console.error('Error leyendo users_roles.json:', e);
    }
  }
  saveUsersRoles(DEFAULT_AUTHORIZED_USERS);
  return DEFAULT_AUTHORIZED_USERS;
}

function saveUsersRoles(users) {
  try {
    const tempFile = path.join(DATA_DIR, `.tmp_users_${Date.now()}`);
    fs.writeFileSync(tempFile, JSON.stringify(users, null, 2), 'utf8');
    fs.renameSync(tempFile, USERS_FILE);
    return true;
  } catch (e) {
    console.error('Error guardando users_roles.json:', e);
    return false;
  }
}

// Middleware de autenticación y autorización institucional local (PBKDF2/SHA-512 + Sesión HMAC-SHA256)
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();

  if (!token) {
    return res.status(401).json({
      error: 'Acceso no autorizado. Debe autenticarse con una cuenta autorizada de la CNC.'
    });
  }

  // Verificación exclusiva de token de sesión institucional local criptográfica (HMAC-SHA256)
  if (!token.startsWith('pia_sess_')) {
    return res.status(401).json({
      error: 'Token de sesión inválido o no emitido por el sistema institucional local de la CNC.'
    });
  }

  const localSession = verifyLocalSessionToken(token);
  if (!localSession) {
    return res.status(401).json({ error: 'Sesión inválida o expirada. Inicie sesión nuevamente.' });
  }

  const userEmail = (localSession.email || '').toLowerCase();
  if (!getAllowedOperatorEmails().includes(userEmail)) {
    return res.status(403).json({ error: 'Usuario no autorizado en el portal.' });
  }

  const allUsers = getUsersRoles();
  const dbUser = allUsers.find(u => u.email.toLowerCase() === userEmail);

  req.user = {
    uid: localSession.uid || dbUser?.id || 'usr_cnc_01',
    oid: localSession.uid || dbUser?.id || 'usr_cnc_01',
    email: userEmail,
    upn: userEmail,
    displayName: dbUser?.displayName || localSession.displayName,
    operatorIndex: dbUser?.operatorIndex || localSession.operatorIndex || 1,
    role: dbUser?.role || 'admin',
    modules: dbUser?.modules || ['canales', 'directorio', 'tableros', 'riesgo', 'portal', 'visits', 'chatbot', 'users', 'audit', 'database', 'guide', 'multilingual-guide']
  };
  return next();
}

// Middleware de verificación de rol de operador o administrador
function requireOperator(req, res, next) {
  if (!req.user || (req.user.role !== 'data_operator' && req.user.role !== 'admin')) {
    return res.status(403).json({ error: 'Operación reservada exclusivamente para los operadores autorizados.' });
  }
  next();
}

// Middleware de verificación de permiso al módulo de almacenamiento y base de datos
function requireDatabaseAccess(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Acceso no autorizado.' });
  }
  const modules = Array.isArray(req.user.modules) ? req.user.modules : [];
  if (req.user.role !== 'admin' && !modules.includes('database')) {
    return res.status(403).json({ error: 'No posee permisos asignados para gestionar almacenamiento y bases de datos.' });
  }
  next();
}

// Middleware genérico de verificación de permiso por módulo
function requireModuleAccess(moduleKey) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Acceso no autorizado.' });
    }
    const modules = Array.isArray(req.user.modules) ? req.user.modules : [];
    if (req.user.role !== 'admin' && !modules.includes(moduleKey)) {
      return res.status(403).json({ error: `No posee permisos asignados para gestionar el módulo "${moduleKey}".` });
    }
    next();
  };
}

function requireMultilingualGuideAccess(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Acceso no autorizado.' });
  }
  const modules = Array.isArray(req.user.modules) ? req.user.modules : [];
  const allowed = req.user.role === 'admin'
    || modules.includes('multilingual-guide')
    || modules.includes('guide')
    || modules.includes('portal')
    || modules.includes('canales');
  if (!allowed) {
    return res.status(403).json({ error: 'No posee permisos asignados para administrar la Guía Multilingüe y Técnica.' });
  }
  next();
}

function requirePageVisibilityAccess(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Acceso no autorizado.' });
  }
  const modules = Array.isArray(req.user.modules) ? req.user.modules : [];
  const allowed = req.user.role === 'admin'
    || modules.includes('page-visibility')
    || modules.includes('portal');
  if (!allowed) {
    return res.status(403).json({ error: 'No posee permisos asignados para administrar la visibilidad de páginas del portal.' });
  }
  next();
}

// Cabeceras de seguridad HTTP
app.use((req, res, next) => {
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  res.setHeader('Access-Control-Expose-Headers', 'ETag');
  if (req.url.endsWith('.json') || req.url.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
  next();
});

// ========================================================
// 4. ENDPOINTS DE AUTENTICACIÓN INSTITUCIONAL FIREBASE AUTH
// ========================================================

// Configuración pública de Firebase para el cliente (sin secretos ni claves privadas)
app.get('/api/auth/firebase-config', (req, res) => {
  res.json({
    configured: true,
    projectId: FIREBASE_PROJECT_ID,
    apiKey: firebaseConfig.apiKey || '',
    authDomain: firebaseConfig.authDomain || `${FIREBASE_PROJECT_ID}.firebaseapp.com`,
    firestoreDatabaseId: FIRESTORE_DATABASE_ID,
    appId: firebaseConfig.appId || '',
    storageBucket: firebaseConfig.storageBucket || `${FIREBASE_PROJECT_ID}.firebasestorage.app`,
    authorizedEmails: getAllowedOperatorEmails()
  });
});

// Endpoint de compatibilidad (indica uso exclusivo de login institucional local PBKDF2 + HMAC)
app.get('/api/auth/entra-config', (req, res) => {
  res.json({
    configured: false,
    replacedBy: 'local_pbkdf2',
    authProvider: 'Autenticación Institucional Local (PBKDF2/SHA-512 + HMAC-SHA256)',
    operatorsConfigured: getAuthorizedOperators().length
  });
});

// Inicio de sesión directo con correo y contraseña encriptada (con sal PBKDF2/SHA-512)
app.post('/api/auth/login', (req, res) => {
  const { email, username, password } = req.body || {};
  const userIdentifier = (email || username || '').trim().toLowerCase();
  const rawPassword = password || '';

  if (!userIdentifier || !rawPassword) {
    return res.status(401).json({ error: 'Credenciales incompletas. Debe ingresar correo y contraseña.' });
  }

  // Verificar si es uno de los usuarios autorizados
  if (!getAllowedOperatorEmails().includes(userIdentifier)) {
    logAudit({
      user: userIdentifier,
      action: 'LOGIN FALLIDO (USUARIO NO AUTORIZADO)',
      module: 'auth',
      target: 'admin',
      details: `Intento de acceso rechazado para cuenta no autorizada: ${userIdentifier}`,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });
    return res.status(401).json({ error: 'Credenciales incorrectas o usuario no autorizado.' });
  }

  const users = getUsersRoles();
  const user = users.find(u => u.email.toLowerCase() === userIdentifier);

  if (!user || !user.passwordHash) {
    return res.status(401).json({ error: 'Credenciales incorrectas o usuario no configurado.' });
  }

  const isValid = verifyPassword(rawPassword, user.passwordHash);
  if (!isValid) {
    logAudit({
      user: userIdentifier,
      action: 'LOGIN FALLIDO (CONTRASEÑA INCORRECTA)',
      module: 'auth',
      target: 'admin',
      details: `Contraseña inválida ingresada para el usuario ${userIdentifier}`,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });
    return res.status(401).json({ error: 'Credenciales incorrectas o usuario no autorizado.' });
  }

  const token = createLocalSessionToken(user);

  logAudit({
    user: user.email,
    userUid: user.id,
    userRole: user.role,
    action: 'INICIO DE SESIÓN EXITOSO (ADMIN LOCAL/ENCRIPTADO)',
    module: 'auth',
    target: 'admin',
    details: `Inicio de sesión exitoso como ${user.displayName} (${user.email}) con permisos en: ${(user.modules || []).join(', ')}`,
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
  });

  res.json({
    success: true,
    token,
    user: {
      id: user.id,
      uid: user.id,
      oid: user.id,
      email: user.email,
      upn: user.email,
      displayName: user.displayName,
      role: user.role || 'admin',
      modules: user.modules || ['canales', 'directorio', 'tableros', 'riesgo', 'portal', 'visits', 'chatbot', 'users', 'audit', 'database', 'guide', 'multilingual-guide'],
      operatorIndex: user.operatorIndex
    }
  });
});

app.get('/api/auth/verify', requireAuth, (req, res) => {
  res.json({
    user: {
      uid: req.user.uid,
      oid: req.user.uid,
      email: req.user.email,
      upn: req.user.email,
      displayName: req.user.displayName,
      operatorIndex: req.user.operatorIndex,
      role: req.user.role || 'admin',
      modules: req.user.modules
    }
  });
});

// Estado de configuración institucional de usuarios y políticas de seguridad
app.get('/api/admin/operators-status', requireAuth, requireOperator, (req, res) => {
  const users = getUsersRoles();
  const slots = users.map((u, i) => ({
    slot: i + 1,
    configured: u.status === 'active',
    displayName: u.displayName || `Operador ${i + 1}`,
    email: u.email,
    upn: u.email,
    uidMasked: u.id,
    source: 'users_roles.json (Cifrado PBKDF2/SHA-512)',
    role: u.role || 'admin',
    modules: u.modules || ['canales', 'directorio', 'tableros', 'riesgo', 'portal', 'visits', 'chatbot', 'users', 'audit', 'database', 'guide'],
    status: u.status || 'active',
    lastPasswordChange: u.lastPasswordChange
  }));

  res.json({
    model: 'multi_operators_role_based',
    configuredCount: users.length,
    slots,
    security: {
      authProvider: 'Autenticación Institucional Local (PBKDF2/SHA-512 + HMAC-SHA256)',
      projectId: FIREBASE_PROJECT_ID,
      authDomain: firebaseConfig.authDomain || `${FIREBASE_PROJECT_ID}.firebaseapp.com`,
      concurrencyControl: 'SHA-256 ETag Optimistic Concurrency Activo',
      atomicWrites: 'Activo (.tmp + rename atómico)',
      automatedBackups: 'Activo (rotación de 30 versiones en data/backups)',
      immutableUidAudit: 'Activo (registro individualizado en audit_logs.json)',
      browserUserCreationDisabled: false,
      geminiLupita: {
        model: 'gemini-2.5-flash',
        configured: !!process.env.GEMINI_API_KEY,
        proxyActive: true,
        rateLimit: '15 peticiones / minuto por IP',
        heuristicFallback: 'Activo'
      }
    }
  });
});

// Obtener lista autorizada de usuarios (sanitizada sin hashes de contraseña)
app.get('/api/users', requireAuth, requireOperator, (req, res) => {
  const users = getUsersRoles();
  const sanitized = users.map((u, i) => ({
    id: u.id || `usr_cnc_${i + 1}`,
    email: u.email,
    displayName: u.displayName,
    role: u.role || 'admin',
    modules: u.modules || ['canales', 'directorio', 'tableros', 'riesgo', 'portal', 'visits', 'chatbot', 'users', 'audit', 'database', 'guide'],
    status: u.status || 'active',
    operatorIndex: u.operatorIndex || (i + 1),
    lastPasswordChange: u.lastPasswordChange,
    updatedAt: u.updatedAt
  }));

  res.json({
    model: 'multi_operators_role_based',
    authorizedCount: sanitized.length,
    users: sanitized
  });
});

// Crear nuevo usuario institucional con contraseña encriptada (PBKDF2/SHA-512) y permisos personalizados
app.post('/api/admin/users', requireAuth, requireOperator, (req, res) => {
  const { email, displayName, password, role, modules, permissions, status } = req.body || {};

  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return res.status(400).json({ error: 'Debe ingresar un correo electrónico institucional válido.' });
  }

  const cleanName = (displayName || '').trim();
  if (!cleanName) {
    return res.status(400).json({ error: 'Debe ingresar el nombre del usuario o cargo oficial.' });
  }

  if (!password || typeof password !== 'string' || password.trim().length < 4) {
    return res.status(400).json({ error: 'La contraseña inicial debe contener al menos 4 caracteres.' });
  }

  const validRoles = ['admin', 'data_operator'];
  const assignedRole = validRoles.includes(role) ? role : 'admin';

  const validModules = ['canales', 'directorio', 'tableros', 'riesgo', 'portal', 'visits', 'chatbot', 'users', 'audit', 'database', 'guide', 'multilingual-guide'];
  const requestedModules = Array.isArray(modules) ? modules : permissions;
  const assignedModules = Array.isArray(requestedModules) && requestedModules.length > 0
    ? requestedModules.filter(m => validModules.includes(m))
    : validModules;

  const users = getUsersRoles();
  if (users.some(u => (u.email || '').toLowerCase() === cleanEmail)) {
    return res.status(409).json({ error: `El usuario '${cleanEmail}' ya se encuentra registrado en el sistema.` });
  }

  const nowIso = new Date().toISOString();
  const newUser = {
    id: `usr_cnc_${Date.now()}`,
    email: cleanEmail,
    displayName: cleanName,
    role: assignedRole,
    passwordHash: hashPassword(password.trim()),
    modules: assignedModules,
    status: status || 'active',
    operatorIndex: users.length + 1,
    lastPasswordChange: nowIso,
    updatedAt: nowIso,
    createdAt: nowIso
  };

  users.push(newUser);
  saveUsersRoles(users);

  // Sincronizar authorized_operators.json
  try {
    const ops = getAuthorizedOperators();
    ops.push({
      slot: users.length,
      configured: true,
      displayName: cleanName,
      email: cleanEmail,
      upn: cleanEmail,
      source: 'users_roles.json (Cifrado PBKDF2/SHA-512)',
      role: assignedRole,
      modules: assignedModules,
      status: 'active'
    });
    saveAuthorizedOperators(ops);
  } catch (e) {}

  logAudit({
    user: req.user.email,
    userUid: req.user.uid,
    action: 'CREACIÓN DE NUEVO USUARIO',
    module: 'users',
    target: cleanEmail,
    details: `Nuevo usuario creado con rol '${assignedRole}' y ${assignedModules.length} módulos asignados.`,
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
  });

  res.status(201).json({
    success: true,
    message: `Usuario ${cleanEmail} creado y encriptado exitosamente`,
    user: {
      id: newUser.id,
      email: newUser.email,
      displayName: newUser.displayName,
      role: newUser.role,
      modules: newUser.modules,
      status: newUser.status,
      operatorIndex: newUser.operatorIndex
    }
  });
});

// Eliminar un usuario creado (protege cuentas base y usuario en sesión)
app.delete('/api/admin/users/:email', requireAuth, requireOperator, (req, res) => {
  const targetEmail = (req.params.email || '').trim().toLowerCase();

  if (SEED_OPERATOR_EMAILS.includes(targetEmail)) {
    return res.status(403).json({ error: 'No está permitido eliminar las cuentas maestras institucionales de la CNC.' });
  }

  if (req.user && req.user.email && req.user.email.toLowerCase() === targetEmail) {
    return res.status(400).json({ error: 'No puedes eliminar tu propio usuario mientras mantienes la sesión activa.' });
  }

  const users = getUsersRoles();
  const idx = users.findIndex(u => (u.email || '').toLowerCase() === targetEmail);
  if (idx === -1) {
    return res.status(404).json({ error: 'Usuario no encontrado.' });
  }

  const removedUser = users.splice(idx, 1)[0];
  saveUsersRoles(users);

  try {
    const ops = getAuthorizedOperators().filter(o => (o.email || '').toLowerCase() !== targetEmail);
    saveAuthorizedOperators(ops);
  } catch (e) {}

  logAudit({
    user: req.user.email,
    userUid: req.user.uid,
    action: 'ELIMINACIÓN DE USUARIO',
    module: 'users',
    target: targetEmail,
    details: `Usuario institucional ${targetEmail} eliminado del sistema.`,
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
  });

  res.json({
    success: true,
    message: `Usuario ${targetEmail} eliminado exitosamente`
  });
});

// Actualizar módulos permitidos para un usuario desde el panel admin
app.put('/api/admin/users/:email/permissions', requireAuth, requireOperator, (req, res) => {
  const targetEmail = (req.params.email || '').trim().toLowerCase();
  const { modules } = req.body || {};

  if (!getAllowedOperatorEmails().includes(targetEmail)) {
    return res.status(404).json({ error: 'Usuario no encontrado entre los operadores autorizados.' });
  }

  if (!Array.isArray(modules)) {
    return res.status(400).json({ error: 'El listado de módulos debe ser un arreglo de cadenas.' });
  }

  const validModules = ['canales', 'directorio', 'tableros', 'riesgo', 'portal', 'visits', 'chatbot', 'users', 'audit', 'database', 'guide', 'multilingual-guide'];
  const sanitizedModules = modules.filter(m => validModules.includes(m));

  const users = getUsersRoles();
  const user = users.find(u => u.email.toLowerCase() === targetEmail);
  if (!user) {
    return res.status(404).json({ error: 'Usuario no encontrado.' });
  }

  user.modules = sanitizedModules;
  user.updatedAt = new Date().toISOString();
  saveUsersRoles(users);

  logAudit({
    user: req.user.email,
    userUid: req.user.uid,
    action: 'ACTUALIZACIÓN DE PERMISOS DE MÓDULOS',
    module: 'users',
    target: targetEmail,
    details: `Módulos asignados a ${targetEmail}: ${sanitizedModules.join(', ')}`,
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
  });

  res.json({
    success: true,
    message: `Permisos actualizados para ${targetEmail}`,
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      modules: user.modules,
      status: user.status
    }
  });
});

// Cambiar y encriptar contraseña para un usuario desde el panel admin
app.put('/api/admin/users/:email/password', requireAuth, requireOperator, (req, res) => {
  const targetEmail = (req.params.email || '').trim().toLowerCase();
  const { newPassword } = req.body || {};

  if (!getAllowedOperatorEmails().includes(targetEmail)) {
    return res.status(404).json({ error: 'Usuario no encontrado entre los operadores autorizados.' });
  }

  if (!newPassword || typeof newPassword !== 'string' || newPassword.trim().length < 4) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 4 caracteres.' });
  }

  const users = getUsersRoles();
  const user = users.find(u => u.email.toLowerCase() === targetEmail);
  if (!user) {
    return res.status(404).json({ error: 'Usuario no encontrado.' });
  }

  // Encriptar con sal criptográfica única y PBKDF2/SHA-512
  const newHash = hashPassword(newPassword.trim());
  user.passwordHash = newHash;
  user.lastPasswordChange = new Date().toISOString();
  user.updatedAt = new Date().toISOString();
  saveUsersRoles(users);

  logAudit({
    user: req.user.email,
    userUid: req.user.uid,
    action: 'CAMBIO DE CONTRASEÑA ENCRIPTADA',
    module: 'users',
    target: targetEmail,
    details: `Contraseña actualizada y encriptada con sal PBKDF2/SHA-512 para el usuario ${targetEmail}`,
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
  });

  res.json({
    success: true,
    message: `Contraseña de ${targetEmail} actualizada y encriptada exitosamente.`
  });
});

// Actualizar rol de usuario (admin o data_operator)
app.put('/api/admin/users/:email/role', requireAuth, requireOperator, (req, res) => {
  const targetEmail = (req.params.email || '').trim().toLowerCase();
  const { role } = req.body || {};

  if (!getAllowedOperatorEmails().includes(targetEmail)) {
    return res.status(404).json({ error: 'Usuario no encontrado entre los operadores autorizados.' });
  }

  const allowedRoles = ['admin', 'data_operator'];
  if (!allowedRoles.includes(role)) {
    return res.status(400).json({ error: 'Rol no válido. Permitidos: admin, data_operator.' });
  }

  const users = getUsersRoles();
  const user = users.find(u => u.email.toLowerCase() === targetEmail);
  if (!user) {
    return res.status(404).json({ error: 'Usuario no encontrado.' });
  }

  user.role = role;
  user.updatedAt = new Date().toISOString();
  saveUsersRoles(users);

  logAudit({
    user: req.user.email,
    userUid: req.user.uid,
    action: 'ACTUALIZACIÓN DE ROL',
    module: 'users',
    target: targetEmail,
    details: `Rol asignado a ${targetEmail}: ${role}`,
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
  });

  res.json({
    success: true,
    message: `Rol actualizado a ${role} para ${targetEmail}`,
    user: {
      id: user.id,
      email: user.email,
      role: user.role
    }
  });
});

// ========================================================
// 5. OPERACIONES MODULARES CRUD (PARA LOS DOS OPERADORES)
// ========================================================

function getModuleRecords(module) {
  const filePath = WHITELIST_JSON_MAP[module];
  if (!filePath) throw new Error(`Módulo '${module}' no reconocido`);

  const data = readJsonFile(filePath);
  if (!data) return [];

  if (module === 'riesgo') {
    if (data.years && data.years['2025'] && Array.isArray(data.years['2025'].instituciones)) {
      return data.years['2025'].instituciones.map((item, index) => ({
        id: item.id || (index + 1),
        ...item
      }));
    }
    return [];
  }

  if (module === 'vehiculos_instituciones') {
    if (data && Array.isArray(data.catalogInstituciones)) {
      return data.catalogInstituciones.map(item => ({
        id: item.nombre,
        ...item
      }));
    }
    return [];
  }

  if (module === 'vehiculos') {
    if (data && Array.isArray(data.vehicles)) {
      return data.vehicles.map((item, index) => ({
        id: item.id || (index + 1),
        ...item
      }));
    } else if (Array.isArray(data)) {
      return data.map((item, index) => ({
        id: item.id || (index + 1),
        ...item
      }));
    }
    return [];
  }

  if (module === 'portal') {
    return [{ id: 1, ...normalizePortalDocument(data) }];
  }

  if (Array.isArray(data)) {
    return data.map((item, index) => ({
      id: item.id || (index + 1),
      ...item
    }));
  }

  return [];
}

function saveModuleRecords(module, records, user = 'sistema', expectedHash = null) {
  const filePath = WHITELIST_JSON_MAP[module];
  if (!filePath) throw new Error(`Módulo '${module}' no reconocido`);

  if (module === 'riesgo') {
    let fullData = readJsonFile(filePath) || { years: { "2025": { instituciones: [] } } };
    if (!fullData.years) fullData.years = {};
    if (!fullData.years['2025']) fullData.years['2025'] = { instituciones: [] };
    fullData.years['2025'].instituciones = records;
    fullData.years['2025'].fechaActualizacion = new Date().toISOString().split('T')[0];
    const total = records.length;
    const cumple = records.filter(i => i.estado === 'cumple').length;
    const noCumple = records.filter(i => i.estado === 'no_cumple' || i.estado === 'En proceso').length;
    const buenas = records.filter(i => i.buenasPracticas === true).length;
    const pCumple = total ? Math.round((cumple / total) * 100) : 0;
    const pNo = total ? Math.round((noCumple / total) * 100) : 0;
    const pBuenas = total ? Math.round((buenas / total) * 100) : 0;
    fullData.years['2025'].ribbonStats = [
      { icono: 'building', valor: total, etiqueta: 'Instituciones' },
      { icono: 'check-circle', valor: `${pCumple}%`, etiqueta: 'Cumplen' },
      { icono: 'loader-2', valor: `${pNo}%`, etiqueta: 'En proceso' },
      { icono: 'star', valor: `${pBuenas}%`, etiqueta: 'Buenas prácticas GRC' },
      { icono: 'clock', valor: '2025', etiqueta: 'Ciclo activo' }
    ];
    return atomicWriteJson(filePath, fullData, expectedHash, user);
  }

  if (module === 'vehiculos_instituciones') {
    let fullData = readJsonFile(filePath) || { catalogInstituciones: [], vehicles: [] };
    fullData.catalogInstituciones = records;
    return atomicWriteJson(filePath, fullData, expectedHash, user);
  }

  if (module === 'vehiculos') {
    let fullData = readJsonFile(filePath) || { catalogInstituciones: [], vehicles: [] };
    fullData.vehicles = records;
    return atomicWriteJson(filePath, fullData, expectedHash, user);
  }

  if (module === 'portal') {
    const singleRecord = records[0] || {};
    const { id, ...portalData } = singleRecord;
    const normalized = normalizePortalDocument(portalData);
    return atomicWriteJson(filePath, normalized, expectedHash, user);
  }

  if (module === 'canales' || module === 'canales-por-la-integridad') {
    records = records.map(item => {
      let count = 0;
      if (item.telefono && String(item.telefono).trim()) count++;
      if (item.correo && String(item.correo).trim()) count++;
      if (item.formulario && String(item.formulario).trim()) count++;
      const dirStr = String(item.direccion || item.ubicacion || '');
      const tipocom = String(item.tipocom || '');
      const hasPresencial = dirStr.trim().length > 0 || (
        tipocom.toLowerCase().includes('presencial') ||
        tipocom.toLowerCase().includes('oficina')
      );
      if (hasPresencial) count++;
      if (item.otro && String(item.otro).trim()) count++;
      return { ...item, canales: count > 0 ? count : 1 };
    });
    return atomicWriteJson(filePath, records, expectedHash, user);
  }

  if (normalizeModuleKey(module) === 'tableros') {
    const today = new Date().toISOString().split('T')[0];
    const normalized = (Array.isArray(records) ? records : []).map(item => {
      const { sector, ...rest } = item || {};
      return {
        ...rest,
        nombre_institucion: String(rest.nombre_institucion || '').trim().slice(0, 300),
        siglas: String(rest.siglas || '').trim().slice(0, 80),
        tipo_dependencia: String(rest.tipo_dependencia || 'Otras dependencias').trim().slice(0, 150),
        dependencia: String(rest.dependencia || '').trim().slice(0, 300),
        link_tablero: String(rest.link_tablero || '').trim().slice(0, 600),
        descripcion: String(rest.descripcion || '').trim(),
        fecha_actualizacion: String(rest.fecha_actualizacion || today).trim().slice(0, 40) || today,
        estado: String(rest.estado || 'Disponible').trim().slice(0, 60) || 'Disponible'
      };
    });
    return atomicWriteJson(filePath, normalized, expectedHash, user);
  }

  if (normalizeModuleKey(module) === 'directorio') {
    const today = new Date().toISOString().split('T')[0];
    const normalized = (Array.isArray(records) ? records : []).map(item => {
      const { departamento, ...rest } = item || {};
      return {
        ...rest,
        nombre_institucion: String(rest.nombre_institucion || '').trim().slice(0, 300),
        siglas: String(rest.siglas || '').trim().slice(0, 80),
        sector: normalizeDirectorioSector(rest.sector),
        correo: String(rest.correo || '').trim().slice(0, 255),
        telefono: String(rest.telefono || '').trim().slice(0, 150),
        direccion: String(rest.direccion || '').trim().slice(0, 500),
        horario_atencion: String(rest.horario_atencion || '').trim().slice(0, 255),
        solicitud_en_linea: Boolean(rest.solicitud_en_linea),
        informacion_publica_oficio: Boolean(rest.informacion_publica_oficio),
        sitio_web: String(rest.sitio_web || '').trim().slice(0, 500),
        latitud: Number.isFinite(Number(rest.latitud)) ? Number(rest.latitud) : 0,
        longitud: Number.isFinite(Number(rest.longitud)) ? Number(rest.longitud) : 0,
        ultima_actualizacion: String(rest.ultima_actualizacion || today).trim().slice(0, 40) || today,
        enlaces_solicitud: Array.isArray(rest.enlaces_solicitud)
          ? rest.enlaces_solicitud.map(u => String(u || '').trim()).filter(Boolean).slice(0, 5)
          : [],
        enlaces_oficio: Array.isArray(rest.enlaces_oficio)
          ? rest.enlaces_oficio.map(u => String(u || '').trim()).filter(Boolean).slice(0, 5)
          : []
      };
    });
    return atomicWriteJson(filePath, normalized, expectedHash, user);
  }

  return atomicWriteJson(filePath, records, expectedHash, user);
}

function normalizeDirectorioSector(raw) {
  const v = String(raw || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!v) return 'Otras dependencias';
  if (v.includes('ministerio')) return 'Ministerios';
  if (v.includes('secretar')) return 'Secretarías';
  if (v.includes('gobernacion')) return 'Gobernaciones Departamentales';
  return 'Otras dependencias';
}

function sanitizeDirectorioMutationPayload(rawBody, { isCreate = false } = {}) {
  const src = rawBody && typeof rawBody === 'object' ? rawBody : {};
  const today = new Date().toISOString().split('T')[0];
  const out = {};

  if (isCreate || src.nombre_institucion !== undefined) {
    const nombre = String(src.nombre_institucion || '').trim();
    if (!nombre || nombre.length < 3) {
      throw new Error('El nombre de la institución es obligatorio (mínimo 3 caracteres).');
    }
    if (nombre.length > 300) {
      throw new Error('El nombre de la institución excede el máximo de 300 caracteres.');
    }
    out.nombre_institucion = nombre;
  }

  if (isCreate || src.siglas !== undefined) {
    const siglas = String(src.siglas || '').trim();
    if (isCreate && !siglas) {
      throw new Error('Las siglas de la institución son obligatorias.');
    }
    out.siglas = siglas.slice(0, 80);
  }

  if (isCreate || src.sector !== undefined) {
    out.sector = normalizeDirectorioSector(src.sector);
  }

  if (isCreate || src.correo !== undefined) {
    out.correo = String(src.correo || '').trim().slice(0, 255);
  }

  if (isCreate || src.telefono !== undefined) {
    out.telefono = String(src.telefono || '').trim().slice(0, 150);
  }

  if (isCreate || src.direccion !== undefined) {
    out.direccion = String(src.direccion || '').trim().slice(0, 500);
  }

  if (isCreate || src.horario_atencion !== undefined) {
    out.horario_atencion = String(src.horario_atencion || '').trim().slice(0, 255);
  }

  if (isCreate || src.sitio_web !== undefined) {
    const web = String(src.sitio_web || '').trim();
    if (web && !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(web)) {
      throw new Error('El sitio web institucional debe iniciar con http:// o https://.');
    }
    if (web.length > 500) {
      throw new Error('El sitio web institucional excede el máximo de 500 caracteres.');
    }
    out.sitio_web = web;
  }

  if (isCreate || src.latitud !== undefined) {
    out.latitud = Number.isFinite(Number(src.latitud)) ? Number(src.latitud) : 0;
  }

  if (isCreate || src.longitud !== undefined) {
    out.longitud = Number.isFinite(Number(src.longitud)) ? Number(src.longitud) : 0;
  }

  const sanitizeLinksList = (list, label) => {
    const clean = (Array.isArray(list) ? list : [])
      .map(u => String(u || '').trim())
      .filter(Boolean)
      .slice(0, 5);
    for (const url of clean) {
      if (!/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(url)) {
        throw new Error(`El enlace de ${label} '${url}' debe iniciar con http:// o https://.`);
      }
    }
    return clean;
  };

  if (isCreate || src.enlaces_solicitud !== undefined) {
    out.enlaces_solicitud = sanitizeLinksList(src.enlaces_solicitud, 'solicitud en línea');
  }

  if (isCreate || src.enlaces_oficio !== undefined) {
    out.enlaces_oficio = sanitizeLinksList(src.enlaces_oficio, 'información de oficio');
  }

  if (isCreate || src.solicitud_en_linea !== undefined || src.enlaces_solicitud !== undefined) {
    out.solicitud_en_linea = Boolean(src.solicitud_en_linea) || (Array.isArray(out.enlaces_solicitud) && out.enlaces_solicitud.length > 0);
  }

  if (isCreate || src.informacion_publica_oficio !== undefined || src.enlaces_oficio !== undefined) {
    out.informacion_publica_oficio = Boolean(src.informacion_publica_oficio) || (Array.isArray(out.enlaces_oficio) && out.enlaces_oficio.length > 0);
  }

  // Fecha de actualización automática generada en el servidor (departamento omitido)
  out.ultima_actualizacion = today;
  return out;
}

function sanitizeTableroMutationPayload(rawBody, { isCreate = false } = {}) {
  const src = rawBody && typeof rawBody === 'object' ? rawBody : {};
  const today = new Date().toISOString().split('T')[0];
  const out = {};

  if (isCreate || src.nombre_institucion !== undefined) {
    const nombre = String(src.nombre_institucion || '').trim();
    if (!nombre || nombre.length < 3) {
      throw new Error('El nombre de la institución es obligatorio (mínimo 3 caracteres).');
    }
    if (nombre.length > 300) {
      throw new Error('El nombre de la institución excede el máximo de 300 caracteres.');
    }
    out.nombre_institucion = nombre;
  }

  if (isCreate || src.siglas !== undefined) {
    out.siglas = String(src.siglas || '').trim().slice(0, 80);
  }

  if (isCreate || src.tipo_dependencia !== undefined) {
    out.tipo_dependencia = String(src.tipo_dependencia || 'Otras dependencias').trim().slice(0, 150) || 'Otras dependencias';
  }

  if (isCreate || src.dependencia !== undefined) {
    const dep = String(src.dependencia || '').trim();
    if (dep.length > 300) {
      throw new Error('La dependencia excede el máximo de 300 caracteres.');
    }
    out.dependencia = dep;
  }

  if (isCreate || src.link_tablero !== undefined) {
    const link = String(src.link_tablero || '').trim();
    if (isCreate && !link) {
      throw new Error('La URL del tablero es obligatoria.');
    }
    if (link && !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(link)) {
      throw new Error('La URL del tablero debe iniciar con http:// o https://.');
    }
    if (link.length > 600) {
      throw new Error('La URL del tablero excede el máximo de 600 caracteres.');
    }
    out.link_tablero = link;
  }

  if (isCreate || src.descripcion !== undefined) {
    out.descripcion = String(src.descripcion || '').trim();
  }

  if (isCreate || src.estado !== undefined) {
    out.estado = String(src.estado || 'Disponible').trim().slice(0, 60) || 'Disponible';
  }

  // Fecha de actualización automática generada en el servidor
  out.fecha_actualizacion = today;
  return out;
}

function sanitizeVehiculoMutationPayload(rawBody, { isCreate = false } = {}) {
  const src = rawBody && typeof rawBody === 'object' ? rawBody : {};
  const out = {};

  if (isCreate || src.plate !== undefined) {
    const plate = String(src.plate || '').trim().toUpperCase();
    if (!plate || plate.length < 4) {
      throw new Error('El número de placa es obligatorio (mínimo 4 caracteres).');
    }
    if (plate.length > 40) {
      throw new Error('El número de placa excede el máximo de 40 caracteres.');
    }
    out.plate = plate;
  }

  if (isCreate || src.plateType !== undefined) {
    out.plateType = String(src.plateType || 'O').trim().toUpperCase().slice(0, 20) || 'O';
  }

  if (isCreate || src.department !== undefined) {
    const dept = String(src.department || '').trim();
    if (!dept || dept.length < 2) {
      throw new Error('El nombre de la institución es obligatorio.');
    }
    if (dept.length > 300) {
      throw new Error('El nombre de la institución excede el máximo de 300 caracteres.');
    }
    out.department = dept;
  }

  if (isCreate || src.tipoInst !== undefined) {
    out.tipoInst = String(src.tipoInst || 'Ministerio').trim().slice(0, 120) || 'Ministerio';
  }

  if (isCreate || src.brand !== undefined) {
    out.brand = String(src.brand || '').trim().slice(0, 120);
  }

  if (isCreate || src.model !== undefined) {
    out.model = String(src.model || '').trim().slice(0, 120);
  }

  if (isCreate || src.color !== undefined) {
    out.color = String(src.color || '').trim().slice(0, 80);
  }

  if (isCreate || src.year !== undefined) {
    const rawYear = src.year;
    if (rawYear !== undefined && rawYear !== null && String(rawYear).trim() !== '') {
      const parsedYear = Number(rawYear);
      if (!Number.isFinite(parsedYear) || parsedYear < 1900 || parsedYear > 2035) {
        throw new Error('El año del vehículo debe estar comprendido entre 1900 y 2035.');
      }
      out.year = Math.trunc(parsedYear);
    } else if (isCreate) {
      out.year = new Date().getFullYear();
    }
  }

  if (isCreate || src.authorizedUse !== undefined) {
    out.authorizedUse = String(src.authorizedUse || '').trim().slice(0, 300);
  }

  // Compatibilidad SQL / esquema heredado sin exponer ISCV ni estado operativo en formularios
  if (isCreate) {
    out.status = 'Activo';
    out.iscvMoroso = false;
    out.multas = 0;
  }

  // Fecha de última actualización automática generada en el servidor
  out.lastUpdate = new Date().toISOString();
  return out;
}

const storageConfig = new StorageConfigManager(DATA_DIR);

const hybridStorage = createHybridStorage({
  storageConfig,
  whitelistJsonMap: WHITELIST_JSON_MAP,
  readJsonFile,
  computeFileHash,
  getJsonModuleRecords: getModuleRecords,
  saveJsonModuleRecords: saveModuleRecords
});

const RESERVED_MODULES = ['auth', 'dashboard', 'raw-json', 'files', 'audit', 'users', 'security-policies', 'chatbot', 'admin', 'ui', 'portal', 'multilingual-guide', 'sync'];

app.get('/api/modules', (req, res) => {
  res.json(['canales', 'directorio', 'tableros', 'riesgo', 'portal']);
});

// ========================================================
// 5.B GESTIÓN DE ALMACENAMIENTO HÍBRIDO (JSON + SQL MYSQL/MARIADB)
// ========================================================

const FIREBASE_MODULE_PRIMARY_COLLECTION = {
  canales: 'pia_canales_integridad',
  directorio: 'pia_directorio_acceso',
  tableros: 'pia_tableros_gobierno',
  riesgo: 'pia_riesgo_instituciones',
  vehiculos: 'pia_vehiculos',
  portal: 'pia_portal_metricas'
};

function cleanFirebaseTokenHeader(val) {
  if (!val || typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length > 20 ? trimmed : null;
}

async function buildStorageStatusPayload({ refreshFirebase = false } = {}) {
  const config = storageConfig.getConfig();
  const [schemaStatus, firebaseStatus] = await Promise.all([
    inspectSchemaStatus(),
    inspectFirebaseStorageStatus({ refresh: refreshFirebase })
  ]);
  const sqlCountsByTable = {};
  for (const t of schemaStatus.tables || []) {
    sqlCountsByTable[t.table] = t;
  }

  const modules = CONFIGURABLE_MODULES.map(mod => {
    const activeSource = storageConfig.resolveModuleSource(mod.key);
    const jsonCount = hybridStorage.countJsonRecords(mod.key);
    const sqlReady = isModuleSqlReady(schemaStatus, mod.key);
    const firebaseReady = isModuleFirebaseReady(firebaseStatus, mod.key);

    let sqlCount = 0;
    if (mod.key === 'riesgo') {
      sqlCount = sqlCountsByTable['pia_riesgo_instituciones']?.rowCount || 0;
    } else if (mod.key === 'vehiculos') {
      sqlCount = sqlCountsByTable['pia_vehiculos']?.rowCount || 0;
    } else {
      const primaryTable = mod.sqlTables[0];
      sqlCount = sqlCountsByTable[primaryTable]?.rowCount || 0;
    }

    const fbCol = FIREBASE_MODULE_PRIMARY_COLLECTION[mod.key];
    const firebaseCount = fbCol && typeof firebaseStatus.counts?.[fbCol] === 'number'
      ? firebaseStatus.counts[fbCol]
      : 0;

    return {
      key: mod.key,
      label: mod.label,
      jsonFile: `/${mod.jsonFile}`,
      sqlTables: mod.sqlTables,
      firebaseCollections: mod.firebaseCollections || [],
      activeSource,
      configuredSource: config.modules[mod.key] || 'json',
      jsonCount,
      sqlCount,
      sqlReady,
      firebaseCount,
      firebaseReady
    };
  });

  return {
    config,
    sqlConfigured: isSqlConfigured(),
    firebaseConfigured: isFirebaseConfigured(),
    firebase: firebaseStatus,
    envConfig: dbManager.getSanitizedConfig(),
    schema: schemaStatus,
    modules
  };
}

app.get('/api/admin/storage/status', requireAuth, requireOperator, requireDatabaseAccess, async (req, res) => {
  try {
    const refreshFirebase = req.query?.refresh === '1';
    const payload = await buildStorageStatusPayload({ refreshFirebase });
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Error consultando el estado de almacenamiento.' });
  }
});

app.get('/api/admin/storage/connection', requireAuth, requireOperator, requireDatabaseAccess, async (req, res) => {
  try {
    const diagnostics = await dbManager.testConnection({ reloadEnv: false });
    res.json({
      success: true,
      configured: diagnostics.envConfig.configured,
      connected: diagnostics.success,
      connection: diagnostics.connection,
      envConfig: diagnostics.envConfig
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message || 'Error consultando configuración de conexión SQL.' });
  }
});

app.post('/api/admin/storage/sql/reload-env', requireAuth, requireOperator, requireDatabaseAccess, async (req, res) => {
  try {
    const diagnostics = await dbManager.testConnection({ reloadEnv: true });
    const fullStatus = await buildStorageStatusPayload();

    logAudit({
      user: req.user.email,
      userOid: req.user.uid,
      userRole: req.user.role,
      action: 'RECARGA CONFIGURACIÓN SQL (.ENV)',
      module: 'database',
      target: diagnostics.envConfig.envFileName || '.env',
      details: `Variables .env recargadas. Configurada: ${diagnostics.envConfig.configured ? 'Sí' : 'No'} | Conexión activa: ${diagnostics.success ? 'Sí' : 'No'}`,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    res.json({
      success: true,
      reloaded: diagnostics.reloaded,
      connected: diagnostics.success,
      connection: diagnostics.connection,
      envConfig: diagnostics.envConfig,
      ...fullStatus
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message || 'Error recargando variables .env de conexión SQL.' });
  }
});

app.post('/api/admin/storage/sql/test', requireAuth, requireOperator, requireDatabaseAccess, async (req, res) => {
  try {
    const reloadEnv = Boolean(req.body?.reloadEnv);
    const diagnostics = await dbManager.testConnection({ reloadEnv });
    const schema = await inspectSchemaStatus();
    res.json({
      success: diagnostics.connection.connected,
      reloaded: diagnostics.reloaded,
      connection: diagnostics.connection,
      envConfig: diagnostics.envConfig,
      schema
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message || 'Error al probar conexión SQL.' });
  }
});

app.post('/api/admin/storage/sql/init', requireAuth, requireOperator, requireDatabaseAccess, async (req, res) => {
  try {
    const result = await initializeDatabaseSchema();
    invalidateSqlTableCache();
    if (!result.success) {
      return res.status(400).json(result);
    }

    logAudit({
      user: req.user.email,
      userOid: req.user.uid,
      userRole: req.user.role,
      action: 'INICIALIZACIÓN DE BASE DE DATOS SQL',
      module: 'database',
      target: result.database || 'pia_db',
      details: `Estructura SQL inicializada/verificada (${result.tablesFound}/${result.totalTables} tablas listas).`,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    const fullStatus = await buildStorageStatusPayload();
    res.json({
      success: true,
      message: `Base de datos '${result.database}' verificada e inicializada (${result.tablesFound}/${result.totalTables} tablas listas).`,
      ...fullStatus
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message || 'Error inicializando estructura SQL.' });
  }
});

app.put('/api/admin/storage/config', requireAuth, requireOperator, requireDatabaseAccess, async (req, res) => {
  try {
    const { mode, modules } = req.body || {};
    if (!VALID_STORAGE_MODES.includes(mode)) {
      return res.status(400).json({ error: 'Modalidad inválida. Valores permitidos: json, sql, firebase, hybrid.' });
    }

    const currentConfig = storageConfig.getConfig();
    const targetModules = {};
    for (const mod of CONFIGURABLE_MODULES) {
      if (mode === 'json') {
        targetModules[mod.key] = 'json';
      } else if (mode === 'sql') {
        targetModules[mod.key] = 'sql';
      } else if (mode === 'firebase') {
        targetModules[mod.key] = 'firebase';
      } else {
        const candidate = modules && modules[mod.key] ? String(modules[mod.key]).toLowerCase() : (currentConfig.modules[mod.key] || 'json');
        if (!VALID_SOURCES.includes(candidate)) {
          return res.status(400).json({ error: `Fuente inválida para '${mod.key}'. Permitido: json, sql o firebase.` });
        }
        targetModules[mod.key] = candidate;
      }
    }

    const sqlModulesRequested = Object.entries(targetModules)
      .filter(([, src]) => src === 'sql')
      .map(([k]) => k);
    const firebaseModulesRequested = Object.entries(targetModules)
      .filter(([, src]) => src === 'firebase')
      .map(([k]) => k);

    if (sqlModulesRequested.length > 0) {
      const schemaStatus = await inspectSchemaStatus();
      if (!schemaStatus.connection?.connected) {
        return res.status(400).json({
          error: schemaStatus.connection?.error || 'No se puede activar almacenamiento SQL sin conexión activa a MySQL/MariaDB.'
        });
      }
      const missingForModules = sqlModulesRequested.filter(m => !isModuleSqlReady(schemaStatus, m));
      if (missingForModules.length > 0) {
        return res.status(400).json({
          error: `Debe inicializar primero las tablas SQL antes de activar SQL en: ${missingForModules.join(', ')}.`
        });
      }
    }

    if (firebaseModulesRequested.length > 0) {
      const firebaseStatus = await inspectFirebaseStorageStatus({ refresh: true });
      if (!firebaseStatus.configured || !firebaseStatus.connected) {
        return res.status(400).json({
          error: firebaseStatus.error || 'No se puede activar Firebase sin conexión verificada a Firestore.'
        });
      }
      const missingFirebase = firebaseModulesRequested.filter(m => !isModuleFirebaseReady(firebaseStatus, m));
      if (missingFirebase.length > 0) {
        return res.status(400).json({
          error: `Debe crear/poblar primero las 28 colecciones relacionales en Firebase antes de activar Firebase en: ${missingFirebase.join(', ')}.`
        });
      }
    }

    const saved = storageConfig.saveConfig({ mode, modules: targetModules }, req.user.email);
    invalidateFirebaseCache();

    logAudit({
      user: req.user.email,
      userOid: req.user.uid,
      userRole: req.user.role,
      action: 'CAMBIO MODALIDAD DE ALMACENAMIENTO',
      module: 'database',
      target: 'storage_config.json',
      details: `Modalidad: ${saved.mode.toUpperCase()} | SQL: ${sqlModulesRequested.length > 0 ? sqlModulesRequested.join(', ') : 'ninguno'} | Firebase: ${firebaseModulesRequested.length > 0 ? firebaseModulesRequested.join(', ') : 'ninguno'}`,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    const fullStatus = await buildStorageStatusPayload({ refreshFirebase: true });
    res.json({
      success: true,
      message: `Modalidad de almacenamiento actualizada a '${saved.mode.toUpperCase()}'.`,
      ...fullStatus
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Error actualizando la configuración de almacenamiento.' });
  }
});

app.post('/api/admin/storage/migrate/json-to-sql', requireAuth, requireOperator, requireDatabaseAccess, async (req, res) => {
  try {
    const { modules, conflictMode, confirmOverwrite } = req.body || {};
    const report = await importJsonToSql({
      modules,
      conflictMode,
      confirmOverwrite: confirmOverwrite === true,
      executedBy: req.user.email,
      backupsDir: BACKUPS_DIR,
      whitelistJsonMap: WHITELIST_JSON_MAP,
      readJsonFile
    });

    logAudit({
      user: req.user.email,
      userOid: req.user.uid,
      userRole: req.user.role,
      action: 'IMPORTACIÓN JSON A SQL',
      module: 'database',
      target: (report.modules || []).map(m => m.module).join(','),
      details: `Insertados: ${report.summary.inserted}, Actualizados: ${report.summary.updated}, Omitidos: ${report.summary.skipped}, Errores: ${report.summary.errors}`,
      backupCreated: report.backupFolder,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    res.json(report);
  } catch (err) {
    res.status(err.statusCode || 500).json({ success: false, error: err.message });
  }
});

app.post('/api/admin/storage/migrate/sql-to-json', requireAuth, requireOperator, requireDatabaseAccess, async (req, res) => {
  try {
    const { modules, exportMode, confirmOverwrite } = req.body || {};
    const report = await exportSqlToJson({
      modules,
      exportMode,
      confirmOverwrite: confirmOverwrite === true,
      executedBy: req.user.email,
      backupsDir: BACKUPS_DIR,
      whitelistJsonMap: WHITELIST_JSON_MAP,
      atomicWriteJson
    });

    logAudit({
      user: req.user.email,
      userOid: req.user.uid,
      userRole: req.user.role,
      action: 'EXPORTACIÓN SQL A JSON',
      module: 'database',
      target: (report.modules || []).map(m => m.module).join(','),
      details: `Modo: ${report.exportMode}, Registros exportados: ${report.summary.exportedRecords}, Archivos escritos: ${report.summary.writtenFiles}`,
      backupCreated: report.backupFolder,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    res.json(report);
  } catch (err) {
    res.status(err.statusCode || 500).json({ success: false, error: err.message });
  }
});

app.get('/api/admin/storage/migrations', requireAuth, requireOperator, requireDatabaseAccess, async (req, res) => {
  try {
    if (!isSqlConfigured()) return res.json([]);
    const pool = getSqlPool();
    const [rows] = await pool.execute(
      'SELECT id, direction, module_name, conflict_mode, inserted_count, updated_count, skipped_count, error_count, backup_ref, executed_by, details, executed_at FROM pia_storage_migrations ORDER BY id DESC LIMIT 30'
    );
    res.json(rows || []);
  } catch (_) {
    res.json([]);
  }
});

app.post('/api/admin/storage/migrate/texts-to-sql', requireAuth, requireOperator, requireDatabaseAccess, async (req, res) => {
  try {
    if (!isSqlConfigured()) {
      return res.status(400).json({ success: false, error: 'La conexión SQL no está configurada en el servidor (.env).' });
    }
    const schemaStatus = await inspectSchemaStatus();
    if (!schemaStatus.connection?.connected) {
      return res.status(503).json({ success: false, error: schemaStatus.connection?.error || 'No existe conexión activa con MySQL/MariaDB.' });
    }
    const user = req.user.email || req.user.upn || 'admin';
    const report = { texts: [], multilingual: false, canalesConfig: false, uiConfig: false, mediaAssets: 0 };

    if (await areSqlTablesReady(['pia_site_texts'])) {
      const portalLocal = readPortalTextsState();
      await writeSiteTextsToSql('portal', portalLocal.doc.overrides, portalLocal.doc.updatedBy || user, portalLocal.doc.updatedAt);
      report.texts.push({ module: 'portal', count: Object.keys(portalLocal.doc.overrides).length });
      for (const modKey of TEXT_MODULES_ORDER) {
        const modLocal = readModuleTextsState(modKey);
        await writeSiteTextsToSql(modLocal.def.key, modLocal.doc.overrides, modLocal.doc.updatedBy || user, modLocal.doc.updatedAt);
        report.texts.push({ module: modLocal.def.key, count: Object.keys(modLocal.doc.overrides).length });
      }
      const visLocal = getPagesVisibility();
      const visSqlMap = Object.fromEntries(
        VALID_PORTAL_PAGE_KEYS.map(k => [k, visLocal.pages[k] ? 'true' : 'false'])
      );
      await writeSiteTextsToSql('pages_visibility', visSqlMap, visLocal.updatedBy || user, visLocal.updatedAt);
      report.pagesVisibility = true;
    }

    if (await areSqlTablesReady(['pia_multilingual_guide'])) {
      const mgLocal = readMultilingualGuideState();
      await writeFullMultilingualToSql(mgLocal.doc, mgLocal.doc.updatedBy || user);
      report.multilingual = true;
    }

    if (await areSqlTablesReady(['pia_canales_config'])) {
      const canalesLocal = getCanalesSettings();
      await writeCanalesConfigToSql({ ...canalesLocal, updatedBy: canalesLocal.updatedBy || user });
      report.canalesConfig = true;
    }

    if (await areSqlTablesReady(['pia_modules_ui_kpis', 'pia_modules_ui_backgrounds', 'pia_modules_ui_section_images'])) {
      const uiLocal = readModulesUiConfig();
      await writeModulesUiConfigToSql(uiLocal.config, uiLocal.config.updatedBy || user);
      report.uiConfig = true;
    }

    if (await areSqlTablesReady(['pia_ui_media_assets'])) {
      const seen = new Set();
      for (const dir of [DATA_UPLOADS_BG_DIR, UPLOADS_BG_DIR]) {
        if (!fs.existsSync(dir)) continue;
        for (const fname of fs.readdirSync(dir)) {
          if (seen.has(fname) || !/\.(png|jpe?g|webp)$/i.test(fname)) continue;
          const full = path.join(dir, fname);
          if (!fs.statSync(full).isFile()) continue;
          seen.add(fname);
          const buf = fs.readFileSync(full);
          const ext = path.extname(fname).toLowerCase();
          const mimeType = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : 'image/jpeg');
          await saveUiMediaAssetToSql({ filename: fname, mimeType, sizeBytes: buf.length, buffer: buf, uploadedBy: user });
          report.mediaAssets++;
        }
      }
    }

    logAudit({
      user: req.user.email,
      userOid: req.user.uid,
      userRole: req.user.role,
      action: 'MIGRACIÓN TEXTOS Y RECURSOS A SQL',
      module: 'database',
      target: 'pia_site_texts, pia_multilingual_guide, pia_modules_ui_*, pia_ui_media_assets',
      details: `Textos (${report.texts.length}), multilingüe (${report.multilingual}), UI (${report.uiConfig}), imágenes (${report.mediaAssets}) sincronizados a SQL`,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    res.json({ success: true, report });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message || 'Error migrando textos y recursos hacia SQL.' });
  }
});

app.get('/api/admin/storage/install-assets', requireAuth, requireOperator, requireDatabaseAccess, (req, res) => {
  try {
    const sqlPath = path.join(__dirname, 'sql', '01_schema_mysql.sql');
    const sqlSeedPath = path.join(__dirname, 'sql', '02_seed_initial_config.sql');
    const sqlTextsPath = path.join(__dirname, 'sql', '03_texts_and_resources_mysql.sql');
    const currentSqlPath = path.join(__dirname, 'sql', 'pia_diseno_bd_actual_mysql.sql');
    const envExamplePath = path.join(__dirname, '.env.example');
    const guidePath = path.join(__dirname, 'docs', 'GUIA_INSTALACION_WINDOWS_SQL.md');
    const migrationGuidePath = path.join(__dirname, 'docs', 'GUIA_DISENO_SQL_Y_MIGRACION.md');
    const readmePath = path.join(__dirname, 'README.md');
    const deployPs1Path = path.join(__dirname, 'deploy-iis.ps1');
    const deployLinuxPath = path.join(__dirname, 'deploy-linux.sh');
    const webConfigPath = path.join(__dirname, 'web.config');
    const migrateScriptPath = path.join(__dirname, 'admin', 'scripts', 'migrate_json_to_sql.js');
    const initConfigScriptPath = path.join(__dirname, 'admin', 'scripts', 'init_pia_config.js');

    const sqlScript = fs.existsSync(sqlPath) ? fs.readFileSync(sqlPath, 'utf8') : '';
    const sqlSeedScript = fs.existsSync(sqlSeedPath) ? fs.readFileSync(sqlSeedPath, 'utf8') : '';
    const sqlTextsScript = fs.existsSync(sqlTextsPath) ? fs.readFileSync(sqlTextsPath, 'utf8') : '';
    const currentSqlDesignScript = fs.existsSync(currentSqlPath) ? fs.readFileSync(currentSqlPath, 'utf8') : '';
    const envTemplate = fs.existsSync(envExamplePath) ? fs.readFileSync(envExamplePath, 'utf8') : '';
    const guideMarkdown = fs.existsSync(guidePath) ? fs.readFileSync(guidePath, 'utf8') : '';
    const migrationGuideMarkdown = fs.existsSync(migrationGuidePath) ? fs.readFileSync(migrationGuidePath, 'utf8') : '';
    const readmeMarkdown = fs.existsSync(readmePath) ? fs.readFileSync(readmePath, 'utf8') : '';
    const deployPs1 = fs.existsSync(deployPs1Path) ? fs.readFileSync(deployPs1Path, 'utf8') : '';
    const deployLinuxSh = fs.existsSync(deployLinuxPath) ? fs.readFileSync(deployLinuxPath, 'utf8') : '';
    const webConfig = fs.existsSync(webConfigPath) ? fs.readFileSync(webConfigPath, 'utf8') : '';
    const migrateScript = fs.existsSync(migrateScriptPath) ? fs.readFileSync(migrateScriptPath, 'utf8') : '';
    const initConfigScript = fs.existsSync(initConfigScriptPath) ? fs.readFileSync(initConfigScriptPath, 'utf8') : '';

    res.json({
      success: true,
      tableCount: 18,
      sqlTextsTableCount: 3,
      totalTableCount: 21,
      currentSqlTableCount: 28,
      currentSqlViewCount: 2,
      sqlScript,
      sqlSeedScript,
      sqlTextsScript,
      currentSqlDesignScript,
      envTemplate,
      guideMarkdown,
      migrationGuideMarkdown,
      readmeMarkdown,
      deployPs1,
      deployLinuxSh,
      webConfig,
      migrateScript,
      initConfigScript,
      fileNames: {
        sql: '01_schema_mysql.sql',
        sqlSeed: '02_seed_initial_config.sql',
        sqlTexts: '03_texts_and_resources_mysql.sql',
        currentSql: 'pia_diseno_bd_actual_mysql.sql',
        env: '.env.example',
        guide: 'GUIA_INSTALACION_WINDOWS_SQL.md',
        migrationGuide: 'GUIA_DISENO_SQL_Y_MIGRACION.md',
        readme: 'README.md',
        deployPs1: 'deploy-iis.ps1',
        deployLinuxSh: 'deploy-linux.sh',
        webConfig: 'web.config',
        migrateScript: 'migrate_json_to_sql.js',
        initConfigScript: 'init_pia_config.js'
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'No fue posible cargar los artefactos de instalación del servidor.' });
  }
});

// Exportación normalizada de las 28 tablas relacionales para preparar/poblar Firebase Firestore (sin vincular lectura pública)
app.get('/api/admin/firebase/relational-payload', requireAuth, requireOperator, requireDatabaseAccess, async (req, res) => {
  try {
    const toSafeDocId = (prefix, rawId, idx = 0) => {
      const cleaned = String(rawId ?? '')
        .trim()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '');
      const base = `${prefix}_${cleaned || String(idx + 1)}`;
      return base.slice(0, 120);
    };
    const toStr = (v, maxLen = 500) => {
      if (v === null || v === undefined) return '';
      return String(v).slice(0, maxLen);
    };
    const toInt = (v, min = 0, max = 1000000000, fallback = 0) => {
      const n = Number.parseInt(v, 10);
      if (!Number.isFinite(n)) return fallback;
      return Math.max(min, Math.min(max, n));
    };
    const toNum = (v, min = -180, max = 180, fallback = 0) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return fallback;
      return Math.max(min, Math.min(max, n));
    };
    const toBool = (v) => Boolean(v === true || v === 1 || v === '1' || v === 'true' || v === 'Sí' || v === 'si');
    const parseIsoBool = (v) => {
      if (typeof v === 'boolean') return v;
      const s = String(v ?? '').trim().toLowerCase();
      return s === 'true' || s === '1' || s === 'sí' || s === 'si';
    };

    const tables = {};

    // 1. pia_canales_integridad
    const canalesRaw = Array.isArray(readJsonFile(DATASET_CANALES_FILE)) ? readJsonFile(DATASET_CANALES_FILE) : [];
    tables.pia_canales_integridad = canalesRaw.map((row, i) => ({
      docId: toSafeDocId('canal', row.id ?? i + 1, i),
      id: toInt(row.id ?? i + 1, 0, 1000000, i + 1),
      institucion: toStr(row.institucion || `Institución ${i + 1}`, 300),
      tipo: normalizeDirectorioSector(row.tipo),
      canales: toInt(row.canales, 0, 500, 1),
      correo: toStr(row.correo, 300),
      telefono: toStr(row.telefono, 200),
      formulario: toStr(row.formulario, 700),
      tipocom: toStr(row.tipocom, 250),
      otro: toStr(row.otro, 600),
      direccion: toStr(row.direccion, 600),
      ubicacion: toStr(row.ubicacion, 600),
      horario: toStr(row.horario, 300),
      protocolo_actuacion: parseIsoBool(row['Protocolo de actuación'] ?? row.protocolo_actuacion)
    }));

    // 2. pia_directorio_acceso + 2.1 pia_directorio_enlaces
    const dirRaw = Array.isArray(readJsonFile(DATASET_DIRECTORIO_FILE)) ? readJsonFile(DATASET_DIRECTORIO_FILE) : [];
    const dirDocIdMap = new Map();
    tables.pia_directorio_acceso = [];
    tables.pia_directorio_enlaces = [];
    dirRaw.forEach((row, i) => {
      const numericId = toInt(row.id ?? i + 1, 0, 1000000, i + 1);
      const docId = toSafeDocId('dir', numericId, i);
      dirDocIdMap.set(numericId, docId);
      tables.pia_directorio_acceso.push({
        docId,
        id: numericId,
        nombre_institucion: toStr(row.nombre_institucion || `Institución ${i + 1}`, 300),
        siglas: toStr(row.siglas, 100),
        sector: normalizeDirectorioSector(row.sector),
        correo: toStr(row.correo, 300),
        telefono: toStr(row.telefono, 200),
        direccion: toStr(row.direccion, 600),
        horario_atencion: toStr(row.horario_atencion, 300),
        solicitud_en_linea: parseIsoBool(row.solicitud_en_linea),
        informacion_publica_oficio: parseIsoBool(row.informacion_publica_oficio),
        sitio_web: toStr(row.sitio_web, 600),
        latitud: toNum(row.latitud, -90, 90, 0),
        longitud: toNum(row.longitud, -180, 180, 0),
        ultima_actualizacion: toStr(row.ultima_actualizacion, 50)
      });
      const enlacesSol = Array.isArray(row.enlaces_solicitud) ? row.enlaces_solicitud : [];
      enlacesSol.forEach((item, idx) => {
        const urlStr = typeof item === 'string' ? item : (item?.url || '');
        if (!urlStr) return;
        tables.pia_directorio_enlaces.push({
          docId: toSafeDocId('enlace', `${numericId}_sol_${idx + 1}`, idx),
          fk_directorio_doc_id: docId,
          directorio_id: numericId,
          tipo_enlace: 'solicitud',
          url: toStr(urlStr, 800) || '#',
          orden: toInt(idx + 1, 0, 500, idx + 1)
        });
      });
      const enlacesOf = Array.isArray(row.enlaces_oficio) ? row.enlaces_oficio : [];
      enlacesOf.forEach((item, idx) => {
        const urlStr = typeof item === 'string' ? item : (item?.url || '');
        if (!urlStr) return;
        tables.pia_directorio_enlaces.push({
          docId: toSafeDocId('enlace', `${numericId}_of_${idx + 1}`, idx),
          fk_directorio_doc_id: docId,
          directorio_id: numericId,
          tipo_enlace: 'oficio',
          url: toStr(urlStr, 800) || '#',
          orden: toInt(idx + 1, 0, 500, idx + 1)
        });
      });
    });

    // 3. pia_tableros_gobierno
    const tabRaw = Array.isArray(readJsonFile(DATASET_TABLEROS_FILE)) ? readJsonFile(DATASET_TABLEROS_FILE) : [];
    tables.pia_tableros_gobierno = tabRaw.map((row, i) => ({
      docId: toSafeDocId('tab', row.id ?? i + 1, i),
      id: toInt(row.id ?? i + 1, 0, 1000000, i + 1),
      nombre_institucion: toStr(row.nombre_institucion || `Institución ${i + 1}`, 300),
      siglas: toStr(row.siglas, 100),
      tipo_dependencia: normalizeDirectorioSector(row.tipo_dependencia || row.sector),
      dependencia: toStr(row.dependencia, 350),
      link_tablero: toStr(row.link_tablero, 700),
      descripcion: toStr(row.descripcion, 2000),
      fecha_actualizacion: toStr(row.fecha_actualizacion, 50),
      estado: toStr(row.estado || 'Disponible', 80)
    }));

    // 4. pia_riesgo_ciclos, pia_riesgo_instituciones, pia_riesgo_frecuentes
    const riesgoRaw = readJsonFile(DATASET_RIESGO_FILE) || { years: {}, riesgosFrecuentes: [] };
    tables.pia_riesgo_ciclos = [];
    tables.pia_riesgo_instituciones = [];
    const yearsEntries = Object.entries(riesgoRaw.years || {});
    yearsEntries.forEach(([anioKey, yObj], idx) => {
      const anio = toStr(anioKey, 12) || String(2025 + idx);
      const cicloDocId = toSafeDocId('ciclo', anio, idx);
      const ribbon = Array.isArray(yObj?.ribbonStats)
        ? yObj.ribbonStats.slice(0, 20).map(s => ({
            label: toStr(s?.label, 120),
            value: toStr(s?.value, 60),
            icon: toStr(s?.icon, 80)
          }))
        : [];
      tables.pia_riesgo_ciclos.push({
        docId: cicloDocId,
        anio,
        estado_recoleccion: toStr(yObj?.estadoRecoleccion || 'activo', 80) || 'activo',
        fecha_actualizacion: toStr(yObj?.fechaActualizacion, 50),
        ribbon_stats: ribbon
      });
      const insts = Array.isArray(yObj?.instituciones) ? yObj.instituciones : [];
      insts.forEach((inst, j) => {
        const numericId = toInt(inst.id ?? j + 1, 0, 1000000, j + 1);
        const checks = inst.checks && typeof inst.checks === 'object' ? inst.checks : {};
        tables.pia_riesgo_instituciones.push({
          docId: toSafeDocId('rinst', `${anio}_${numericId}`, j),
          fk_ciclo_doc_id: cicloDocId,
          id: numericId,
          anio,
          siglas: toStr(inst.siglas, 100),
          nombre: toStr(inst.nombre || `Institución ${j + 1}`, 300),
          sector: toStr(inst.sector, 160),
          estado: toStr(inst.estado || 'en_proceso', 80),
          nivel: toStr(inst.nivel || 'Inicial', 100),
          check_identificacion: toBool(checks.identificacion ?? inst.check_identificacion),
          check_analisis: toBool(checks.analisis ?? inst.check_analisis),
          check_presentacion: toBool(checks.presentacion ?? inst.check_presentacion),
          buenas_practicas: toBool(inst.buenasPracticas ?? inst.buenas_practicas),
          verificacion_cgc: toStr(inst.verificacionCGC ?? inst.verificacion_cgc, 300),
          fecha_actualizacion: toStr(inst.fechaActualizacion ?? inst.fecha_actualizacion, 50)
        });
      });
    });

    const frecRaw = Array.isArray(riesgoRaw.riesgosFrecuentes) ? riesgoRaw.riesgosFrecuentes : [];
    tables.pia_riesgo_frecuentes = frecRaw.map((rf, i) => ({
      docId: toSafeDocId('rfrec', i + 1, i),
      orden: toInt(i + 1, 0, 500, i + 1),
      icono: toStr(rf.icono, 100),
      texto: toStr(rf.texto || `Riesgo frecuente ${i + 1}`, 350),
      descripcion_breve: toStr(rf.descripcionBreve ?? rf.descripcion_breve, 600),
      detalle_completo: toStr(rf.detalleCompleto ?? rf.detalle_completo, 3000),
      fuente: toStr(rf.fuente, 250),
      categoria: toStr(rf.categoria, 160)
    }));

    // 5. pia_vehiculos_instituciones, criterios, documentos, pia_vehiculos
    const vehRaw = readJsonFile(DATASET_VEHICULOS_FILE) || { catalogInstituciones: [], vehicles: [] };
    tables.pia_vehiculos_instituciones = [];
    tables.pia_vehiculos_institucion_criterios = [];
    tables.pia_vehiculos_institucion_documentos = [];
    tables.pia_vehiculos = [];
    const vehInstIdToDocId = new Map();
    const vehInstNombreToDocId = new Map();

    const catalogInsts = Array.isArray(vehRaw.catalogInstituciones) ? vehRaw.catalogInstituciones : [];
    catalogInsts.forEach((inst, i) => {
      const rawInstId = toStr(inst.id || `inst_${i + 1}`, 191) || `inst_${i + 1}`;
      const instDocId = toSafeDocId('vinst', rawInstId, i);
      vehInstIdToDocId.set(rawInstId, instDocId);
      if (inst.nombre) vehInstNombreToDocId.set(String(inst.nombre).trim(), instDocId);
      tables.pia_vehiculos_instituciones.push({
        docId: instDocId,
        id: rawInstId,
        nombre: toStr(inst.nombre || rawInstId, 300),
        siglas: toStr(inst.siglas, 100),
        sector: toStr(inst.sector, 160)
      });

      const criteriosObj = inst.criterios && typeof inst.criterios === 'object' ? inst.criterios : {};
      Object.entries(criteriosObj).forEach(([clave, c], j) => {
        tables.pia_vehiculos_institucion_criterios.push({
          docId: toSafeDocId('vcrit', `${instDocId}_${clave}`, j),
          fk_institucion_doc_id: instDocId,
          institucion_id: rawInstId,
          clave_criterio: toStr(clave, 120) || `criterio_${j + 1}`,
          label: toStr(c?.label || clave, 350),
          cumple: toBool(c?.cumple),
          doc_url: toStr(c?.docUrl, 700),
          doc_nombre: toStr(c?.docNombre, 350)
        });
      });

      const docsList = Array.isArray(inst.documentosPublicos) ? inst.documentosPublicos : [];
      docsList.forEach((d, j) => {
        tables.pia_vehiculos_institucion_documentos.push({
          docId: toSafeDocId('vdoc', `${instDocId}_${j + 1}`, j),
          fk_institucion_doc_id: instDocId,
          institucion_id: rawInstId,
          tipo: toStr(d?.tipo, 180),
          titulo: toStr(d?.titulo || d?.tipo || `Documento ${j + 1}`, 350),
          url: toStr(d?.url, 700),
          orden: toInt(j + 1, 0, 500, j + 1)
        });
      });
    });

    const vehList = Array.isArray(vehRaw.vehicles) ? vehRaw.vehicles : [];
    vehList.forEach((v, i) => {
      const dep = toStr(v.department || v.institucion || 'Sin especificar', 300);
      const fkDocId = vehInstIdToDocId.get(dep) || vehInstNombreToDocId.get(dep) || '';
      const plate = toStr(v.plate || `VEH_${i + 1}`, 40) || `VEH_${i + 1}`;
      tables.pia_vehiculos.push({
        docId: toSafeDocId('veh', `${i + 1}_${plate}`, i),
        fk_institucion_doc_id: fkDocId,
        plate,
        plate_type: toStr(v.plateType ?? v.plate_type, 40),
        department: dep,
        tipo_inst: toStr(v.tipoInst ?? v.tipo_inst, 160),
        brand: toStr(v.brand, 120),
        model: toStr(v.model, 120),
        color: toStr(v.color, 80),
        year: toInt(v.year, 1950, 2100, 2024),
        authorized_use: toStr(v.authorizedUse ?? v.authorized_use, 300),
        last_update: toStr(v.lastUpdate ?? v.last_update, 60)
      });
    });

    // 6. pia_portal_metricas
    const portalRaw = readJsonFile(DATASET_PORTAL_FILE) || {};
    const metricasList = Array.isArray(portalRaw.metricas)
      ? portalRaw.metricas.slice(0, 30).map((m, i) => ({
          id: toInt(m.id ?? i + 1, 0, 1000, i + 1),
          clave: toStr(m.clave, 80),
          valor: toInt(m.valor, 0, 10000000, 0),
          sufijo: toStr(m.sufijo, 20),
          titulo: toStr(m.titulo, 160),
          descripcion: toStr(m.descripcion, 300),
          icono: toStr(m.icono, 100),
          activo: m.activo !== false,
          orden: toInt(m.orden ?? i + 1, 0, 100, i + 1)
        }))
      : [];
    tables.pia_portal_metricas = [{
      docId: 'portal_1',
      id: 1,
      oficinas_probidad: toInt(portalRaw.oficinasProbidad, 0, 100000, 0),
      canales_denuncia: toInt(portalRaw.canalesDenuncia, 0, 100000, 0),
      denuncias_penales: toInt(portalRaw.denunciasPenales, 0, 100000, 0),
      plataformas_activas: toInt(portalRaw.plataformasActivas, 0, 1000, 0),
      metricas: metricasList
    }];

    // 7. pia_pages_visibility
    const pagesVis = getPagesVisibility();
    const validPageKeys = ['directorio', 'vehiculos', 'tableros', 'riesgo', 'canales'];
    tables.pia_pages_visibility = validPageKeys.map((pk) => ({
      docId: `page_${pk}`,
      page_key: pk,
      visible: Boolean(pagesVis?.pages?.[pk] ?? (pk !== 'vehiculos')),
      updated_at_iso: toStr(pagesVis?.updatedAt, 50),
      updated_by: toStr(pagesVis?.updatedBy || 'sistema', 150)
    }));

    // 8. pia_canales_config
    const canalesCfg = getCanalesSettings();
    tables.pia_canales_config = [{
      docId: 'config_1',
      id: 1,
      show_protocolos: Boolean(canalesCfg?.showProtocolos),
      show_dashboard_cnc: Boolean(canalesCfg?.showDashboardCnc),
      updated_by: toStr(canalesCfg?.updatedBy || 'sistema', 150)
    }];

    // 9. pia_modules_ui_kpis, backgrounds, section_images, pia_ui_media_assets
    const uiCfg = readJsonFile(MODULES_UI_CONFIG_FILE) || {};
    tables.pia_modules_ui_kpis = [];
    for (const [modKey, arr] of Object.entries(uiCfg.kpis || {})) {
      if (!Array.isArray(arr)) continue;
      arr.forEach((k, i) => {
        const kpiId = toInt(k.id ?? i + 1, 0, 100000, i + 1);
        tables.pia_modules_ui_kpis.push({
          docId: toSafeDocId('kpi', `${modKey}_${kpiId}`, i),
          module_key: toStr(modKey, 40) || 'portal',
          kpi_id: kpiId,
          clave: toStr(k.clave, 80),
          modo_valor: k.modo === 'auto' || k.modo_valor === 'auto' ? 'auto' : 'manual',
          auto_key: toStr(k.autoKey ?? k.auto_key, 80),
          valor: toStr(k.valor ?? '0', 60),
          sufijo: toStr(k.sufijo, 20),
          titulo: toStr(k.titulo || `KPI ${kpiId}`, 160),
          descripcion: toStr(k.descripcion, 300),
          icono: toStr(k.icono || 'fas fa-chart-line', 100),
          requires_config_flag: toStr(k.requiresConfigFlag ?? k.requires_config_flag, 60),
          activo: k.activo !== false,
          orden: toInt(k.orden ?? i + 1, 0, 500, i + 1)
        });
      });
    }

    tables.pia_modules_ui_backgrounds = [];
    for (const [modKey, arr] of Object.entries(uiCfg.backgrounds || {})) {
      if (!Array.isArray(arr)) continue;
      arr.forEach((bg, i) => {
        const bgId = toInt(bg.id ?? i + 1, 0, 100000, i + 1);
        tables.pia_modules_ui_backgrounds.push({
          docId: toSafeDocId('bg', `${modKey}_${bgId}`, i),
          module_key: toStr(modKey, 40) || 'portal',
          bg_id: bgId,
          url: toStr(bg.url || '/', 600) || '/',
          titulo: toStr(bg.titulo, 150),
          activo: bg.activo !== false,
          orden: toInt(bg.orden ?? i + 1, 0, 500, i + 1)
        });
      });
    }

    tables.pia_modules_ui_section_images = [];
    for (const [secKey, val] of Object.entries(uiCfg.sectionImages || {})) {
      const modKey = toStr(secKey, 40) || 'portal';
      if (typeof val === 'string') {
        tables.pia_modules_ui_section_images.push({
          docId: toSafeDocId('secimg', `${modKey}_default`),
          module_key: modKey,
          section_key: 'default',
          image_url: toStr(val, 600),
          updated_by: toStr(uiCfg.updatedBy || 'sistema', 150)
        });
      } else if (val && typeof val === 'object') {
        for (const [subKey, subVal] of Object.entries(val)) {
          const url = typeof subVal === 'string' ? subVal : (subVal?.url || subVal?.imageUrl || '');
          if (!url) continue;
          tables.pia_modules_ui_section_images.push({
            docId: toSafeDocId('secimg', `${modKey}_${subKey}`),
            module_key: modKey,
            section_key: toStr(subKey, 80) || 'section',
            image_url: toStr(url, 600),
            updated_by: toStr(uiCfg.updatedBy || 'sistema', 150)
          });
        }
      }
    }

    tables.pia_ui_media_assets = [];
    const seenAssets = new Set();
    for (const dir of [DATA_UPLOADS_BG_DIR, UPLOADS_BG_DIR]) {
      if (!fs.existsSync(dir)) continue;
      for (const fname of fs.readdirSync(dir)) {
        if (fname === '.gitkeep' || seenAssets.has(fname)) continue;
        const full = path.join(dir, fname);
        try {
          const st = fs.statSync(full);
          if (!st.isFile()) continue;
          seenAssets.add(fname);
          const ext = path.extname(fname).toLowerCase();
          const mime = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : (ext === '.svg' ? 'image/svg+xml' : 'image/jpeg'));
          tables.pia_ui_media_assets.push({
            docId: toSafeDocId('asset', fname, seenAssets.size),
            filename: toStr(fname, 200),
            mime_type: mime,
            size_bytes: toInt(st.size, 0, 25000000, 0),
            public_url: `/uploads/backgrounds/${toStr(fname, 200)}`,
            uploaded_by: toStr(uiCfg.updatedBy || 'sistema', 150)
          });
        } catch (_) {}
      }
    }

    // 10. pia_site_texts
    tables.pia_site_texts = [];
    let siteTextIdx = 0;
    for (const modId of ALL_TEXT_DOC_IDS) {
      const state = modId === 'portal' ? await readPortalTextsStateAsync() : await readModuleTextsStateAsync(modId);
      const doc = state?.doc || {};
      const overrides = doc.overrides && typeof doc.overrides === 'object' ? doc.overrides : {};
      for (const [tKey, tVal] of Object.entries(overrides)) {
        siteTextIdx += 1;
        tables.pia_site_texts.push({
          docId: toSafeDocId('txt', `${modId}_${tKey}`, siteTextIdx),
          module_key: toStr(modId, 40),
          text_key: toStr(tKey, 150),
          text_value: toStr(tVal, 4000),
          updated_by: toStr(doc.updatedBy || 'sistema', 150),
          updated_at_iso: toStr(doc.updatedAt, 50)
        });
      }
    }

    // 11. pia_multilingual_guide
    tables.pia_multilingual_guide = [];
    const { doc: mgDoc } = await readMultilingualGuideStateAsync();
    for (const secKey of ['portal', 'canales', 'i18n']) {
      const secObj = mgDoc?.[secKey];
      if (!secObj || typeof secObj !== 'object') continue;
      for (const [langKey, langPayload] of Object.entries(secObj)) {
        const cleanPayload = {};
        if (langPayload && typeof langPayload === 'object' && !Array.isArray(langPayload)) {
          for (const [pk, pv] of Object.entries(langPayload).slice(0, 75)) {
            if (pv === undefined || pv === null) continue;
            cleanPayload[String(pk).slice(0, 64)] = typeof pv === 'object' ? JSON.parse(JSON.stringify(pv)) : pv;
          }
        }
        tables.pia_multilingual_guide.push({
          docId: toSafeDocId('mg', `${secKey}_${langKey}`),
          section_key: secKey,
          lang_key: toStr(langKey, 32),
          payload: cleanPayload,
          updated_by: toStr(mgDoc?.updatedBy || 'sistema', 150),
          updated_at_iso: toStr(mgDoc?.updatedAt, 50)
        });
      }
    }

    // 12. pia_chatbot_knowledge
    const kbRaw = Array.isArray(getChatbotKnowledge()) ? getChatbotKnowledge() : [];
    tables.pia_chatbot_knowledge = kbRaw.map((k, i) => ({
      docId: toSafeDocId('kb', k.id || i + 1, i),
      id: toStr(k.id || `kb_${i + 1}`, 100) || `kb_${i + 1}`,
      title: toStr(k.title || `Artículo ${i + 1}`, 250),
      category: toStr(k.category || 'General', 100),
      content: toStr(k.content || 'Sin contenido', 4000) || 'Sin contenido',
      keywords: Array.isArray(k.keywords) ? k.keywords.slice(0, 50).map(x => toStr(x, 60)) : [],
      link: toStr(k.link || '/', 400)
    }));

    // 13. pia_chatbot_settings
    const cbSet = getChatbotSettings() || {};
    const cbFeatures = {};
    if (cbSet.features && typeof cbSet.features === 'object') {
      for (const [fk, fv] of Object.entries(cbSet.features).slice(0, 20)) {
        cbFeatures[String(fk).slice(0, 60)] = Boolean(fv);
      }
    }
    tables.pia_chatbot_settings = [{
      docId: 'settings_1',
      id: 1,
      model: toStr(cbSet.model || 'gemini-3.6-flash', 100),
      temperature: toNum(cbSet.temperature, 0, 2, 0.2),
      max_tokens: toInt(cbSet.maxTokens, 64, 32768, 1024),
      system_prompt: toStr(cbSet.systemPrompt, 5000),
      enabled: cbSet.enabled !== false,
      features: cbFeatures,
      updated_at_iso: toStr(cbSet.updatedAt, 50)
    }];

    // 14. pia_chatbot_conversations
    const convRaw = Array.isArray(getChatbotConversations()) ? getChatbotConversations() : [];
    tables.pia_chatbot_conversations = convRaw.slice(0, 200).map((c, i) => ({
      docId: toSafeDocId('conv', c.id || i + 1, i),
      id: toStr(c.id || `conv_${i + 1}`, 100) || `conv_${i + 1}`,
      session_id: toStr(c.sessionId ?? c.session_id, 100),
      user_message: toStr(c.userMessage ?? c.user_message, 500),
      bot_response: toStr(c.botResponse ?? c.bot_response, 1000),
      response_time_ms: toInt(c.responseTimeMs ?? c.response_time_ms, 0, 600000, 0),
      matched_count: toInt(c.matchedCount ?? c.matched_count, 0, 200, 0),
      rating: toStr(c.rating, 20),
      created_at_iso: toStr(c.timestamp ?? c.created_at_iso, 50)
    }));

    // 15. pia_users_roles (ESTRICTO: metadatos RBAC únicamente, NUNCA passwordHash)
    const usersRaw = Array.isArray(getUsersRoles()) ? getUsersRoles() : [];
    tables.pia_users_roles = usersRaw.map((u, i) => ({
      docId: toSafeDocId('usr', u.id || i + 1, i),
      id: toStr(u.id || `usr_${i + 1}`, 80) || `usr_${i + 1}`,
      email: toStr(u.email || `operator_${i + 1}@cnc.gob.gt`, 160),
      display_name: toStr(u.displayName || u.email || 'Operador', 200),
      role: u.role === 'data_operator' ? 'data_operator' : 'admin',
      modules: Array.isArray(u.modules) ? u.modules.slice(0, 30).map(m => toStr(m, 40)) : [],
      status: u.status === 'inactive' ? 'inactive' : 'active',
      operator_index: toInt(u.operatorIndex ?? i + 1, 1, 1000, i + 1),
      updated_at_iso: toStr(u.updatedAt, 50)
    }));

    // 16. pia_audit_logs (append-only; lote controlado)
    const auditRaw = Array.isArray(getAuditLogs()) ? getAuditLogs() : [];
    tables.pia_audit_logs = auditRaw.slice(-350).map((a, i) => ({
      docId: toSafeDocId('audit', a.id ?? i + 1, i),
      log_id: toStr(a.id ?? i + 1, 64) || String(i + 1),
      user_oid: toStr(a.userOid, 128),
      user_email: toStr(a.user || 'sistema@cnc.gob.gt', 160),
      user_role: toStr(a.userRole || 'admin', 60),
      action: toStr(a.action || 'EVENTO', 150),
      module: toStr(a.module || 'sistema', 80),
      target: toStr(a.target, 250),
      record_id: toStr(a.recordId, 150),
      details: toStr(a.details, 1500),
      backup_created: toStr(a.backupCreated, 260),
      ip: toStr(a.ip, 100),
      timestamp_iso: toStr(a.timestamp, 50)
    }));

    // 17. pia_page_visits + pia_page_visit_events
    const visitsData = getVisitsData() || { pages: {}, recentVisits: [] };
    const visitPageToDocId = new Map();
    tables.pia_page_visits = [];
    Object.entries(visitsData.pages || {}).forEach(([pagePath, meta], i) => {
      const normalizedKey = pagePath === '/' ? 'root' : pagePath.replace(/^\/+/, '');
      const vDocId = toSafeDocId('pv', normalizedKey, i);
      visitPageToDocId.set(pagePath, vDocId);
      tables.pia_page_visits.push({
        docId: vDocId,
        page_path: toStr(pagePath, 150) || '/',
        page_name: toStr(meta?.name || pagePath, 200),
        visits: toInt(meta?.visits, 0, 1000000000, 0),
        last_visit_iso: toStr(meta?.lastVisit, 50)
      });
    });

    const recentVisits = Array.isArray(visitsData.recentVisits) ? visitsData.recentVisits : [];
    tables.pia_page_visit_events = [];
    recentVisits.forEach((ev, i) => {
      const pPath = toStr(ev.path || '/', 150) || '/';
      const fkDocId = visitPageToDocId.get(pPath);
      if (!fkDocId) return;
      tables.pia_page_visit_events.push({
        docId: toSafeDocId('pve', ev.id || i + 1, i),
        fk_visit_page_doc_id: fkDocId,
        id: toStr(ev.id || `evt_${i + 1}`, 64) || `evt_${i + 1}`,
        page_path: pPath,
        page_name: toStr(ev.pageName || pPath, 200),
        masked_ip: toStr(ev.maskedIp, 80),
        user_agent: toStr(ev.userAgent, 250),
        timestamp_iso: toStr(ev.timestamp, 50)
      });
    });

    // 18. pia_storage_migrations (incluye historial SQL local si está activo)
    let migLogs = [];
    try {
      if (typeof isSqlConfigured === 'function' && isSqlConfigured()) {
        const pool = getSqlPool();
        const [rows] = await pool.execute(
          'SELECT id, direction, module_name, conflict_mode, inserted_count, updated_count, skipped_count, error_count, executed_by, details FROM pia_storage_migrations ORDER BY id DESC LIMIT 50'
        );
        if (Array.isArray(rows)) migLogs = rows;
      }
    } catch (_) {
      migLogs = [];
    }
    tables.pia_storage_migrations = [];
    if (Array.isArray(migLogs)) {
      migLogs.forEach((m, i) => {
        tables.pia_storage_migrations.push({
          docId: toSafeDocId('mig', m.id || i + 1, i),
          direction: toStr(m.direction || 'json_to_sql', 40),
          module_name: toStr(m.module_name || 'all', 100),
          conflict_mode: toStr(m.conflict_mode || 'skip', 50),
          inserted_count: toInt(m.inserted_count, 0, 1000000, 0),
          updated_count: toInt(m.updated_count, 0, 1000000, 0),
          skipped_count: toInt(m.skipped_count, 0, 1000000, 0),
          error_count: toInt(m.error_count, 0, 1000000, 0),
          executed_by: toStr(m.executed_by || 'sistema', 160),
          details: toStr(m.details, 1500)
        });
      });
    }

    const totalDocs = Object.values(tables).reduce((acc, arr) => acc + arr.length, 0);

    res.json({
      success: true,
      readBindingActive: false,
      preparedAt: new Date().toISOString(),
      tableCount: Object.keys(tables).length,
      totalDocs,
      tables
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message || 'No fue posible preparar el payload relacional para Firebase.' });
  }
});

// ========================================================
// 5.C CONFIGURACIÓN DE VISIBILIDAD: CANALES POR LA INTEGRIDAD
// ========================================================

function getCanalesSettings() {
  const raw = readJsonFile(CANALES_SETTINGS_FILE);
  if (!raw || typeof raw !== 'object') {
    return {
      showProtocolos: false,
      showDashboardCnc: false,
      updatedAt: null,
      updatedBy: null
    };
  }
  return {
    showProtocolos: Boolean(raw.showProtocolos),
    showDashboardCnc: Boolean(raw.showDashboardCnc),
    updatedAt: raw.updatedAt || null,
    updatedBy: raw.updatedBy || null
  };
}

async function getCanalesSettingsAsync() {
  const jsonCfg = getCanalesSettings();
  if (await isSqlFeatureActive(['pia_canales_config'], 'canales')) {
    try {
      const sqlCfg = await readCanalesConfigFromSql();
      if (sqlCfg) {
        return sqlCfg;
      }
      if (jsonCfg.updatedAt || jsonCfg.showProtocolos || jsonCfg.showDashboardCnc) {
        await writeCanalesConfigToSql(jsonCfg).catch(() => {});
      }
    } catch (err) {
      console.error('[CanalesConfig SQL] Fallback a respaldo JSON:', err.message);
    }
  }
  return jsonCfg;
}

async function saveCanalesSettingsAsync(nextConfig, userUpn = 'sistema') {
  const payload = {
    showProtocolos: Boolean(nextConfig.showProtocolos),
    showDashboardCnc: Boolean(nextConfig.showDashboardCnc),
    updatedAt: nextConfig.updatedAt || new Date().toISOString(),
    updatedBy: userUpn
  };
  let savedViaSql = false;
  if (await isSqlFeatureActive(['pia_canales_config'], 'canales')) {
    await writeCanalesConfigToSql(payload);
    savedViaSql = true;
  }
  if (savedViaSql) {
    safeWriteJsonBackup(CANALES_SETTINGS_FILE, payload, userUpn);
  } else {
    atomicWriteJson(CANALES_SETTINGS_FILE, payload, null, userUpn);
  }
  return payload;
}

// Configuración pública de banderas visuales (sin exponer metadatos internos)
app.get('/api/canales/config', async (req, res) => {
  await reconcileDatasetWithCloud('canales_settings').catch(() => {});
  const settings = await getCanalesSettingsAsync();
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.json({
    showProtocolos: settings.showProtocolos,
    showDashboardCnc: settings.showDashboardCnc
  });
});

// Lectura administrativa de configuración de Canales
app.get('/api/admin/canales/config', requireAuth, requireOperator, requireModuleAccess('canales'), async (req, res) => {
  await reconcileDatasetWithCloud('canales_settings', { force: req.query?.sync === '1' }).catch(() => {});
  res.json({
    success: true,
    config: await getCanalesSettingsAsync()
  });
});

// Actualización administrativa de banderas de visibilidad de Canales
app.put('/api/admin/canales/config', requireAuth, requireOperator, requireModuleAccess('canales'), async (req, res) => {
  const body = req.body || {};
  const hasShowProt = Object.prototype.hasOwnProperty.call(body, 'showProtocolos');
  const hasShowDash = Object.prototype.hasOwnProperty.call(body, 'showDashboardCnc');

  if (!hasShowProt && !hasShowDash) {
    return res.status(400).json({ error: 'Debe indicar al menos una opción de configuración (showProtocolos o showDashboardCnc).' });
  }
  if (hasShowProt && typeof body.showProtocolos !== 'boolean') {
    return res.status(400).json({ error: 'El parámetro "showProtocolos" debe ser un valor booleano.' });
  }
  if (hasShowDash && typeof body.showDashboardCnc !== 'boolean') {
    return res.status(400).json({ error: 'El parámetro "showDashboardCnc" debe ser un valor booleano.' });
  }

  try {
    const prevConfig = await getCanalesSettingsAsync();
    const userUpn = req.user.upn || req.user.email || 'sistema';
    const nextConfig = await saveCanalesSettingsAsync({
      showProtocolos: hasShowProt ? body.showProtocolos : prevConfig.showProtocolos,
      showDashboardCnc: hasShowDash ? body.showDashboardCnc : prevConfig.showDashboardCnc,
      updatedAt: new Date().toISOString()
    }, userUpn);

    markLocalSyncWrite('datasets', 'canales_settings', nextConfig.updatedAt);
    invalidateCloudDataCache('canales_settings');
    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ACTUALIZACIÓN',
      module: 'canales',
      target: 'canales_settings.json',
      recordId: 'config',
      details: `Configuración de visibilidad pública de Canales actualizada (Protocolos: ${nextConfig.showProtocolos ? 'Visible' : 'Oculto'}, Dashboard CNC: ${nextConfig.showDashboardCnc ? 'Visible' : 'Oculto'})`,
      previousValue: { showProtocolos: prevConfig.showProtocolos, showDashboardCnc: prevConfig.showDashboardCnc },
      newValue: { showProtocolos: nextConfig.showProtocolos, showDashboardCnc: nextConfig.showDashboardCnc },
      backupCreated: true,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });
    res.json({ success: true, config: nextConfig });
  } catch (err) {
    res.status(500).json({ error: 'Error al guardar la configuración de visibilidad de Canales.' });
  }
});

// ========================================================
// 5.C-BIS ADMINISTRACIÓN DE VISIBILIDAD DE PÁGINAS DEL PORTAL
// ========================================================

const PORTAL_PAGES_CATALOG = [
  {
    key: 'directorio',
    title: 'Directorio Acceso al Ejecutivo',
    path: '/directorio/',
    section: 'Accede',
    icon: 'fas fa-folder-open',
    description: 'Directorio oficial de Unidades de Acceso a la Información Pública del Organismo Ejecutivo.',
    adminModule: 'directorio',
    defaultVisible: true
  },
  {
    key: 'vehiculos',
    title: 'Transparencia Vehicular',
    path: '/vehiculos/',
    section: 'Accede',
    icon: 'fas fa-car-side',
    description: 'Consulta ciudadana del parque vehicular oficial y criterios institucionales de cumplimiento.',
    adminModule: 'vehiculos',
    defaultVisible: false
  },
  {
    key: 'tableros',
    title: 'Tu Gobierno en Números',
    path: '/gobierno_en_numeros/',
    section: 'Explora',
    icon: 'fas fa-chart-line',
    description: 'Tableros de rendición de cuentas, gestión y ejecución pública por institución y dependencia.',
    adminModule: 'tableros',
    defaultVisible: true
  },
  {
    key: 'riesgo',
    title: 'Riesgo en la Mira',
    path: '/riesgo/',
    section: 'Explora',
    icon: 'fas fa-binoculars',
    description: 'Monitoreo y semaforización del cumplimiento en Gestión de Riesgos de Corrupción (GRC).',
    adminModule: 'riesgo',
    defaultVisible: true
  },
  {
    key: 'canales',
    title: 'Canales por la Integridad',
    path: '/canales-por-la-integridad/',
    section: 'Reporta',
    icon: 'fas fa-bullhorn',
    description: 'Directorio interactivo de canales oficiales de denuncia administrativa del Organismo Ejecutivo.',
    adminModule: 'canales',
    defaultVisible: true
  }
];

const VALID_PORTAL_PAGE_KEYS = PORTAL_PAGES_CATALOG.map(p => p.key);
const DEFAULT_PAGES_VISIBILITY = PORTAL_PAGES_CATALOG.reduce((acc, p) => {
  acc[p.key] = Boolean(p.defaultVisible);
  return acc;
}, {});

function normalizePagesVisibilityDoc(rawDoc) {
  const src = (rawDoc && typeof rawDoc === 'object' && !Array.isArray(rawDoc)) ? rawDoc : {};
  const mapSource = (src.pages && typeof src.pages === 'object' && !Array.isArray(src.pages))
    ? src.pages
    : src;
  const pages = {};
  for (const key of VALID_PORTAL_PAGE_KEYS) {
    if (typeof mapSource[key] === 'boolean') {
      pages[key] = mapSource[key];
    } else if (mapSource[key] === 'true') {
      pages[key] = true;
    } else if (mapSource[key] === 'false') {
      pages[key] = false;
    } else {
      pages[key] = Boolean(DEFAULT_PAGES_VISIBILITY[key]);
    }
  }
  return {
    pages,
    updatedAt: src.updatedAt || null,
    updatedBy: src.updatedBy || null
  };
}

function getPagesVisibility() {
  const raw = readJsonFile(PAGES_VISIBILITY_FILE);
  return normalizePagesVisibilityDoc(raw);
}

async function getPagesVisibilityAsync() {
  const jsonCfg = getPagesVisibility();
  if (await isSqlFeatureActive(['pia_site_texts'])) {
    try {
      const sqlRow = await readSiteTextsFromSql('pages_visibility');
      if (sqlRow && sqlRow.overrides && Object.keys(sqlRow.overrides).length > 0) {
        return normalizePagesVisibilityDoc({
          pages: sqlRow.overrides,
          updatedAt: sqlRow.updatedAt,
          updatedBy: sqlRow.updatedBy
        });
      }
      if (fs.existsSync(PAGES_VISIBILITY_FILE)) {
        const seedMap = Object.fromEntries(
          VALID_PORTAL_PAGE_KEYS.map(k => [k, jsonCfg.pages[k] ? 'true' : 'false'])
        );
        await writeSiteTextsToSql('pages_visibility', seedMap, jsonCfg.updatedBy || 'sistema', jsonCfg.updatedAt).catch(() => {});
      }
    } catch (err) {
      console.error('[PagesVisibility SQL] Fallback a respaldo JSON:', err.message);
    }
  }
  return jsonCfg;
}

async function savePagesVisibilityAsync(nextPagesMap, userUpn = 'sistema', updatedAtIso = null) {
  const normalized = normalizePagesVisibilityDoc({
    pages: nextPagesMap,
    updatedAt: updatedAtIso || new Date().toISOString(),
    updatedBy: userUpn
  });

  let savedViaSql = false;
  if (await isSqlFeatureActive(['pia_site_texts'])) {
    const sqlMap = Object.fromEntries(
      VALID_PORTAL_PAGE_KEYS.map(k => [k, normalized.pages[k] ? 'true' : 'false'])
    );
    await writeSiteTextsToSql('pages_visibility', sqlMap, userUpn, normalized.updatedAt);
    savedViaSql = true;
  }

  if (savedViaSql) {
    safeWriteJsonBackup(PAGES_VISIBILITY_FILE, normalized, userUpn);
  } else {
    atomicWriteJson(PAGES_VISIBILITY_FILE, normalized, null, userUpn);
  }
  return normalized;
}

// Endpoint público: estado de visibilidad de páginas del portal (solo banderas booleanas públicas)
app.get('/api/pages/visibility', async (req, res) => {
  try {
    await reconcileDatasetWithCloud('pages_visibility').catch(() => {});
    const cfg = await getPagesVisibilityAsync();
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.json({
      success: true,
      pages: cfg.pages,
      updatedAt: cfg.updatedAt
    });
  } catch (_) {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.json({
      success: true,
      pages: { ...DEFAULT_PAGES_VISIBILITY },
      updatedAt: null
    });
  }
});

// Lectura administrativa de visibilidad de páginas del portal
app.get('/api/admin/pages/visibility', requireAuth, requireOperator, requirePageVisibilityAccess, async (req, res) => {
  try {
    await reconcileDatasetWithCloud('pages_visibility', { force: req.query?.sync === '1' }).catch(() => {});
    const cfg = await getPagesVisibilityAsync();
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.json({
      success: true,
      pages: cfg.pages,
      catalog: PORTAL_PAGES_CATALOG,
      updatedAt: cfg.updatedAt,
      updatedBy: cfg.updatedBy
    });
  } catch (err) {
    res.status(500).json({ error: 'No fue posible consultar la configuración de visibilidad de páginas.' });
  }
});

// Actualización administrativa de visibilidad de páginas del portal
app.put('/api/admin/pages/visibility', requireAuth, requireOperator, requirePageVisibilityAccess, async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Formato de solicitud inválido para visibilidad de páginas.' });
  }

  let incomingPatch = null;
  if (Object.prototype.hasOwnProperty.call(body, 'key') && Object.prototype.hasOwnProperty.call(body, 'visible')) {
    incomingPatch = { [String(body.key || '').trim()]: body.visible };
  } else if (body.pages && typeof body.pages === 'object' && !Array.isArray(body.pages)) {
    incomingPatch = body.pages;
  } else {
    incomingPatch = body;
  }

  const patchKeys = Object.keys(incomingPatch || {});
  if (patchKeys.length === 0) {
    return res.status(400).json({ error: 'Debe indicar al menos una página para actualizar su visibilidad.' });
  }

  for (const key of patchKeys) {
    if (!VALID_PORTAL_PAGE_KEYS.includes(key)) {
      return res.status(400).json({ error: `La página "${key}" no pertenece al catálogo configurable del portal.` });
    }
    if (typeof incomingPatch[key] !== 'boolean') {
      return res.status(400).json({ error: `El valor de visibilidad para "${key}" debe ser estrictamente booleano.` });
    }
  }

  try {
    const prevCfg = await getPagesVisibilityAsync();
    const userUpn = req.user.upn || req.user.email || 'sistema';
    const nextPages = { ...prevCfg.pages };
    const changedSummaries = [];

    for (const key of patchKeys) {
      if (nextPages[key] !== incomingPatch[key]) {
        const meta = PORTAL_PAGES_CATALOG.find(p => p.key === key);
        changedSummaries.push(`${meta?.title || key}: ${incomingPatch[key] ? 'Visible' : 'Oculta'}`);
      }
      nextPages[key] = incomingPatch[key];
    }

    const saved = await savePagesVisibilityAsync(nextPages, userUpn);
    markLocalSyncWrite('datasets', 'pages_visibility', saved.updatedAt);
    invalidateCloudDataCache('pages_visibility');

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ACTUALIZACIÓN',
      module: 'portal',
      target: 'pages_visibility.json',
      recordId: patchKeys.join(','),
      details: changedSummaries.length > 0
        ? `Visibilidad de páginas actualizada (${changedSummaries.join(' | ')})`
        : 'Visibilidad de páginas confirmada sin cambios de estado',
      previousValue: prevCfg.pages,
      newValue: saved.pages,
      backupCreated: true,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    res.json({
      success: true,
      pages: saved.pages,
      catalog: PORTAL_PAGES_CATALOG,
      updatedAt: saved.updatedAt,
      updatedBy: saved.updatedBy
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al guardar la configuración de visibilidad de páginas del portal.' });
  }
});

// ========================================================
// 5.D GESTIÓN DINÁMICA DE MÉTRICAS DEL PORTAL PRINCIPAL
// ========================================================

const DEFAULT_PORTAL_METRICS = [
  {
    id: 1,
    clave: 'oficinasProbidad',
    valor: 65,
    sufijo: '+',
    titulo: 'Instancias de Asuntos de Probidad',
    descripcion: 'Instituciones del Ejecutivo con un órgano especializado en probidad',
    icono: 'fas fa-building',
    activo: true,
    orden: 1
  },
  {
    id: 2,
    clave: 'canalesDenuncia',
    valor: 200,
    sufijo: '+',
    titulo: 'Canales de denuncia',
    descripcion: 'Correos, teléfonos, formularios, entre otros',
    icono: 'fas fa-envelope-open-text',
    activo: true,
    orden: 2
  },
  {
    id: 3,
    clave: 'denunciasPenales',
    valor: 450,
    sufijo: '+',
    titulo: 'Denuncias penales o querellas',
    descripcion: 'En proceso y resueltas',
    icono: 'fas fa-gavel',
    activo: true,
    orden: 3
  },
  {
    id: 4,
    clave: 'plataformasActivas',
    valor: 8,
    sufijo: '',
    titulo: 'Plataformas activas',
    descripcion: 'Integradas para la transparencia',
    icono: 'fas fa-layer-group',
    activo: true,
    orden: 4
  }
];

const PORTAL_ICON_REGEX = /^fa(?:s|r|b|l|d|ss|sr)?\s+fa-[a-z0-9-]+$/i;

function normalizePortalIconClass(rawIcon, fallback = 'fas fa-chart-line') {
  const cleaned = String(rawIcon || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return fallback;
  if (PORTAL_ICON_REGEX.test(cleaned)) return cleaned.toLowerCase();
  if (/^fa-[a-z0-9-]+$/i.test(cleaned)) return `fas ${cleaned.toLowerCase()}`;
  return fallback;
}

function isValidPortalIconInput(rawIcon) {
  const cleaned = String(rawIcon || '').trim().replace(/\s+/g, ' ');
  return PORTAL_ICON_REGEX.test(cleaned) || /^fa-[a-z0-9-]+$/i.test(cleaned);
}

function normalizePortalDocument(rawDoc) {
  const src = (rawDoc && typeof rawDoc === 'object' && !Array.isArray(rawDoc)) ? rawDoc : {};
  const legacyValues = {
    oficinasProbidad: Number.isFinite(Number(src.oficinasProbidad)) ? Math.max(0, Math.round(Number(src.oficinasProbidad))) : 65,
    canalesDenuncia: Number.isFinite(Number(src.canalesDenuncia)) ? Math.max(0, Math.round(Number(src.canalesDenuncia))) : 200,
    denunciasPenales: Number.isFinite(Number(src.denunciasPenales)) ? Math.max(0, Math.round(Number(src.denunciasPenales))) : 450,
    plataformasActivas: Number.isFinite(Number(src.plataformasActivas)) ? Math.max(0, Math.round(Number(src.plataformasActivas))) : 8
  };

  let metricas = [];
  if (Array.isArray(src.metricas) && src.metricas.length > 0) {
    metricas = src.metricas.map((item, idx) => {
      const m = (item && typeof item === 'object') ? item : {};
      const numId = Number(m.id);
      const valorNum = Number(m.valor);
      return {
        id: Number.isFinite(numId) && numId > 0 ? Math.round(numId) : (idx + 1),
        clave: String(m.clave || `metric_${idx + 1}`).trim().slice(0, 60),
        valor: Number.isFinite(valorNum) && valorNum >= 0 ? valorNum : 0,
        sufijo: String(m.sufijo !== undefined && m.sufijo !== null ? m.sufijo : '').trim().slice(0, 12),
        titulo: String(m.titulo || `Métrica ${idx + 1}`).trim().slice(0, 120),
        descripcion: String(m.descripcion !== undefined && m.descripcion !== null ? m.descripcion : '').trim().slice(0, 240),
        icono: normalizePortalIconClass(m.icono, 'fas fa-chart-line'),
        activo: m.activo !== false,
        orden: Number.isFinite(Number(m.orden)) ? Number(m.orden) : (idx + 1)
      };
    });
  } else {
    const descMap = (src.descripciones && typeof src.descripciones === 'object') ? src.descripciones : {};
    metricas = DEFAULT_PORTAL_METRICS.map(def => ({
      ...def,
      valor: legacyValues[def.clave] !== undefined ? legacyValues[def.clave] : def.valor,
      descripcion: descMap[def.clave] ? String(descMap[def.clave]).trim().slice(0, 240) : def.descripcion
    }));
  }

  // Deduplicar IDs en caso de inconsistencia previa y ordenar por 'orden'
  const seenIds = new Set();
  let maxId = metricas.reduce((acc, m) => Math.max(acc, Number(m.id) || 0), 0);
  metricas = metricas
    .map(m => {
      let id = m.id;
      if (seenIds.has(id)) {
        maxId += 1;
        id = maxId;
      }
      seenIds.add(id);
      return { ...m, id };
    })
    .sort((a, b) => (a.orden - b.orden) || (a.id - b.id))
    .map((m, idx) => ({ ...m, orden: idx + 1 }));

  // Sincronizar campos heredados para compatibilidad con SQL / validadores
  const syncedLegacy = { ...legacyValues };
  for (const key of Object.keys(syncedLegacy)) {
    const match = metricas.find(m => m.clave === key);
    if (match) {
      syncedLegacy[key] = Number.isFinite(Number(match.valor)) ? Math.max(0, Math.round(Number(match.valor))) : syncedLegacy[key];
    }
  }

  return {
    ...syncedLegacy,
    metricas
  };
}

function validateMetricPayload(body = {}, isPartial = false) {
  const errors = [];
  if (!isPartial || Object.prototype.hasOwnProperty.call(body, 'titulo')) {
    const titulo = String(body.titulo || '').trim();
    if (titulo.length < 2 || titulo.length > 120) {
      errors.push('El título de la métrica es obligatorio (entre 2 y 120 caracteres).');
    }
  }
  if (!isPartial || Object.prototype.hasOwnProperty.call(body, 'valor')) {
    const val = Number(body.valor);
    if (body.valor === '' || body.valor === null || body.valor === undefined || !Number.isFinite(val) || val < 0 || val > 999999999) {
      errors.push('El valor de la métrica debe ser un número mayor o igual a 0.');
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'descripcion')) {
    const desc = String(body.descripcion || '').trim();
    if (desc.length > 240) {
      errors.push('El texto debajo de la métrica no puede exceder los 240 caracteres.');
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'sufijo')) {
    const suf = String(body.sufijo || '').trim();
    if (suf.length > 12) {
      errors.push('El sufijo no puede exceder los 12 caracteres.');
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'icono')) {
    if (!isValidPortalIconInput(body.icono)) {
      errors.push('El ícono debe ser una clase FontAwesome válida (ejemplo: "fas fa-shield-alt").');
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'activo') && typeof body.activo !== 'boolean') {
    errors.push('El estado "activo" debe ser booleano.');
  }
  return errors;
}

async function readPortalState() {
  const { source, records, etag } = await hybridStorage.readModule('portal');
  const first = (Array.isArray(records) && records[0]) ? records[0] : {};
  const { id, ...rawPortal } = first;
  return {
    source,
    etag,
    portal: normalizePortalDocument(rawPortal)
  };
}

async function writePortalState(nextPortalDoc, userUpn, expectedHash = null, { fromCloud = false, firebaseIdToken = null } = {}) {
  const normalized = normalizePortalDocument(nextPortalDoc);
  const source = hybridStorage.getModuleSource('portal');
  if (source === 'sql' || source === 'firebase') {
    const result = await hybridStorage.updateRecord('portal', 1, normalized, userUpn, expectedHash, { firebaseIdToken });
    if (!fromCloud && source !== 'firebase') markLocalSyncWrite('datasets', 'portal');
    invalidateCloudDataCache('portal');
    return {
      source,
      newHash: result?.newHash || null,
      backupCreated: result?.backupCreated || (source === 'firebase' ? 'Firebase Firestore (28 Colecciones)' : 'Transacción SQL ACID'),
      portal: normalized
    };
  }
  const filePath = WHITELIST_JSON_MAP['portal'];
  const writeRes = atomicWriteJson(filePath, normalized, expectedHash, userUpn);
  if (!fromCloud) markLocalSyncWrite('datasets', 'portal');
  invalidateCloudDataCache('portal');
  return {
    source: 'json',
    newHash: writeRes.newHash,
    backupCreated: writeRes.backupCreated,
    portal: normalized
  };
}

// Endpoint público de métricas dinámicas del portal principal
app.get('/api/portal/metricas', async (req, res) => {
  try {
    if (hybridStorage.getModuleSource('portal') !== 'firebase') {
      await reconcileDatasetWithCloud('portal').catch(() => {});
    }
    const { source, portal, etag } = await readPortalState();
    if (etag) res.setHeader('ETag', `"${etag}"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('X-PIA-Storage-Source', source);
    const activeMetrics = portal.metricas.filter(m => m.activo !== false);
    res.json({
      oficinasProbidad: portal.oficinasProbidad,
      canalesDenuncia: portal.canalesDenuncia,
      denunciasPenales: portal.denunciasPenales,
      plataformasActivas: portal.plataformasActivas,
      metricas: activeMetrics,
      totalActivas: activeMetrics.length,
      carouselActive: activeMetrics.length > 4
    });
  } catch (err) {
    res.status(500).json({ error: 'No fue posible cargar las métricas del portal.' });
  }
});

// Lectura administrativa completa de métricas del portal
app.get('/api/admin/portal/metricas', requireAuth, requireOperator, requireModuleAccess('portal'), async (req, res) => {
  try {
    if (hybridStorage.getModuleSource('portal') !== 'firebase') {
      await reconcileDatasetWithCloud('portal', { force: req.query?.sync === '1' }).catch(() => {});
    }
    const { source, etag, portal } = await readPortalState();
    if (etag) res.setHeader('ETag', `"${etag}"`);
    res.setHeader('X-PIA-Storage-Source', source);
    res.json({
      success: true,
      portal,
      metricas: portal.metricas
    });
  } catch (err) {
    res.status(500).json({ error: 'No fue posible obtener las métricas del portal.' });
  }
});

// Crear una nueva métrica del portal principal
app.post('/api/admin/portal/metricas', requireAuth, requireOperator, requireModuleAccess('portal'), async (req, res) => {
  const body = req.body || {};
  const errors = validateMetricPayload(body, false);
  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join(' ') });
  }

  try {
    const { portal } = await readPortalState();
    const nextId = portal.metricas.reduce((max, m) => Math.max(max, Number(m.id) || 0), 0) + 1;
    const requestedOrder = Number(body.orden);
    const nextOrder = Number.isFinite(requestedOrder) && requestedOrder > 0
      ? requestedOrder
      : (portal.metricas.length + 1);

    const newMetric = {
      id: nextId,
      clave: `custom_${nextId}`,
      valor: Number(body.valor),
      sufijo: String(body.sufijo !== undefined && body.sufijo !== null ? body.sufijo : '').trim().slice(0, 12),
      titulo: String(body.titulo).trim().slice(0, 120),
      descripcion: String(body.descripcion !== undefined && body.descripcion !== null ? body.descripcion : '').trim().slice(0, 240),
      icono: normalizePortalIconClass(body.icono, 'fas fa-chart-line'),
      activo: body.activo !== undefined ? Boolean(body.activo) : true,
      orden: nextOrder
    };

    const nextPortal = {
      ...portal,
      metricas: [...portal.metricas, newMetric]
    };

    const ifMatch = cleanEtag(req.headers['if-match']);
    const firebaseIdToken = cleanFirebaseTokenHeader(req.headers['x-firebase-id-token']);
    const writeRes = await writePortalState(nextPortal, req.user.upn || req.user.email || 'sistema', ifMatch || null, { firebaseIdToken });
    const savedMetric = writeRes.portal.metricas.find(m => m.id === nextId) || newMetric;

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'CREACIÓN',
      module: 'portal',
      target: `data_portal.json (${writeRes.source.toUpperCase()})`,
      recordId: savedMetric.id,
      details: `Nueva métrica creada en el Portal Principal: '${savedMetric.titulo}' (${savedMetric.valor}${savedMetric.sufijo})`,
      previousValue: null,
      newValue: savedMetric,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (writeRes.newHash) res.setHeader('ETag', `"${writeRes.newHash}"`);
    res.status(201).json({
      success: true,
      metric: savedMetric,
      metricas: writeRes.portal.metricas,
      portal: writeRes.portal
    });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(err.statusCode || 400).json({ error: err.message || 'Error al crear la métrica del portal.', code: err.code });
  }
});

// Reordenar métricas del portal principal
app.put('/api/admin/portal/metricas/reorder', requireAuth, requireOperator, requireModuleAccess('portal'), async (req, res) => {
  const orderedIds = req.body?.orderedIds;
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return res.status(400).json({ error: 'Debe enviar el arreglo "orderedIds" para reordenar las métricas.' });
  }

  try {
    const { portal } = await readPortalState();
    const byId = new Map(portal.metricas.map(m => [String(m.id), m]));
    const reordered = [];
    const used = new Set();

    orderedIds.forEach(rawId => {
      const key = String(rawId);
      if (byId.has(key) && !used.has(key)) {
        used.add(key);
        reordered.push({ ...byId.get(key), orden: reordered.length + 1 });
      }
    });
    portal.metricas.forEach(m => {
      const key = String(m.id);
      if (!used.has(key)) {
        reordered.push({ ...m, orden: reordered.length + 1 });
      }
    });

    const ifMatch = cleanEtag(req.headers['if-match']);
    const firebaseIdToken = cleanFirebaseTokenHeader(req.headers['x-firebase-id-token']);
    const writeRes = await writePortalState({ ...portal, metricas: reordered }, req.user.upn || req.user.email || 'sistema', ifMatch || null, { firebaseIdToken });

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ACTUALIZACIÓN',
      module: 'portal',
      target: 'data_portal.json',
      recordId: 'reorder',
      details: `Orden de métricas del Portal Principal actualizado (${orderedIds.join(', ')})`,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (writeRes.newHash) res.setHeader('ETag', `"${writeRes.newHash}"`);
    res.json({ success: true, metricas: writeRes.portal.metricas, portal: writeRes.portal });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(err.statusCode || 400).json({ error: err.message || 'Error al reordenar las métricas.', code: err.code });
  }
});

// Actualizar una métrica existente del portal principal (valor, sufijo, título, texto inferior, ícono, estado)
app.put('/api/admin/portal/metricas/:id', requireAuth, requireOperator, requireModuleAccess('portal'), async (req, res) => {
  const metricId = Number(req.params.id);
  if (!Number.isFinite(metricId) || metricId <= 0) {
    return res.status(400).json({ error: 'ID de métrica inválido.' });
  }

  const body = req.body || {};
  const errors = validateMetricPayload(body, true);
  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join(' ') });
  }

  try {
    const { portal } = await readPortalState();
    const idx = portal.metricas.findIndex(m => Number(m.id) === metricId);
    if (idx === -1) {
      return res.status(404).json({ error: 'Métrica no encontrada.' });
    }

    const prevMetric = { ...portal.metricas[idx] };
    const updatedMetric = {
      ...prevMetric,
      valor: Object.prototype.hasOwnProperty.call(body, 'valor') ? Number(body.valor) : prevMetric.valor,
      sufijo: Object.prototype.hasOwnProperty.call(body, 'sufijo') ? String(body.sufijo || '').trim().slice(0, 12) : prevMetric.sufijo,
      titulo: Object.prototype.hasOwnProperty.call(body, 'titulo') ? String(body.titulo).trim().slice(0, 120) : prevMetric.titulo,
      descripcion: Object.prototype.hasOwnProperty.call(body, 'descripcion') ? String(body.descripcion || '').trim().slice(0, 240) : prevMetric.descripcion,
      icono: Object.prototype.hasOwnProperty.call(body, 'icono') ? normalizePortalIconClass(body.icono, prevMetric.icono) : prevMetric.icono,
      activo: Object.prototype.hasOwnProperty.call(body, 'activo') ? Boolean(body.activo) : prevMetric.activo,
      orden: Object.prototype.hasOwnProperty.call(body, 'orden') && Number.isFinite(Number(body.orden))
        ? Number(body.orden)
        : prevMetric.orden
    };

    const nextMetricas = [...portal.metricas];
    nextMetricas[idx] = updatedMetric;

    const ifMatch = cleanEtag(req.headers['if-match']);
    const firebaseIdToken = cleanFirebaseTokenHeader(req.headers['x-firebase-id-token']);
    const writeRes = await writePortalState({ ...portal, metricas: nextMetricas }, req.user.upn || req.user.email || 'sistema', ifMatch || null, { firebaseIdToken });
    const savedMetric = writeRes.portal.metricas.find(m => Number(m.id) === metricId) || updatedMetric;

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ACTUALIZACIÓN',
      module: 'portal',
      target: `data_portal.json (${writeRes.source.toUpperCase()})`,
      recordId: metricId,
      details: `Métrica #${metricId} ('${savedMetric.titulo}') actualizada en el Portal Principal`,
      previousValue: prevMetric,
      newValue: savedMetric,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (writeRes.newHash) res.setHeader('ETag', `"${writeRes.newHash}"`);
    res.json({
      success: true,
      metric: savedMetric,
      metricas: writeRes.portal.metricas,
      portal: writeRes.portal
    });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(err.statusCode || 400).json({ error: err.message || 'Error al actualizar la métrica del portal.', code: err.code });
  }
});

// Eliminar una métrica del portal principal
app.delete('/api/admin/portal/metricas/:id', requireAuth, requireOperator, requireModuleAccess('portal'), async (req, res) => {
  const metricId = Number(req.params.id);
  if (!Number.isFinite(metricId) || metricId <= 0) {
    return res.status(400).json({ error: 'ID de métrica inválido.' });
  }

  try {
    const { portal } = await readPortalState();
    const target = portal.metricas.find(m => Number(m.id) === metricId);
    if (!target) {
      return res.status(404).json({ error: 'Métrica no encontrada.' });
    }
    if (portal.metricas.length <= 1) {
      return res.status(400).json({ error: 'Debe permanecer al menos una métrica registrada en el portal.' });
    }

    const remaining = portal.metricas.filter(m => Number(m.id) !== metricId);
    const ifMatch = cleanEtag(req.headers['if-match']);
    const firebaseIdToken = cleanFirebaseTokenHeader(req.headers['x-firebase-id-token']);
    const writeRes = await writePortalState({ ...portal, metricas: remaining }, req.user.upn || req.user.email || 'sistema', ifMatch || null, { firebaseIdToken });

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ELIMINACIÓN',
      module: 'portal',
      target: `data_portal.json (${writeRes.source.toUpperCase()})`,
      recordId: metricId,
      details: `Métrica #${metricId} ('${target.titulo}') eliminada del Portal Principal`,
      previousValue: target,
      newValue: null,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (writeRes.newHash) res.setHeader('ETag', `"${writeRes.newHash}"`);
    res.json({
      success: true,
      metricas: writeRes.portal.metricas,
      portal: writeRes.portal
    });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(err.statusCode || 400).json({ error: err.message || 'Error al eliminar la métrica.', code: err.code });
  }
});

// ========================================================
// 5.E GESTIÓN DINÁMICA DE KPIs E IMÁGENES DE FONDO POR MÓDULO
// ========================================================

const VALID_UI_MODULES = ['portal', 'canales', 'directorio', 'tableros', 'riesgo', 'vehiculos'];

const MODULE_KPI_AUTO_CATALOG = {
  portal: [],
  canales: [
    { key: 'totalCanales', label: 'Total de canales habilitados (dinámico)' },
    { key: 'totalInstituciones', label: 'Instituciones filtradas / registradas (dinámico)' },
    { key: 'totalProtocolos', label: 'Instituciones con protocolo de actuación (dinámico)' }
  ],
  directorio: [
    { key: 'totalInstituciones', label: 'Instituciones registradas / filtradas (dinámico)' },
    { key: 'totalCorreo', label: 'Con correo electrónico (dinámico)' },
    { key: 'totalTelefono', label: 'Con teléfono (dinámico)' },
    { key: 'totalSolicitud', label: 'Con solicitud en línea (dinámico)' },
    { key: 'totalOficio', label: 'Con información de oficio (dinámico)' }
  ],
  tableros: [
    { key: 'totalInstituciones', label: 'Instituciones registradas (dinámico)' },
    { key: 'totalTableros', label: 'Tableros disponibles (dinámico)' },
    { key: 'totalMinisterios', label: 'Ministerios (dinámico)' },
    { key: 'totalSecretarias', label: 'Secretarías (dinámico)' },
    { key: 'totalOtras', label: 'Otras dependencias (dinámico)' }
  ],
  riesgo: [
    { key: 'totalInstituciones', label: 'Instituciones evaluadas en el ciclo (dinámico)' },
    { key: 'pctCumplen', label: 'Porcentaje que cumplen (dinámico)' },
    { key: 'pctEnProceso', label: 'Porcentaje en proceso (dinámico)' },
    { key: 'pctBuenasPracticas', label: 'Buenas prácticas GRC % (dinámico)' },
    { key: 'cicloActivo', label: 'Ciclo / Año seleccionado (dinámico)' }
  ],
  vehiculos: [
    { key: 'kpiCumple', label: 'Cumple 7/7 criterios (dinámico)' },
    { key: 'kpiProceso', label: 'En proceso 1-6 criterios (dinámico)' },
    { key: 'kpiNoCumple', label: 'No cumple 0/7 criterios (dinámico)' }
  ]
};

const DEFAULT_MODULES_UI_CONFIG = {
  backgrounds: {
    portal: [
      { id: 1, url: '/img/wallpaper_directorio_acceso_ejecutivo.png', titulo: 'Acceso Ejecutivo', activo: true, orden: 1 },
      { id: 2, url: '/img/gobiernoNumerosWall.jpg', titulo: 'Gobierno en Números', activo: true, orden: 2 },
      { id: 3, url: '/img/wallpaperportal2.png', titulo: 'Portal Integridad 2', activo: true, orden: 3 },
      { id: 4, url: '/img/wallpaperportal3.jpg', titulo: 'Portal Integridad 3', activo: true, orden: 4 },
      { id: 5, url: '/img/numeros.png', titulo: 'Datos y Cifras', activo: true, orden: 5 }
    ],
    canales: [
      { id: 1, url: '/img/canalesfondobanner.png', titulo: 'Canales Banner Principal', activo: true, orden: 1 },
      { id: 2, url: '/img/wallpapercanales1.jpg', titulo: 'Canales Fondo 1', activo: true, orden: 2 },
      { id: 3, url: '/img/wallpapercanales4.jpg', titulo: 'Canales Fondo 4', activo: true, orden: 3 },
      { id: 4, url: '/img/wallpapercanales5.jpg', titulo: 'Canales Fondo 5', activo: true, orden: 4 },
      { id: 5, url: '/img/L2.png', titulo: 'Canales Institucional', activo: true, orden: 5 }
    ],
    directorio: [
      { id: 1, url: '/img/directoriov2.2.png', titulo: 'Directorio Principal', activo: true, orden: 1 },
      { id: 2, url: '/img/wallpaperdirectorio.jpg', titulo: 'Directorio Fondo 2', activo: true, orden: 2 },
      { id: 3, url: '/img/wallpaper_directorio_acceso_ejecutivo.png', titulo: 'Acceso Ejecutivo', activo: true, orden: 3 },
      { id: 4, url: '/img/wallpaperportal3.jpg', titulo: 'Portal 3', activo: true, orden: 4 },
      { id: 5, url: '/img/logodirectorio2.png', titulo: 'Directorio Institucional', activo: true, orden: 5 }
    ],
    tableros: [
      { id: 1, url: '/img/gobiernoNumerosWall2.jpg', titulo: 'Gobierno en Números 2', activo: true, orden: 1 },
      { id: 2, url: '/img/gobiernoNumerosWall.jpg', titulo: 'Gobierno en Números 1', activo: true, orden: 2 },
      { id: 3, url: '/img/gobiernoNumerosWall3.jpg', titulo: 'Gobierno en Números 3', activo: true, orden: 3 },
      { id: 4, url: '/img/numeros.png', titulo: 'Indicadores y Cifras', activo: true, orden: 4 }
    ],
    riesgo: [
      { id: 1, url: '/img/gestion-de-riesgo.png', titulo: 'Gestión de Riesgo Principal', activo: true, orden: 1 },
      { id: 2, url: '/img/riesgo.png', titulo: 'Riesgo en la Mira 1', activo: true, orden: 2 },
      { id: 3, url: '/img/riesgo2.png', titulo: 'Riesgo en la Mira 2', activo: true, orden: 3 },
      { id: 4, url: '/img/riesgo3.jpg', titulo: 'Riesgo en la Mira 3', activo: true, orden: 4 }
    ],
    vehiculos: [
      { id: 1, url: '/img/vehiculosOficiales.png', titulo: 'Vehículos Oficiales', activo: true, orden: 1 },
      { id: 2, url: '/img/vehiculo1.jpg', titulo: 'Vehículos Fondo 1', activo: true, orden: 2 },
      { id: 3, url: '/img/vehiculos2.jpg', titulo: 'Vehículos Fondo 2', activo: true, orden: 3 },
      { id: 4, url: '/img/vehiculos3.jpg', titulo: 'Vehículos Fondo 3', activo: true, orden: 4 },
      { id: 5, url: '/img/vehiculos4.png', titulo: 'Vehículos Fondo 4', activo: true, orden: 5 }
    ]
  },
  sectionImages: {
    portal: {
      porqueExiste: '/img/wallpaperdirectorio.jpg'
    }
  },
  kpis: {
    canales: [
      { id: 1, clave: 'totalCanales', modoValor: 'auto', autoKey: 'totalCanales', valor: '0', sufijo: '', titulo: 'Canales disponibles', descripcion: 'Total de canales habilitados por las instituciones del Organismo Ejecutivo para recepcionar denuncias administrativas.', icono: 'fas fa-phone-alt', activo: true, orden: 1 },
      { id: 2, clave: 'totalInstituciones', modoValor: 'auto', autoKey: 'totalInstituciones', valor: '0', sufijo: '', titulo: 'Instituciones', descripcion: 'Cantidad total de dependencias e instituciones del Organismo Ejecutivo registradas en este directorio.', icono: 'fas fa-building', activo: true, orden: 2 },
      { id: 3, clave: 'totalProtocolos', modoValor: 'auto', autoKey: 'totalProtocolos', valor: '0', sufijo: '', titulo: 'Instituciones con protocolo de actuación', descripcion: 'Instituciones del Organismo Ejecutivo que cuentan con un protocolo interno formalizado para tramitar denuncias administrativas.', icono: 'fas fa-file-contract', activo: true, orden: 3, requiresConfigFlag: 'showProtocolos' },
      { id: 4, clave: 'accesoContinuo', modoValor: 'manual', autoKey: null, valor: '24/7', sufijo: '', titulo: 'Acceso continuo', descripcion: 'Portal disponible en línea las 24 horas del día, los 7 días de la semana, para consultar los medios oficiales de denuncia.', icono: 'fas fa-clock', activo: true, orden: 4 },
      { id: 5, clave: 'segura', modoValor: 'manual', autoKey: null, valor: '100', sufijo: '%', titulo: 'Segura', descripcion: 'Consulta pública sin registro previo y acceso directo a los canales oficiales de cada entidad bajo resguardo confidencial.', icono: 'fas fa-shield-alt', activo: true, orden: 5 },
      { id: 6, clave: 'actualizada', modoValor: 'manual', autoKey: null, valor: '100', sufijo: '%', titulo: 'Actualizada', descripcion: 'Directorio en revisión continua conforme las instituciones reportan cambios en sus puntos y medios de atención.', icono: 'fas fa-sync-alt', activo: true, orden: 6 },
      { id: 7, clave: 'validada', modoValor: 'manual', autoKey: null, valor: 'Validada', sufijo: '', titulo: 'Datos validados por CNC', descripcion: 'Información verificada por la Comisión Nacional contra la Corrupción en coordinación con las Instancias de Asuntos de Probidad.', icono: 'fas fa-user-secret', activo: true, orden: 7 }
    ],
    directorio: [
      { id: 1, clave: 'totalInstituciones', modoValor: 'auto', autoKey: 'totalInstituciones', valor: '0', sufijo: '', titulo: 'Instituciones registradas', descripcion: 'Dependencias del Organismo Ejecutivo incluidas en el directorio', icono: 'fas fa-building', activo: true, orden: 1 },
      { id: 2, clave: 'totalCorreo', modoValor: 'auto', autoKey: 'totalCorreo', valor: '0', sufijo: '', titulo: 'Con correo electrónico', descripcion: 'Unidades con dirección electrónica oficial de contacto', icono: 'fas fa-envelope', activo: true, orden: 2 },
      { id: 3, clave: 'totalTelefono', modoValor: 'auto', autoKey: 'totalTelefono', valor: '0', sufijo: '', titulo: 'Con teléfono', descripcion: 'Instituciones con línea telefónica de atención ciudadana', icono: 'fas fa-phone-alt', activo: true, orden: 3 },
      { id: 4, clave: 'totalSolicitud', modoValor: 'auto', autoKey: 'totalSolicitud', valor: '0', sufijo: '', titulo: 'Con solicitud en línea', descripcion: 'Cuentan con portal o formulario digital de acceso', icono: 'fas fa-globe', activo: true, orden: 4 },
      { id: 5, clave: 'totalOficio', modoValor: 'auto', autoKey: 'totalOficio', valor: '0', sufijo: '', titulo: 'Con información de oficio', descripcion: 'Disponen de enlace directo a su sección de información pública', icono: 'fas fa-file-alt', activo: true, orden: 5 }
    ],
    tableros: [
      { id: 1, clave: 'totalInstituciones', modoValor: 'auto', autoKey: 'totalInstituciones', valor: '0', sufijo: '', titulo: 'Instituciones registradas', descripcion: 'Entidades públicas integradas en la plataforma', icono: 'fas fa-building', activo: true, orden: 1 },
      { id: 2, clave: 'totalTableros', modoValor: 'auto', autoKey: 'totalTableros', valor: '0', sufijo: '', titulo: 'Tableros disponibles', descripcion: 'Tableros interactivos de rendición de cuentas publicados', icono: 'fas fa-table', activo: true, orden: 2 },
      { id: 3, clave: 'totalMinisterios', modoValor: 'auto', autoKey: 'totalMinisterios', valor: '0', sufijo: '', titulo: 'Ministerios', descripcion: 'Ministerios del Organismo Ejecutivo con tablero activo', icono: 'fas fa-university', activo: true, orden: 3 },
      { id: 4, clave: 'totalSecretarias', modoValor: 'auto', autoKey: 'totalSecretarias', valor: '0', sufijo: '', titulo: 'Secretarías', descripcion: 'Secretarías de la Presidencia con publicación activa', icono: 'fas fa-file-signature', activo: true, orden: 4 },
      { id: 5, clave: 'totalOtras', modoValor: 'auto', autoKey: 'totalOtras', valor: '0', sufijo: '', titulo: 'Otras dependencias', descripcion: 'Gobernaciones y dependencias descentralizadas', icono: 'fas fa-sitemap', activo: true, orden: 5 }
    ],
    riesgo: [
      { id: 1, clave: 'totalInstituciones', modoValor: 'auto', autoKey: 'totalInstituciones', valor: '0', sufijo: '', titulo: 'Instituciones', descripcion: 'Instituciones evaluadas en el ciclo de gestión de riesgos', icono: 'fas fa-building', activo: true, orden: 1 },
      { id: 2, clave: 'pctCumplen', modoValor: 'auto', autoKey: 'pctCumplen', valor: '0', sufijo: '%', titulo: 'Cumplen', descripcion: 'Instituciones que cumplen el lineamiento completo', icono: 'fas fa-check-circle', activo: true, orden: 2 },
      { id: 3, clave: 'pctEnProceso', modoValor: 'auto', autoKey: 'pctEnProceso', valor: '0', sufijo: '%', titulo: 'En proceso', descripcion: 'Instituciones en fase de implementación o cumplimiento parcial', icono: 'fas fa-spinner', activo: true, orden: 3 },
      { id: 4, clave: 'pctBuenasPracticas', modoValor: 'auto', autoKey: 'pctBuenasPracticas', valor: '0', sufijo: '%', titulo: 'Buenas prácticas GRC', descripcion: 'Adopción voluntaria de buenas prácticas de gestión de riesgos', icono: 'fas fa-star', activo: true, orden: 4 },
      { id: 5, clave: 'cicloActivo', modoValor: 'auto', autoKey: 'cicloActivo', valor: '2025', sufijo: '', titulo: 'Ciclo activo', descripcion: 'Año de evaluación seleccionado en la consulta', icono: 'fas fa-clock', activo: true, orden: 5 }
    ],
    vehiculos: [
      { id: 1, clave: 'kpiCumple', modoValor: 'auto', autoKey: 'kpiCumple', valor: '0', sufijo: '', titulo: 'Cumple (7/7)', descripcion: 'Instituciones que cumplen los 7 criterios evaluados', icono: 'fas fa-check-circle', activo: true, orden: 1 },
      { id: 2, clave: 'kpiProceso', modoValor: 'auto', autoKey: 'kpiProceso', valor: '0', sufijo: '', titulo: 'En proceso (1-6)', descripcion: 'Instituciones con cumplimiento parcial de criterios', icono: 'fas fa-clock', activo: true, orden: 2 },
      { id: 3, clave: 'kpiNoCumple', modoValor: 'auto', autoKey: 'kpiNoCumple', valor: '0', sufijo: '', titulo: 'No cumple (0/7)', descripcion: 'Instituciones sin criterios cumplidos registrados', icono: 'fas fa-times-circle', activo: true, orden: 3 }
    ]
  }
};

function normalizeUiModuleKey(raw) {
  const normalized = normalizeModuleKey(raw);
  if (VALID_UI_MODULES.includes(normalized)) return normalized;
  return null;
}

function isValidBackgroundImageUrl(rawUrl) {
  const val = String(rawUrl || '').trim();
  if (!val || val.length > 500 || /[\s"'`<>()\\;]/.test(val) || val.includes('..')) {
    return false;
  }
  if (/^\/(?:img|uploads\/backgrounds)\/[a-zA-Z0-9._-]+\.(?:png|jpe?g|webp)$/i.test(val)) {
    return true;
  }
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

function saveValidatedBase64Image(rawFilename, dataUrl) {
  const rawStr = String(dataUrl || '').trim();
  const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(rawStr);
  if (!match) {
    throw new Error('Formato de imagen no admitido. Solo se permiten archivos PNG, JPG/JPEG o WEBP.');
  }

  const declaredSubtype = match[1].toLowerCase();
  const base64Body = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(base64Body, 'base64');

  if (!buffer || buffer.length === 0) {
    throw new Error('El archivo de imagen está vacío o corrupto.');
  }
  if (buffer.length > 5 * 1024 * 1024) {
    throw new Error('La imagen excede el tamaño máximo permitido de 5 MB.');
  }

  // Validación estricta de magic bytes reales (impide falsificación de extensión o SVG/HTML)
  const isPng = buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47;
  const isJpeg = buffer.length >= 3 && buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF;
  const isWebp = buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  let finalExt = null;
  let mimeType = 'image/png';
  if (isPng && declaredSubtype === 'png') {
    finalExt = 'png';
    mimeType = 'image/png';
  } else if (isJpeg && (declaredSubtype === 'jpeg' || declaredSubtype === 'jpg')) {
    finalExt = 'jpg';
    mimeType = 'image/jpeg';
  } else if (isWebp && declaredSubtype === 'webp') {
    finalExt = 'webp';
    mimeType = 'image/webp';
  }

  if (!finalExt) {
    throw new Error('El contenido binario de la imagen no coincide con un archivo PNG, JPEG o WEBP válido.');
  }

  const rawStem = path.basename(String(rawFilename || 'fondo'), path.extname(String(rawFilename || '')));
  const cleanStem = rawStem.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'fondo';
  const uniqueSuffix = `${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const safeFilename = `${cleanStem}_${uniqueSuffix}.${finalExt}`;

  // Respaldo persistente en PIA_DATA_DIR/uploads/backgrounds (independiente del código fuente)
  const dataTargetPath = path.resolve(DATA_UPLOADS_BG_DIR, safeFilename);
  if (!dataTargetPath.startsWith(DATA_UPLOADS_BG_DIR + path.sep)) {
    throw new Error('Ruta de destino inválida fuera del directorio persistente de fondos.');
  }
  fs.writeFileSync(dataTargetPath, buffer);

  // Copia de compatibilidad en __dirname/uploads/backgrounds si el árbol de código permite escritura
  try {
    if (!fs.existsSync(UPLOADS_BG_DIR)) fs.mkdirSync(UPLOADS_BG_DIR, { recursive: true });
    const targetPath = path.resolve(UPLOADS_BG_DIR, safeFilename);
    if (targetPath.startsWith(UPLOADS_BG_DIR + path.sep)) {
      fs.writeFileSync(targetPath, buffer);
    }
  } catch (_) {}

  return {
    url: `/uploads/backgrounds/${safeFilename}`,
    filename: safeFilename,
    sizeBytes: buffer.length,
    mimeType,
    buffer
  };
}

function normalizeUiKpiList(moduleKey, rawList) {
  const defaults = DEFAULT_MODULES_UI_CONFIG.kpis[moduleKey] || [];
  const source = (Array.isArray(rawList) && rawList.length > 0) ? rawList : defaults;
  const allowedAuto = new Set((MODULE_KPI_AUTO_CATALOG[moduleKey] || []).map(a => a.key));
  const seenIds = new Set();
  let maxId = source.reduce((acc, item) => Math.max(acc, Number(item?.id) || 0), 0);

  return source
    .map((item, idx) => {
      const m = (item && typeof item === 'object') ? item : {};
      let id = Number.isFinite(Number(m.id)) && Number(m.id) > 0 ? Math.round(Number(m.id)) : (idx + 1);
      if (seenIds.has(id)) {
        maxId += 1;
        id = maxId;
      }
      seenIds.add(id);

      const requestedAutoKey = m.autoKey && allowedAuto.has(String(m.autoKey)) ? String(m.autoKey) : null;
      const modoValor = (m.modoValor === 'auto' && requestedAutoKey) ? 'auto' : 'manual';
      const valStr = m.valor !== undefined && m.valor !== null ? String(m.valor).trim().slice(0, 40) : '0';

      const normalized = {
        id,
        clave: String(m.clave || `kpi_${id}`).trim().slice(0, 60),
        modoValor,
        autoKey: modoValor === 'auto' ? requestedAutoKey : null,
        valor: valStr === '' ? '0' : valStr,
        sufijo: String(m.sufijo !== undefined && m.sufijo !== null ? m.sufijo : '').trim().slice(0, 12),
        titulo: String(m.titulo || `Indicador ${idx + 1}`).trim().slice(0, 120),
        descripcion: String(m.descripcion !== undefined && m.descripcion !== null ? m.descripcion : '').trim().slice(0, 240),
        icono: normalizePortalIconClass(m.icono, 'fas fa-chart-line'),
        activo: m.activo !== false,
        orden: Number.isFinite(Number(m.orden)) ? Number(m.orden) : (idx + 1)
      };
      if (m.requiresConfigFlag) {
        normalized.requiresConfigFlag = String(m.requiresConfigFlag).slice(0, 40);
      }
      return normalized;
    })
    .sort((a, b) => (a.orden - b.orden) || (a.id - b.id))
    .map((m, idx) => ({ ...m, orden: idx + 1 }));
}

function normalizeBackgroundList(moduleKey, rawList) {
  const defaults = DEFAULT_MODULES_UI_CONFIG.backgrounds[moduleKey] || [];
  const source = (Array.isArray(rawList) && rawList.length > 0) ? rawList : defaults;
  const seenIds = new Set();
  let maxId = source.reduce((acc, item) => Math.max(acc, Number(item?.id) || 0), 0);

  return source
    .map((item, idx) => {
      const b = (item && typeof item === 'object') ? item : {};
      let id = Number.isFinite(Number(b.id)) && Number(b.id) > 0 ? Math.round(Number(b.id)) : (idx + 1);
      if (seenIds.has(id)) {
        maxId += 1;
        id = maxId;
      }
      seenIds.add(id);

      const url = isValidBackgroundImageUrl(b.url) ? String(b.url).trim() : (defaults[0]?.url || '/img/wallpaperportal2.png');
      return {
        id,
        url,
        titulo: String(b.titulo || `Fondo ${idx + 1}`).trim().slice(0, 100),
        activo: b.activo !== false,
        orden: Number.isFinite(Number(b.orden)) ? Number(b.orden) : (idx + 1)
      };
    })
    .sort((a, b) => (a.orden - b.orden) || (a.id - b.id))
    .map((b, idx) => ({ ...b, orden: idx + 1 }));
}

function normalizeModulesUiConfig(rawDoc) {
  const src = (rawDoc && typeof rawDoc === 'object' && !Array.isArray(rawDoc)) ? rawDoc : {};
  const backgrounds = {};
  const kpis = {};

  for (const mod of VALID_UI_MODULES) {
    backgrounds[mod] = normalizeBackgroundList(mod, src.backgrounds?.[mod]);
    if (mod !== 'portal') {
      kpis[mod] = normalizeUiKpiList(mod, src.kpis?.[mod]);
    }
  }

  const rawPorqueExiste = src.sectionImages?.portal?.porqueExiste;
  const porqueExiste = isValidBackgroundImageUrl(rawPorqueExiste)
    ? String(rawPorqueExiste).trim()
    : DEFAULT_MODULES_UI_CONFIG.sectionImages.portal.porqueExiste;

  return {
    backgrounds,
    sectionImages: {
      portal: {
        porqueExiste
      }
    },
    kpis,
    updatedAt: src.updatedAt || null,
    updatedBy: src.updatedBy || null
  };
}

function readModulesUiConfig() {
  const raw = readJsonFile(MODULES_UI_CONFIG_FILE);
  const config = normalizeModulesUiConfig(raw);
  const etag = computeFileHash(MODULES_UI_CONFIG_FILE);
  return { config, etag };
}

async function readModulesUiConfigAsync() {
  const jsonState = readModulesUiConfig();
  if (await isSqlFeatureActive(['pia_modules_ui_kpis', 'pia_modules_ui_backgrounds', 'pia_modules_ui_section_images'])) {
    try {
      const sqlRes = await readModulesUiConfigFromSql();
      if (sqlRes) {
        const config = normalizeModulesUiConfig(sqlRes.rawConfig);
        return {
          config,
          etag: computeDatasetHash(config),
          source: 'sql'
        };
      }
      if (fs.existsSync(MODULES_UI_CONFIG_FILE)) {
        await writeModulesUiConfigToSql(jsonState.config, jsonState.config.updatedBy || 'sistema').catch(() => {});
      }
      return {
        config: jsonState.config,
        etag: computeDatasetHash(jsonState.config),
        source: 'sql'
      };
    } catch (err) {
      console.error('[ModulesUI SQL] Fallback a respaldo JSON:', err.message);
    }
  }
  return { ...jsonState, source: 'json' };
}

async function writeModulesUiConfigAsync(nextConfig, userUpn, expectedHash = null, { fromCloud = false } = {}) {
  const nowIso = new Date().toISOString();
  const normalized = normalizeModulesUiConfig({
    ...nextConfig,
    updatedAt: nextConfig?.updatedAt && fromCloud ? nextConfig.updatedAt : nowIso,
    updatedBy: userUpn || 'sistema'
  });

  if (await isSqlFeatureActive(['pia_modules_ui_kpis', 'pia_modules_ui_backgrounds', 'pia_modules_ui_section_images'])) {
    const current = await readModulesUiConfigAsync();
    assertEtagMatchValue(current.etag, expectedHash);
    await writeModulesUiConfigToSql(normalized, userUpn || 'sistema');
    const backupRes = safeWriteJsonBackup(MODULES_UI_CONFIG_FILE, normalized, userUpn);
    if (!fromCloud) markLocalSyncWrite('datasets', 'ui_config', normalized.updatedAt);
    invalidateCloudDataCache('ui_config');
    return {
      config: normalized,
      newHash: computeDatasetHash(normalized),
      backupCreated: backupRes.backupCreated || 'SQL + Respaldo JSON',
      source: 'sql'
    };
  }

  const writeRes = atomicWriteJson(MODULES_UI_CONFIG_FILE, normalized, expectedHash, userUpn);
  if (!fromCloud) markLocalSyncWrite('datasets', 'ui_config', normalized.updatedAt);
  invalidateCloudDataCache('ui_config');
  return {
    config: normalized,
    newHash: writeRes.newHash,
    backupCreated: writeRes.backupCreated,
    source: 'json'
  };
}

function validateModuleKpiPayload(moduleKey, body = {}, isPartial = false) {
  const errors = [];
  if (!isPartial || Object.prototype.hasOwnProperty.call(body, 'titulo')) {
    const titulo = String(body.titulo || '').trim();
    if (titulo.length < 2 || titulo.length > 120) {
      errors.push('El título del KPI es obligatorio (entre 2 y 120 caracteres).');
    }
  }

  const allowedAuto = new Set((MODULE_KPI_AUTO_CATALOG[moduleKey] || []).map(a => a.key));
  const modoValor = Object.prototype.hasOwnProperty.call(body, 'modoValor') ? body.modoValor : null;
  if (modoValor !== null && modoValor !== 'auto' && modoValor !== 'manual') {
    errors.push('El modo de valor debe ser "auto" o "manual".');
  }
  if (modoValor === 'auto') {
    const autoKey = String(body.autoKey || '').trim();
    if (!allowedAuto.has(autoKey)) {
      errors.push('La fuente dinámica (autoKey) seleccionada no pertenece a este módulo.');
    }
  } else if (!isPartial || Object.prototype.hasOwnProperty.call(body, 'valor')) {
    const valStr = String(body.valor !== undefined && body.valor !== null ? body.valor : '').trim();
    if (!valStr || valStr.length > 40) {
      errors.push('El valor del KPI es obligatorio (máximo 40 caracteres).');
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'descripcion')) {
    const desc = String(body.descripcion || '').trim();
    if (desc.length > 240) {
      errors.push('El texto debajo del KPI no puede exceder los 240 caracteres.');
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'sufijo')) {
    const suf = String(body.sufijo || '').trim();
    if (suf.length > 12) {
      errors.push('El sufijo no puede exceder los 12 caracteres.');
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'icono') && !isValidPortalIconInput(body.icono)) {
    errors.push('El ícono debe ser una clase FontAwesome válida (ejemplo: "fas fa-chart-line").');
  }
  if (Object.prototype.hasOwnProperty.call(body, 'activo') && typeof body.activo !== 'boolean') {
    errors.push('El estado "activo" debe ser booleano.');
  }
  return errors;
}

function validateBackgroundSlidePayload(body = {}, isPartial = false) {
  const errors = [];
  if (!isPartial || Object.prototype.hasOwnProperty.call(body, 'url')) {
    if (!isValidBackgroundImageUrl(body.url)) {
      errors.push('La ruta o URL de la imagen de fondo no es válida. Debe ser una imagen institucional (/img/...), un archivo cargado (/uploads/backgrounds/...) o una URL https:// válida.');
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'titulo')) {
    const titulo = String(body.titulo || '').trim();
    if (titulo.length > 100) {
      errors.push('El título descriptivo del fondo no puede exceder los 100 caracteres.');
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'activo') && typeof body.activo !== 'boolean') {
    errors.push('El estado "activo" debe ser booleano.');
  }
  return errors;
}

function checkUiModuleAccess(req, res, next) {
  const modKey = normalizeUiModuleKey(req.params.module);
  if (!modKey) {
    return res.status(400).json({ error: 'Módulo de interfaz no reconocido.' });
  }
  req.uiModuleKey = modKey;
  const modules = Array.isArray(req.user?.modules) ? req.user.modules : [];
  if (req.user?.role !== 'admin' && !modules.includes(modKey)) {
    return res.status(403).json({ error: `No posee permisos asignados para configurar el módulo "${modKey}".` });
  }
  next();
}

// Endpoint público unificado por módulo (KPIs activos y Fondos activos)
app.get('/api/ui/:module', async (req, res) => {
  const modKey = normalizeUiModuleKey(req.params.module);
  if (!modKey) {
    return res.status(404).json({ error: 'Módulo no encontrado.' });
  }
  try {
    await reconcileDatasetWithCloud('ui_config').catch(() => {});
    if (modKey === 'portal') await reconcileDatasetWithCloud('portal').catch(() => {});
    if (modKey === 'canales') await reconcileDatasetWithCloud('canales_settings').catch(() => {});
    const { config, etag } = await readModulesUiConfigAsync();
    if (etag) res.setHeader('ETag', `"${etag}"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

    let activeKpis = [];
    if (modKey === 'portal') {
      const { portal } = await readPortalState();
      activeKpis = portal.metricas.filter(m => m.activo !== false);
    } else {
      const canalesCfg = modKey === 'canales' ? await getCanalesSettingsAsync() : null;
      activeKpis = (config.kpis[modKey] || []).filter(k => {
        if (k.activo === false) return false;
        if (modKey === 'canales' && k.requiresConfigFlag === 'showProtocolos' && !canalesCfg.showProtocolos) {
          return false;
        }
        return true;
      });
    }

    const activeBackgrounds = (config.backgrounds[modKey] || []).filter(b => b.activo !== false);
    res.json({
      module: modKey,
      kpis: activeKpis,
      totalKpisActivas: activeKpis.length,
      carouselActive: activeKpis.length > 4,
      backgrounds: activeBackgrounds,
      totalFondosActivos: activeBackgrounds.length,
      sectionImages: config.sectionImages?.[modKey] || {}
    });
  } catch (err) {
    res.status(500).json({ error: 'No fue posible obtener la configuración visual del módulo.' });
  }
});

// Galería institucional (/img) y fondos subidos (/uploads/backgrounds) para el administrador
app.get('/api/admin/ui/backgrounds/gallery', requireAuth, requireOperator, async (req, res) => {
  try {
    const imgDir = path.join(__dirname, 'img');
    const items = [];
    const uploadMap = new Map();
    const imageExtRe = /\.(png|jpe?g|webp)$/i;

    for (const dir of [UPLOADS_BG_DIR, DATA_UPLOADS_BG_DIR]) {
      if (!fs.existsSync(dir)) continue;
      for (const fname of fs.readdirSync(dir)) {
        if (!imageExtRe.test(fname)) continue;
        const full = path.join(dir, fname);
        const stat = fs.statSync(full);
        if (stat.isFile()) {
          const prev = uploadMap.get(fname);
          if (!prev || stat.mtimeMs > prev.mtimeMs) {
            uploadMap.set(fname, {
              url: `/uploads/backgrounds/${fname}`,
              name: fname,
              source: 'upload',
              sizeBytes: stat.size,
              mtimeMs: stat.mtimeMs
            });
          }
        }
      }
    }

    if (await isSqlFeatureActive(['pia_ui_media_assets'])) {
      try {
        const sqlAssets = await listUiMediaAssetsFromSql();
        for (const a of sqlAssets) {
          if (!imageExtRe.test(a.filename)) continue;
          const prev = uploadMap.get(a.filename);
          if (!prev || a.mtimeMs > prev.mtimeMs) {
            uploadMap.set(a.filename, {
              url: `/uploads/backgrounds/${a.filename}`,
              name: a.filename,
              source: 'upload',
              sizeBytes: a.sizeBytes,
              mtimeMs: a.mtimeMs
            });
          }
        }
      } catch (_) {}
    }

    for (const entry of uploadMap.values()) {
      items.push(entry);
    }

    if (fs.existsSync(imgDir)) {
      for (const fname of fs.readdirSync(imgDir)) {
        if (!imageExtRe.test(fname)) continue;
        const full = path.join(imgDir, fname);
        const stat = fs.statSync(full);
        if (stat.isFile()) {
          items.push({
            url: `/img/${fname}`,
            name: fname,
            source: 'institutional',
            sizeBytes: stat.size,
            mtimeMs: stat.mtimeMs
          });
        }
      }
    }

    items.sort((a, b) => {
      if (a.source !== b.source) return a.source === 'upload' ? -1 : 1;
      return b.mtimeMs - a.mtimeMs;
    });

    res.json({ success: true, images: items });
  } catch (err) {
    res.status(500).json({ error: 'No fue posible listar la galería de imágenes.' });
  }
});

// Subida segura de imagen de fondo desde el equipo del operador/admin
app.post('/api/admin/ui/backgrounds/upload', requireAuth, requireOperator, async (req, res) => {
  const { filename, dataUrl, module: targetMod } = req.body || {};
  if (targetMod) {
    const norm = normalizeUiModuleKey(targetMod);
    if (!norm) return res.status(400).json({ error: 'Módulo destino inválido.' });
    const modules = Array.isArray(req.user.modules) ? req.user.modules : [];
    if (req.user.role !== 'admin' && !modules.includes(norm)) {
      return res.status(403).json({ error: `No posee permisos sobre el módulo "${norm}".` });
    }
  }

  try {
    const saved = saveValidatedBase64Image(filename, dataUrl);
    if (await isSqlFeatureActive(['pia_ui_media_assets'])) {
      await saveUiMediaAssetToSql({
        filename: saved.filename,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
        buffer: saved.buffer,
        uploadedBy: req.user.upn || req.user.email || 'sistema'
      });
    }
    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'CARGA DE IMAGEN',
      module: targetMod ? normalizeUiModuleKey(targetMod) : 'portal',
      target: saved.filename,
      details: `Imagen de fondo cargada (${saved.url}, ${Math.round(saved.sizeBytes / 1024)} KB)`,
      backupCreated: null,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });
    res.status(201).json({
      success: true,
      url: saved.url,
      filename: saved.filename,
      sizeBytes: saved.sizeBytes
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'No se pudo procesar la imagen cargada.' });
  }
});

// Eliminación controlada de imagen cargada en /uploads/backgrounds
app.delete('/api/admin/ui/backgrounds/upload/:filename', requireAuth, requireOperator, async (req, res) => {
  const rawName = String(req.params.filename || '').trim();
  if (!/^[a-zA-Z0-9._-]+\.(?:png|jpe?g|webp)$/i.test(rawName) || rawName.includes('..')) {
    return res.status(400).json({ error: 'Nombre de archivo inválido.' });
  }

  const resolvedCodePath = path.resolve(UPLOADS_BG_DIR, rawName);
  const resolvedDataPath = path.resolve(DATA_UPLOADS_BG_DIR, rawName);
  if (!resolvedCodePath.startsWith(UPLOADS_BG_DIR + path.sep) || !resolvedDataPath.startsWith(DATA_UPLOADS_BG_DIR + path.sep)) {
    return res.status(403).json({ error: 'Acceso denegado fuera del directorio de fondos.' });
  }

  try {
    let deletedAny = false;
    if (fs.existsSync(resolvedCodePath)) {
      try { fs.unlinkSync(resolvedCodePath); deletedAny = true; } catch (_) {}
    }
    if (fs.existsSync(resolvedDataPath)) {
      fs.unlinkSync(resolvedDataPath);
      deletedAny = true;
    }
    if (await isSqlFeatureActive(['pia_ui_media_assets'])) {
      const sqlDeleted = await deleteUiMediaAssetFromSql(rawName);
      if (sqlDeleted) deletedAny = true;
    }

    if (!deletedAny) {
      return res.status(404).json({ error: 'Imagen cargada no encontrada.' });
    }

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ELIMINACIÓN',
      module: 'portal',
      target: rawName,
      details: `Archivo de imagen cargada '/uploads/backgrounds/${rawName}' eliminado`,
      backupCreated: null,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'No se pudo eliminar el archivo de imagen.' });
  }
});

// Lectura administrativa completa de UI (KPIs y Fondos) por módulo
app.get('/api/admin/ui/:module', requireAuth, requireOperator, checkUiModuleAccess, async (req, res) => {
  const modKey = req.uiModuleKey;
  try {
    const forceCloud = req.query?.sync === '1';
    await reconcileDatasetWithCloud('ui_config', { force: forceCloud }).catch(() => {});
    if (modKey === 'portal') await reconcileDatasetWithCloud('portal', { force: forceCloud }).catch(() => {});
    const { config, etag } = await readModulesUiConfigAsync();
    if (etag) res.setHeader('ETag', `"${etag}"`);
    let kpis = [];
    if (modKey === 'portal') {
      const { portal } = await readPortalState();
      kpis = portal.metricas;
    } else {
      kpis = config.kpis[modKey] || [];
    }

    res.json({
      success: true,
      module: modKey,
      kpis,
      backgrounds: config.backgrounds[modKey] || [],
      sectionImages: config.sectionImages?.[modKey] || {},
      autoKeysCatalog: MODULE_KPI_AUTO_CATALOG[modKey] || [],
      updatedAt: config.updatedAt,
      updatedBy: config.updatedBy
    });
  } catch (err) {
    res.status(500).json({ error: 'Error obteniendo configuración de KPIs y fondos.' });
  }
});

// Crear KPI en módulo
app.post('/api/admin/ui/:module/kpis', requireAuth, requireOperator, checkUiModuleAccess, async (req, res) => {
  const modKey = req.uiModuleKey;
  if (modKey === 'portal') {
    return res.status(400).json({ error: 'Para el Portal Principal utilice /api/admin/portal/metricas.' });
  }
  const body = req.body || {};
  const errors = validateModuleKpiPayload(modKey, body, false);
  if (errors.length > 0) return res.status(400).json({ error: errors.join(' ') });

  try {
    const { config } = await readModulesUiConfigAsync();
    const list = config.kpis[modKey] || [];
    const nextId = list.reduce((max, k) => Math.max(max, Number(k.id) || 0), 0) + 1;
    const modoValor = body.modoValor === 'auto' ? 'auto' : 'manual';
    const newKpi = {
      id: nextId,
      clave: `custom_${nextId}`,
      modoValor,
      autoKey: modoValor === 'auto' ? String(body.autoKey).trim() : null,
      valor: modoValor === 'auto' ? '0' : String(body.valor).trim().slice(0, 40),
      sufijo: String(body.sufijo !== undefined && body.sufijo !== null ? body.sufijo : '').trim().slice(0, 12),
      titulo: String(body.titulo).trim().slice(0, 120),
      descripcion: String(body.descripcion !== undefined && body.descripcion !== null ? body.descripcion : '').trim().slice(0, 240),
      icono: normalizePortalIconClass(body.icono, 'fas fa-chart-line'),
      activo: body.activo !== undefined ? Boolean(body.activo) : true,
      orden: Number.isFinite(Number(body.orden)) && Number(body.orden) > 0 ? Number(body.orden) : (list.length + 1)
    };

    const nextConfig = {
      ...config,
      kpis: {
        ...config.kpis,
        [modKey]: [...list, newKpi]
      }
    };

    const ifMatch = cleanEtag(req.headers['if-match']);
    const writeRes = await writeModulesUiConfigAsync(nextConfig, req.user.upn || req.user.email || 'sistema', ifMatch || null);
    const savedKpi = writeRes.config.kpis[modKey].find(k => k.id === nextId) || newKpi;

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'CREACIÓN',
      module: modKey,
      target: `modules_ui_config.json (${modKey})`,
      recordId: savedKpi.id,
      details: `Nuevo KPI creado en módulo '${modKey}': '${savedKpi.titulo}'`,
      previousValue: null,
      newValue: savedKpi,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (writeRes.newHash) res.setHeader('ETag', `"${writeRes.newHash}"`);
    res.status(201).json({ success: true, kpi: savedKpi, kpis: writeRes.config.kpis[modKey] });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(400).json({ error: err.message || 'No se pudo crear el KPI.' });
  }
});

// Reordenar KPIs de un módulo
app.put('/api/admin/ui/:module/kpis/reorder', requireAuth, requireOperator, checkUiModuleAccess, async (req, res) => {
  const modKey = req.uiModuleKey;
  if (modKey === 'portal') {
    return res.status(400).json({ error: 'Para el Portal Principal utilice /api/admin/portal/metricas/reorder.' });
  }
  const orderedIds = req.body?.orderedIds;
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return res.status(400).json({ error: 'Debe enviar el arreglo "orderedIds".' });
  }

  try {
    const { config } = await readModulesUiConfigAsync();
    const list = config.kpis[modKey] || [];
    const byId = new Map(list.map(k => [String(k.id), k]));
    const reordered = [];
    const used = new Set();

    orderedIds.forEach(rawId => {
      const key = String(rawId);
      if (byId.has(key) && !used.has(key)) {
        used.add(key);
        reordered.push({ ...byId.get(key), orden: reordered.length + 1 });
      }
    });
    list.forEach(k => {
      const key = String(k.id);
      if (!used.has(key)) reordered.push({ ...k, orden: reordered.length + 1 });
    });

    const ifMatch = cleanEtag(req.headers['if-match']);
    const writeRes = await writeModulesUiConfigAsync({
      ...config,
      kpis: { ...config.kpis, [modKey]: reordered }
    }, req.user.upn || req.user.email || 'sistema', ifMatch || null);

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ACTUALIZACIÓN',
      module: modKey,
      target: `modules_ui_config.json (${modKey})`,
      recordId: 'kpis_reorder',
      details: `Orden de KPIs del módulo '${modKey}' actualizado`,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (writeRes.newHash) res.setHeader('ETag', `"${writeRes.newHash}"`);
    res.json({ success: true, kpis: writeRes.config.kpis[modKey] });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(400).json({ error: err.message || 'No se pudo reordenar los KPIs.' });
  }
});

// Editar KPI de un módulo
app.put('/api/admin/ui/:module/kpis/:id', requireAuth, requireOperator, checkUiModuleAccess, async (req, res) => {
  const modKey = req.uiModuleKey;
  if (modKey === 'portal') {
    return res.status(400).json({ error: 'Para el Portal Principal utilice /api/admin/portal/metricas/:id.' });
  }
  const kpiId = Number(req.params.id);
  if (!Number.isFinite(kpiId) || kpiId <= 0) {
    return res.status(400).json({ error: 'ID de KPI inválido.' });
  }

  const body = req.body || {};
  const errors = validateModuleKpiPayload(modKey, body, true);
  if (errors.length > 0) return res.status(400).json({ error: errors.join(' ') });

  try {
    const { config } = await readModulesUiConfigAsync();
    const list = config.kpis[modKey] || [];
    const idx = list.findIndex(k => Number(k.id) === kpiId);
    if (idx === -1) return res.status(404).json({ error: 'KPI no encontrado.' });

    const prev = { ...list[idx] };
    const nextModo = Object.prototype.hasOwnProperty.call(body, 'modoValor') ? body.modoValor : prev.modoValor;
    const nextAutoKey = nextModo === 'auto'
      ? (Object.prototype.hasOwnProperty.call(body, 'autoKey') ? String(body.autoKey).trim() : prev.autoKey)
      : null;

    const updated = {
      ...prev,
      modoValor: nextModo,
      autoKey: nextAutoKey,
      valor: Object.prototype.hasOwnProperty.call(body, 'valor') ? String(body.valor).trim().slice(0, 40) : prev.valor,
      sufijo: Object.prototype.hasOwnProperty.call(body, 'sufijo') ? String(body.sufijo || '').trim().slice(0, 12) : prev.sufijo,
      titulo: Object.prototype.hasOwnProperty.call(body, 'titulo') ? String(body.titulo).trim().slice(0, 120) : prev.titulo,
      descripcion: Object.prototype.hasOwnProperty.call(body, 'descripcion') ? String(body.descripcion || '').trim().slice(0, 240) : prev.descripcion,
      icono: Object.prototype.hasOwnProperty.call(body, 'icono') ? normalizePortalIconClass(body.icono, prev.icono) : prev.icono,
      activo: Object.prototype.hasOwnProperty.call(body, 'activo') ? Boolean(body.activo) : prev.activo,
      orden: Object.prototype.hasOwnProperty.call(body, 'orden') && Number.isFinite(Number(body.orden)) ? Number(body.orden) : prev.orden
    };

    const nextList = [...list];
    nextList[idx] = updated;

    const ifMatch = cleanEtag(req.headers['if-match']);
    const writeRes = await writeModulesUiConfigAsync({
      ...config,
      kpis: { ...config.kpis, [modKey]: nextList }
    }, req.user.upn || req.user.email || 'sistema', ifMatch || null);
    const savedKpi = writeRes.config.kpis[modKey].find(k => Number(k.id) === kpiId) || updated;

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ACTUALIZACIÓN',
      module: modKey,
      target: `modules_ui_config.json (${modKey})`,
      recordId: kpiId,
      details: `KPI #${kpiId} ('${savedKpi.titulo}') actualizado en módulo '${modKey}'`,
      previousValue: prev,
      newValue: savedKpi,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (writeRes.newHash) res.setHeader('ETag', `"${writeRes.newHash}"`);
    res.json({ success: true, kpi: savedKpi, kpis: writeRes.config.kpis[modKey] });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(400).json({ error: err.message || 'No se pudo actualizar el KPI.' });
  }
});

// Eliminar KPI de un módulo
app.delete('/api/admin/ui/:module/kpis/:id', requireAuth, requireOperator, checkUiModuleAccess, async (req, res) => {
  const modKey = req.uiModuleKey;
  if (modKey === 'portal') {
    return res.status(400).json({ error: 'Para el Portal Principal utilice /api/admin/portal/metricas/:id.' });
  }
  const kpiId = Number(req.params.id);
  if (!Number.isFinite(kpiId) || kpiId <= 0) {
    return res.status(400).json({ error: 'ID de KPI inválido.' });
  }

  try {
    const { config } = await readModulesUiConfigAsync();
    const list = config.kpis[modKey] || [];
    const target = list.find(k => Number(k.id) === kpiId);
    if (!target) return res.status(404).json({ error: 'KPI no encontrado.' });
    if (list.length <= 1) {
      return res.status(400).json({ error: 'Debe permanecer al menos un KPI registrado en el módulo.' });
    }

    const remaining = list.filter(k => Number(k.id) !== kpiId);
    const ifMatch = cleanEtag(req.headers['if-match']);
    const writeRes = await writeModulesUiConfigAsync({
      ...config,
      kpis: { ...config.kpis, [modKey]: remaining }
    }, req.user.upn || req.user.email || 'sistema', ifMatch || null);

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ELIMINACIÓN',
      module: modKey,
      target: `modules_ui_config.json (${modKey})`,
      recordId: kpiId,
      details: `KPI #${kpiId} ('${target.titulo}') eliminado del módulo '${modKey}'`,
      previousValue: target,
      newValue: null,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (writeRes.newHash) res.setHeader('ETag', `"${writeRes.newHash}"`);
    res.json({ success: true, kpis: writeRes.config.kpis[modKey] });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(400).json({ error: err.message || 'No se pudo eliminar el KPI.' });
  }
});

// Agregar imagen de fondo al slider de un módulo o del portal principal
app.post('/api/admin/ui/:module/backgrounds', requireAuth, requireOperator, checkUiModuleAccess, async (req, res) => {
  const modKey = req.uiModuleKey;
  const body = req.body || {};
  const errors = validateBackgroundSlidePayload(body, false);
  if (errors.length > 0) return res.status(400).json({ error: errors.join(' ') });

  try {
    const { config } = await readModulesUiConfigAsync();
    const list = config.backgrounds[modKey] || [];
    const nextId = list.reduce((max, b) => Math.max(max, Number(b.id) || 0), 0) + 1;
    const newSlide = {
      id: nextId,
      url: String(body.url).trim(),
      titulo: String(body.titulo || `Fondo ${nextId}`).trim().slice(0, 100),
      activo: body.activo !== undefined ? Boolean(body.activo) : true,
      orden: Number.isFinite(Number(body.orden)) && Number(body.orden) > 0 ? Number(body.orden) : (list.length + 1)
    };

    const ifMatch = cleanEtag(req.headers['if-match']);
    const writeRes = await writeModulesUiConfigAsync({
      ...config,
      backgrounds: { ...config.backgrounds, [modKey]: [...list, newSlide] }
    }, req.user.upn || req.user.email || 'sistema', ifMatch || null);
    const savedSlide = writeRes.config.backgrounds[modKey].find(b => b.id === nextId) || newSlide;

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'CREACIÓN',
      module: modKey,
      target: `modules_ui_config.json (${modKey})`,
      recordId: savedSlide.id,
      details: `Imagen de fondo agregada en '${modKey}': ${savedSlide.url}`,
      previousValue: null,
      newValue: savedSlide,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (writeRes.newHash) res.setHeader('ETag', `"${writeRes.newHash}"`);
    res.status(201).json({ success: true, background: savedSlide, backgrounds: writeRes.config.backgrounds[modKey] });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(400).json({ error: err.message || 'No se pudo agregar la imagen de fondo.' });
  }
});

// Reordenar imágenes de fondo de un módulo
app.put('/api/admin/ui/:module/backgrounds/reorder', requireAuth, requireOperator, checkUiModuleAccess, async (req, res) => {
  const modKey = req.uiModuleKey;
  const orderedIds = req.body?.orderedIds;
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return res.status(400).json({ error: 'Debe enviar el arreglo "orderedIds".' });
  }

  try {
    const { config } = await readModulesUiConfigAsync();
    const list = config.backgrounds[modKey] || [];
    const byId = new Map(list.map(b => [String(b.id), b]));
    const reordered = [];
    const used = new Set();

    orderedIds.forEach(rawId => {
      const key = String(rawId);
      if (byId.has(key) && !used.has(key)) {
        used.add(key);
        reordered.push({ ...byId.get(key), orden: reordered.length + 1 });
      }
    });
    list.forEach(b => {
      const key = String(b.id);
      if (!used.has(key)) reordered.push({ ...b, orden: reordered.length + 1 });
    });

    const ifMatch = cleanEtag(req.headers['if-match']);
    const writeRes = await writeModulesUiConfigAsync({
      ...config,
      backgrounds: { ...config.backgrounds, [modKey]: reordered }
    }, req.user.upn || req.user.email || 'sistema', ifMatch || null);

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ACTUALIZACIÓN',
      module: modKey,
      target: `modules_ui_config.json (${modKey})`,
      recordId: 'backgrounds_reorder',
      details: `Orden de imágenes de fondo actualizado en '${modKey}'`,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (writeRes.newHash) res.setHeader('ETag', `"${writeRes.newHash}"`);
    res.json({ success: true, backgrounds: writeRes.config.backgrounds[modKey] });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(400).json({ error: err.message || 'No se pudo reordenar los fondos.' });
  }
});

// Editar imagen de fondo existente
app.put('/api/admin/ui/:module/backgrounds/:id', requireAuth, requireOperator, checkUiModuleAccess, async (req, res) => {
  const modKey = req.uiModuleKey;
  const bgId = Number(req.params.id);
  if (!Number.isFinite(bgId) || bgId <= 0) {
    return res.status(400).json({ error: 'ID de fondo inválido.' });
  }

  const body = req.body || {};
  const errors = validateBackgroundSlidePayload(body, true);
  if (errors.length > 0) return res.status(400).json({ error: errors.join(' ') });

  try {
    const { config } = await readModulesUiConfigAsync();
    const list = config.backgrounds[modKey] || [];
    const idx = list.findIndex(b => Number(b.id) === bgId);
    if (idx === -1) return res.status(404).json({ error: 'Imagen de fondo no encontrada.' });

    const prev = { ...list[idx] };
    const updated = {
      ...prev,
      url: Object.prototype.hasOwnProperty.call(body, 'url') ? String(body.url).trim() : prev.url,
      titulo: Object.prototype.hasOwnProperty.call(body, 'titulo') ? String(body.titulo || '').trim().slice(0, 100) : prev.titulo,
      activo: Object.prototype.hasOwnProperty.call(body, 'activo') ? Boolean(body.activo) : prev.activo,
      orden: Object.prototype.hasOwnProperty.call(body, 'orden') && Number.isFinite(Number(body.orden)) ? Number(body.orden) : prev.orden
    };

    const nextList = [...list];
    nextList[idx] = updated;

    const ifMatch = cleanEtag(req.headers['if-match']);
    const writeRes = await writeModulesUiConfigAsync({
      ...config,
      backgrounds: { ...config.backgrounds, [modKey]: nextList }
    }, req.user.upn || req.user.email || 'sistema', ifMatch || null);
    const saved = writeRes.config.backgrounds[modKey].find(b => Number(b.id) === bgId) || updated;

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ACTUALIZACIÓN',
      module: modKey,
      target: `modules_ui_config.json (${modKey})`,
      recordId: bgId,
      details: `Imagen de fondo #${bgId} actualizada en '${modKey}'`,
      previousValue: prev,
      newValue: saved,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (writeRes.newHash) res.setHeader('ETag', `"${writeRes.newHash}"`);
    res.json({ success: true, background: saved, backgrounds: writeRes.config.backgrounds[modKey] });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(400).json({ error: err.message || 'No se pudo actualizar la imagen de fondo.' });
  }
});

// Eliminar imagen de fondo del slider
app.delete('/api/admin/ui/:module/backgrounds/:id', requireAuth, requireOperator, checkUiModuleAccess, async (req, res) => {
  const modKey = req.uiModuleKey;
  const bgId = Number(req.params.id);
  if (!Number.isFinite(bgId) || bgId <= 0) {
    return res.status(400).json({ error: 'ID de fondo inválido.' });
  }

  try {
    const { config } = await readModulesUiConfigAsync();
    const list = config.backgrounds[modKey] || [];
    const target = list.find(b => Number(b.id) === bgId);
    if (!target) return res.status(404).json({ error: 'Imagen de fondo no encontrada.' });
    if (list.length <= 1) {
      return res.status(400).json({ error: 'Debe permanecer al menos una imagen de fondo configurada.' });
    }

    const remaining = list.filter(b => Number(b.id) !== bgId);
    const ifMatch = cleanEtag(req.headers['if-match']);
    const writeRes = await writeModulesUiConfigAsync({
      ...config,
      backgrounds: { ...config.backgrounds, [modKey]: remaining }
    }, req.user.upn || req.user.email || 'sistema', ifMatch || null);

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ELIMINACIÓN',
      module: modKey,
      target: `modules_ui_config.json (${modKey})`,
      recordId: bgId,
      details: `Imagen de fondo #${bgId} (${target.url}) eliminada de '${modKey}'`,
      previousValue: target,
      newValue: null,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (writeRes.newHash) res.setHeader('ETag', `"${writeRes.newHash}"`);
    res.json({ success: true, backgrounds: writeRes.config.backgrounds[modKey] });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(400).json({ error: err.message || 'No se pudo eliminar la imagen de fondo.' });
  }
});

// Actualizar imagen destacada de sección (Portal Principal: ¿Por qué existe?)
app.put('/api/admin/ui/:module/section-images', requireAuth, requireOperator, checkUiModuleAccess, async (req, res) => {
  const modKey = req.uiModuleKey;
  if (modKey !== 'portal') {
    return res.status(400).json({ error: 'Solo el Portal Principal dispone de imagen de sección configurable.' });
  }
  const { porqueExiste } = req.body || {};
  if (!isValidBackgroundImageUrl(porqueExiste)) {
    return res.status(400).json({ error: 'Ruta o URL de imagen inválida.' });
  }

  try {
    const { config } = await readModulesUiConfigAsync();
    const prevVal = config.sectionImages?.portal?.porqueExiste || null;
    const ifMatch = cleanEtag(req.headers['if-match']);
    const writeRes = await writeModulesUiConfigAsync({
      ...config,
      sectionImages: {
        ...config.sectionImages,
        portal: { porqueExiste: String(porqueExiste).trim() }
      }
    }, req.user.upn || req.user.email || 'sistema', ifMatch || null);

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ACTUALIZACIÓN',
      module: 'portal',
      target: 'modules_ui_config.json (portal.porqueExiste)',
      recordId: 'porqueExiste',
      details: `Imagen de sección "¿Por qué existe?" actualizada a ${String(porqueExiste).trim()}`,
      previousValue: prevVal,
      newValue: String(porqueExiste).trim(),
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (writeRes.newHash) res.setHeader('ETag', `"${writeRes.newHash}"`);
    res.json({ success: true, sectionImages: writeRes.config.sectionImages.portal });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(400).json({ error: err.message || 'No se pudo actualizar la imagen de sección.' });
  }
});

// Restaurar valores predeterminados de KPIs o Fondos para un módulo
app.post('/api/admin/ui/:module/reset-defaults', requireAuth, requireOperator, checkUiModuleAccess, async (req, res) => {
  const modKey = req.uiModuleKey;
  const scope = req.body?.scope === 'kpis' ? 'kpis' : 'backgrounds';
  if (scope === 'kpis' && modKey === 'portal') {
    return res.status(400).json({ error: 'Los KPIs del Portal Principal se gestionan directamente desde Métricas Portal.' });
  }

  try {
    const { config } = await readModulesUiConfigAsync();
    const nextConfig = { ...config };
    if (scope === 'backgrounds') {
      nextConfig.backgrounds = {
        ...config.backgrounds,
        [modKey]: JSON.parse(JSON.stringify(DEFAULT_MODULES_UI_CONFIG.backgrounds[modKey] || []))
      };
      if (modKey === 'portal') {
        nextConfig.sectionImages = {
          ...config.sectionImages,
          portal: { ...DEFAULT_MODULES_UI_CONFIG.sectionImages.portal }
        };
      }
    } else {
      nextConfig.kpis = {
        ...config.kpis,
        [modKey]: JSON.parse(JSON.stringify(DEFAULT_MODULES_UI_CONFIG.kpis[modKey] || []))
      };
    }

    const ifMatch = cleanEtag(req.headers['if-match']);
    const writeRes = await writeModulesUiConfigAsync(nextConfig, req.user.upn || req.user.email || 'sistema', ifMatch || null);

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'RESTAURACIÓN',
      module: modKey,
      target: `modules_ui_config.json (${modKey}.${scope})`,
      recordId: scope,
      details: `Valores predeterminados de ${scope === 'kpis' ? 'KPIs' : 'imágenes de fondo'} restaurados para '${modKey}'`,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (writeRes.newHash) res.setHeader('ETag', `"${writeRes.newHash}"`);
    res.json({
      success: true,
      kpis: writeRes.config.kpis[modKey] || [],
      backgrounds: writeRes.config.backgrounds[modKey] || [],
      sectionImages: writeRes.config.sectionImages?.[modKey] || {}
    });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(400).json({ error: err.message || 'No se pudo restaurar la configuración.' });
  }
});

// ========================================================
// 5.F ADMINISTRACIÓN DE TEXTOS ESTÁTICOS DEL PORTAL PRINCIPAL
// ========================================================

const ALL_TEXT_DOC_IDS = ['portal', ...TEXT_MODULES_ORDER];
const CLOUD_TEXT_CACHE_TTL_MS = 15000;
const cloudTextCache = new Map(); // docId -> { fetchedAt, data }

function invalidateCloudTextCache(docId = null) {
  if (docId) {
    cloudTextCache.delete(docId);
  } else {
    cloudTextCache.clear();
  }
}

function readPreservedTextsSnapshot() {
  const raw = readJsonFile(PRESERVED_TEXTS_SNAPSHOT_FILE);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { schemaVersion: 1, updatedAt: null, updatedBy: null, modules: {} };
  }
  const modules = (raw.modules && typeof raw.modules === 'object' && !Array.isArray(raw.modules))
    ? raw.modules
    : {};
  return {
    schemaVersion: 1,
    updatedAt: raw.updatedAt || null,
    updatedBy: raw.updatedBy || null,
    modules
  };
}

function persistPreservedTextsSnapshot(triggerUser = 'sistema') {
  try {
    const modules = {};
    const portalRaw = readJsonFile(PORTAL_TEXTS_FILE);
    const portalNorm = normalizePortalTextsDoc(portalRaw);
    modules.portal = {
      overrides: portalNorm.overrides,
      updatedAt: portalNorm.updatedAt,
      updatedBy: portalNorm.updatedBy
    };

    for (const modKey of TEXT_MODULES_ORDER) {
      const def = getModuleTextsDefinition(modKey);
      if (!def) continue;
      const modRaw = readJsonFile(path.join(DATA_DIR, def.fileName));
      const modNorm = normalizeModuleTextsDoc(def.key, modRaw);
      modules[def.key] = {
        overrides: modNorm.overrides,
        updatedAt: modNorm.updatedAt,
        updatedBy: modNorm.updatedBy
      };
    }

    const snapshotPayload = {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      updatedBy: triggerUser || 'sistema',
      modules
    };
    const tempFile = path.join(DATA_DIR, `.tmp_preserved_texts_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`);
    fs.writeFileSync(tempFile, JSON.stringify(snapshotPayload, null, 2), 'utf8');
    fs.renameSync(tempFile, PRESERVED_TEXTS_SNAPSHOT_FILE);
  } catch (err) {
    console.error('Advertencia actualizando preserved_texts_snapshot.json:', err.message);
  }
}

function parseFirestoreMapStringEntries(mapField) {
  const fields = mapField?.mapValue?.fields;
  if (!fields || typeof fields !== 'object') return {};
  const result = {};
  for (const [k, valObj] of Object.entries(fields)) {
    if (valObj && typeof valObj.stringValue === 'string') {
      result[k] = valObj.stringValue;
    }
  }
  return result;
}

function parseFirestorePublishedTextsDoc(docJson, docId) {
  if (!docJson || typeof docJson !== 'object' || !docJson.fields) return null;
  const f = docJson.fields;
  const rawOverrides = parseFirestoreMapStringEntries(f.overrides);
  const norm = docId === 'portal'
    ? normalizePortalTextsDoc({ overrides: rawOverrides })
    : normalizeModuleTextsDoc(docId, { overrides: rawOverrides });

  const isoCandidate = f.clientUpdatedAtIso?.stringValue
    || f.updatedAt?.timestampValue
    || docJson.updateTime
    || null;

  return {
    exists: true,
    docId,
    overrides: norm.overrides,
    modifiedCount: Object.keys(norm.overrides).length,
    updatedAt: isoCandidate
  };
}

async function fetchFirestorePublishedTextsDoc(docId, { force = false } = {}) {
  if (!FIREBASE_PROJECT_ID || !FIRESTORE_DATABASE_ID || !ALL_TEXT_DOC_IDS.includes(docId)) {
    return null;
  }
  const now = Date.now();
  const cached = cloudTextCache.get(docId);
  if (!force && cached && (now - cached.fetchedAt) < CLOUD_TEXT_CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents/published_texts/${encodeURIComponent(docId)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal
    }).finally(() => clearTimeout(timer));

    if (res.status === 404) {
      const notFoundData = { exists: false, docId, overrides: {}, modifiedCount: 0, updatedAt: null };
      cloudTextCache.set(docId, { fetchedAt: now, data: notFoundData });
      return notFoundData;
    }

    if (!res.ok) {
      return cached ? cached.data : null;
    }

    const docJson = await res.json();
    const parsed = parseFirestorePublishedTextsDoc(docJson, docId);
    if (parsed) {
      cloudTextCache.set(docId, { fetchedAt: now, data: parsed });
      return parsed;
    }
    return cached ? cached.data : null;
  } catch (_) {
    return cached ? cached.data : null;
  }
}

function parseIsoMs(iso) {
  if (!iso || typeof iso !== 'string') return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function areOverrideMapsEqual(a = {}, b = {}) {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (a[k] !== b[k]) return false;
  }
  return true;
}

async function reconcileTextDocWithCloud(docId, localState, { force = false } = {}) {
  const cloudDoc = await fetchFirestorePublishedTextsDoc(docId, { force });
  if (!cloudDoc || !cloudDoc.exists) {
    return {
      doc: localState.doc,
      etag: localState.etag,
      cloudSync: {
        available: Boolean(FIRESTORE_DATABASE_ID),
        existsInCloud: false,
        cloudUpdatedAt: null,
        cloudModifiedCount: 0,
        syncedFromCloud: false
      }
    };
  }

  const localMs = parseIsoMs(localState.doc.updatedAt);
  const cloudMs = parseIsoMs(cloudDoc.updatedAt);
  const differs = !areOverrideMapsEqual(localState.doc.overrides, cloudDoc.overrides);
  const cloudHasOverrides = Object.keys(cloudDoc.overrides).length > 0;
  const localIsEmpty = Object.keys(localState.doc.overrides).length === 0;
  const shouldAdoptCloud = differs && (
    cloudMs > (localMs + 1000) ||
    (!localState.doc.updatedAt && cloudHasOverrides) ||
    (localIsEmpty && localState.doc.updatedBy === 'sistema' && cloudHasOverrides)
  );

  if (shouldAdoptCloud) {
    const writeRes = docId === 'portal'
      ? await writePortalTextsStateAsync(cloudDoc.overrides, 'cloud-sync', null, cloudDoc.updatedAt || new Date().toISOString())
      : await writeModuleTextsStateAsync(docId, cloudDoc.overrides, 'cloud-sync', null, cloudDoc.updatedAt || new Date().toISOString());
    markCloudSyncApplied('texts', docId, writeRes.doc.updatedAt);

    return {
      doc: writeRes.doc,
      etag: writeRes.newHash,
      cloudSync: {
        available: true,
        existsInCloud: true,
        cloudUpdatedAt: cloudDoc.updatedAt,
        cloudModifiedCount: cloudDoc.modifiedCount,
        syncedFromCloud: true
      }
    };
  }

  return {
    doc: localState.doc,
    etag: localState.etag,
    cloudSync: {
      available: true,
      existsInCloud: true,
      cloudUpdatedAt: cloudDoc.updatedAt,
      cloudModifiedCount: cloudDoc.modifiedCount,
      syncedFromCloud: false
    }
  };
}

function readPortalTextsState() {
  if (!fs.existsSync(PORTAL_TEXTS_FILE)) {
    const snap = readPreservedTextsSnapshot();
    const baked = readBakedTextOverridesFile(__dirname);
    const savedPortal = (snap.modules?.portal && Object.keys(snap.modules.portal.overrides || {}).length > 0)
      ? snap.modules.portal
      : baked?.modules?.portal;
    const initNorm = normalizePortalTextsDoc(
      savedPortal && Object.keys(savedPortal.overrides || {}).length > 0
        ? savedPortal
        : { overrides: {}, updatedAt: null, updatedBy: null }
    );
    safeWriteJsonBackup(PORTAL_TEXTS_FILE, {
      overrides: initNorm.overrides,
      updatedAt: initNorm.updatedAt,
      updatedBy: initNorm.updatedBy
    }, 'sistema');
  }
  let raw = readJsonFile(PORTAL_TEXTS_FILE);
  let doc = normalizePortalTextsDoc(raw);

  // Hidratación de respaldo si el archivo local quedó sin ediciones iniciales mientras existe instantánea preservada o código materializado
  if (Object.keys(doc.overrides).length === 0 && !doc.updatedAt) {
    const snap = readPreservedTextsSnapshot();
    const baked = readBakedTextOverridesFile(__dirname);
    const savedPortal = (snap.modules?.portal && Object.keys(snap.modules.portal.overrides || {}).length > 0)
      ? snap.modules.portal
      : baked?.modules?.portal;
    if (savedPortal && Object.keys(savedPortal.overrides || {}).length > 0) {
      const hydrated = normalizePortalTextsDoc(savedPortal);
      if (Object.keys(hydrated.overrides).length > 0) {
        safeWriteJsonBackup(PORTAL_TEXTS_FILE, {
          overrides: hydrated.overrides,
          updatedAt: hydrated.updatedAt || null,
          updatedBy: hydrated.updatedBy || 'snapshot-recovery'
        }, 'sistema');
        doc = hydrated;
      }
    }
  }

  const etag = computeFileHash(PORTAL_TEXTS_FILE);
  return { doc, etag };
}

async function readPortalTextsStateAsync() {
  const jsonState = readPortalTextsState();
  if (await isSqlFeatureActive(['pia_site_texts'], 'portal')) {
    try {
      const sqlRes = await readSiteTextsFromSql('portal');
      if (sqlRes) {
        const doc = normalizePortalTextsDoc({
          overrides: sqlRes.overrides,
          updatedAt: sqlRes.updatedAt,
          updatedBy: sqlRes.updatedBy
        });
        return {
          doc,
          etag: computeDatasetHash({ overrides: doc.overrides, updatedAt: doc.updatedAt, updatedBy: doc.updatedBy }),
          source: 'sql'
        };
      }
      if (jsonState.doc.updatedAt || Object.keys(jsonState.doc.overrides).length > 0) {
        await writeSiteTextsToSql('portal', jsonState.doc.overrides, jsonState.doc.updatedBy || 'sistema', jsonState.doc.updatedAt).catch(() => {});
      }
      return {
        doc: jsonState.doc,
        etag: computeDatasetHash({ overrides: jsonState.doc.overrides, updatedAt: jsonState.doc.updatedAt, updatedBy: jsonState.doc.updatedBy }),
        source: 'sql'
      };
    } catch (err) {
      console.error('[PortalTexts SQL] Fallback a respaldo JSON:', err.message);
    }
  }
  return { ...jsonState, source: 'json' };
}

function buildAdminPortalTextsPayload(doc, cloudSync = null) {
  const sectionLabelMap = new Map(PORTAL_TEXT_SECTIONS.map(s => [s.id, s.label]));
  const items = PORTAL_TEXT_CATALOG.map(entry => {
    const currentValue = doc.texts[entry.key] ?? entry.defaultText;
    const isModified = Object.prototype.hasOwnProperty.call(doc.overrides, entry.key) && currentValue !== entry.defaultText;
    return {
      key: entry.key,
      section: entry.section,
      sectionLabel: sectionLabelMap.get(entry.section) || entry.section,
      label: entry.label,
      description: entry.description,
      defaultText: entry.defaultText,
      currentValue,
      isModified,
      maxLength: entry.maxLength,
      multiline: Boolean(entry.multiline)
    };
  });
  const modifiedCount = items.filter(i => i.isModified).length;
  return {
    sections: PORTAL_TEXT_SECTIONS,
    items,
    texts: doc.texts,
    overrides: doc.overrides,
    stats: {
      total: items.length,
      modified: modifiedCount
    },
    updatedAt: doc.updatedAt,
    updatedBy: doc.updatedBy,
    ...(cloudSync ? { cloudSync } : {})
  };
}

function materializeAllTextsToCode({ force = false } = {}) {
  if (!force && !shouldAutoMaterializeCode()) return null;
  try {
    const portalRaw = readJsonFile(PORTAL_TEXTS_FILE);
    const portalDoc = normalizePortalTextsDoc(portalRaw);
    const moduleDocs = {};
    for (const modKey of TEXT_MODULES_ORDER) {
      const def = getModuleTextsDefinition(modKey);
      if (!def) continue;
      const modRaw = readJsonFile(path.join(DATA_DIR, def.fileName));
      moduleDocs[def.key] = normalizeModuleTextsDoc(def.key, modRaw);
    }
    return materializeBakedTextFiles(__dirname, { portalDoc, moduleDocs });
  } catch (err) {
    console.error('Advertencia materializando archivos de textos en código:', err.message);
    return null;
  }
}

async function materializeAllTextsToCodeAsync({ force = false } = {}) {
  if (!force && !shouldAutoMaterializeCode()) return null;
  try {
    const { doc: portalDoc } = await readPortalTextsStateAsync();
    const moduleDocs = {};
    for (const modKey of TEXT_MODULES_ORDER) {
      const def = getModuleTextsDefinition(modKey);
      if (!def) continue;
      const { doc } = await readModuleTextsStateAsync(def.key);
      moduleDocs[def.key] = doc;
    }
    return materializeBakedTextFiles(__dirname, { portalDoc, moduleDocs });
  } catch (err) {
    console.error('Advertencia materializando archivos de textos en código:', err.message);
    return null;
  }
}

async function writePortalTextsStateAsync(nextOverrides, userUpn, expectedHash = null, explicitUpdatedAt = null) {
  const normalized = normalizePortalTextsDoc({
    overrides: nextOverrides,
    updatedAt: explicitUpdatedAt || new Date().toISOString(),
    updatedBy: userUpn || 'sistema'
  });

  if (await isSqlFeatureActive(['pia_site_texts'], 'portal')) {
    const current = await readPortalTextsStateAsync();
    assertEtagMatchValue(current.etag, expectedHash);
    await writeSiteTextsToSql('portal', normalized.overrides, normalized.updatedBy, normalized.updatedAt);
    const backupRes = safeWriteJsonBackup(PORTAL_TEXTS_FILE, {
      overrides: normalized.overrides,
      updatedAt: normalized.updatedAt,
      updatedBy: normalized.updatedBy
    }, userUpn);
    persistPreservedTextsSnapshot(userUpn || 'sistema');
    if (shouldAutoMaterializeCode()) await materializeAllTextsToCodeAsync();
    invalidateCloudTextCache('portal');
    return {
      doc: normalized,
      newHash: computeDatasetHash({ overrides: normalized.overrides, updatedAt: normalized.updatedAt, updatedBy: normalized.updatedBy }),
      backupCreated: backupRes.backupCreated || 'SQL + Respaldo JSON',
      source: 'sql'
    };
  }

  const writeRes = atomicWriteJson(PORTAL_TEXTS_FILE, {
    overrides: normalized.overrides,
    updatedAt: normalized.updatedAt,
    updatedBy: normalized.updatedBy
  }, expectedHash, userUpn);
  persistPreservedTextsSnapshot(userUpn || 'sistema');
  if (shouldAutoMaterializeCode()) materializeAllTextsToCode();
  invalidateCloudTextCache('portal');
  return {
    doc: normalized,
    newHash: writeRes.newHash,
    backupCreated: writeRes.backupCreated,
    source: 'json'
  };
}

// Consulta pública de textos estáticos vigentes del Portal Principal
app.get('/api/portal/texts', async (req, res) => {
  try {
    const localState = await readPortalTextsStateAsync();
    const { doc, etag } = await reconcileTextDocWithCloud('portal', localState);
    if (etag) res.setHeader('ETag', `"${etag}"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.json({
      success: true,
      texts: doc.texts,
      modifiedKeys: Object.keys(doc.overrides),
      updatedAt: doc.updatedAt
    });
  } catch (err) {
    res.status(500).json({ error: 'No fue posible obtener los textos del portal.' });
  }
});

// Lectura administrativa completa de textos estáticos editables del Portal Principal
app.get('/api/admin/portal/texts', requireAuth, requireOperator, requireModuleAccess('portal'), async (req, res) => {
  try {
    const localState = await readPortalTextsStateAsync();
    const forceCloud = req.query?.sync === '1';
    const { doc, etag, cloudSync } = await reconcileTextDocWithCloud('portal', localState, { force: forceCloud });
    const etagHeader = etag ? `"${etag}"` : null;
    if (etagHeader) res.setHeader('ETag', etagHeader);
    res.json({
      success: true,
      etag: etagHeader,
      ...buildAdminPortalTextsPayload(doc, cloudSync)
    });
  } catch (err) {
    res.status(500).json({ error: 'No fue posible obtener la configuración de textos del portal.' });
  }
});

// Actualización controlada (individual o por lote) de textos estáticos del Portal Principal
app.put('/api/admin/portal/texts', requireAuth, requireOperator, requireModuleAccess('portal'), async (req, res) => {
  const rawUpdates = req.body?.updates;
  if (!rawUpdates || typeof rawUpdates !== 'object' || Array.isArray(rawUpdates)) {
    return res.status(400).json({ error: 'Debe enviar un objeto "updates" con los textos a actualizar.' });
  }

  const updateEntries = Object.entries(rawUpdates);
  if (updateEntries.length === 0) {
    return res.status(400).json({ error: 'No se incluyeron textos para actualizar.' });
  }
  if (updateEntries.length > PORTAL_TEXT_CATALOG.length) {
    return res.status(400).json({ error: 'La cantidad de claves enviadas excede el catálogo permitido.' });
  }

  const validatedUpdates = {};
  const errors = [];
  for (const [key, val] of updateEntries) {
    const check = sanitizeAndValidatePortalText(key, val);
    if (!check.valid) {
      errors.push(check.error);
    } else {
      validatedUpdates[check.entry.key] = {
        value: check.value,
        entry: check.entry
      };
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join(' ') });
  }

  try {
    const { doc } = await readPortalTextsStateAsync();
    const nextOverrides = { ...doc.overrides };
    const changedKeys = [];

    for (const [key, info] of Object.entries(validatedUpdates)) {
      const prevVal = doc.texts[key] ?? info.entry.defaultText;
      if (info.value === info.entry.defaultText) {
        delete nextOverrides[key];
      } else {
        nextOverrides[key] = info.value;
      }
      if (prevVal !== info.value) {
        changedKeys.push(key);
      }
    }

    const ifMatch = cleanEtag(req.headers['if-match']);
    const userUpn = req.user.upn || req.user.email || 'sistema';
    const writeRes = await writePortalTextsStateAsync(nextOverrides, userUpn, ifMatch || null);

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ACTUALIZACIÓN',
      module: 'portal',
      target: 'portal_texts.json',
      recordId: changedKeys.length === 1 ? changedKeys[0] : 'batch_texts',
      details: changedKeys.length > 0
        ? `Textos estáticos del portal actualizados (${changedKeys.length}): ${changedKeys.slice(0, 6).join(', ')}${changedKeys.length > 6 ? '...' : ''}`
        : `Guardado de textos estáticos del portal (${updateEntries.length} elementos revisados)`,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    const etagHeader = writeRes.newHash ? `"${writeRes.newHash}"` : null;
    if (etagHeader) res.setHeader('ETag', etagHeader);
    res.json({
      success: true,
      etag: etagHeader,
      changedCount: changedKeys.length,
      ...buildAdminPortalTextsPayload(writeRes.doc)
    });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      const latest = await readPortalTextsStateAsync();
      return res.status(409).json({
        error: err.message,
        code: 'CONCURRENCY_CONFLICT',
        currentEtag: latest.etag ? `"${latest.etag}"` : null,
        updatedAt: latest.doc?.updatedAt || null,
        updatedBy: latest.doc?.updatedBy || null,
        overrides: latest.doc?.overrides || {}
      });
    }
    res.status(400).json({ error: err.message || 'No se pudieron guardar los textos del portal.' });
  }
});

// Restaurar texto individual, por sección o todo el catálogo a los valores originales
app.post('/api/admin/portal/texts/reset', requireAuth, requireOperator, requireModuleAccess('portal'), async (req, res) => {
  const scope = req.body?.scope;
  const key = typeof req.body?.key === 'string' ? req.body.key.trim() : '';
  const section = typeof req.body?.section === 'string' ? req.body.section.trim() : '';

  if (!['key', 'section', 'all'].includes(scope)) {
    return res.status(400).json({ error: 'El parámetro "scope" debe ser "key", "section" o "all".' });
  }
  if (scope === 'key' && !PORTAL_TEXT_CATALOG_MAP.has(key)) {
    return res.status(400).json({ error: 'La clave indicada no existe en el catálogo de textos del portal.' });
  }
  if (scope === 'section' && !PORTAL_TEXT_SECTIONS.some(s => s.id === section)) {
    return res.status(400).json({ error: 'La sección indicada no existe en el catálogo.' });
  }

  try {
    const { doc } = await readPortalTextsStateAsync();
    let nextOverrides = { ...doc.overrides };

    if (scope === 'all') {
      nextOverrides = {};
    } else if (scope === 'key') {
      delete nextOverrides[key];
    } else if (scope === 'section') {
      for (const entry of PORTAL_TEXT_CATALOG) {
        if (entry.section === section) {
          delete nextOverrides[entry.key];
        }
      }
    }

    const ifMatch = cleanEtag(req.headers['if-match']);
    const userUpn = req.user.upn || req.user.email || 'sistema';
    const writeRes = await writePortalTextsStateAsync(nextOverrides, userUpn, ifMatch || null);

    const detailTarget = scope === 'all'
      ? 'todos los textos del portal'
      : scope === 'section'
        ? `sección '${section}'`
        : `clave '${key}'`;

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'RESTAURACIÓN',
      module: 'portal',
      target: 'portal_texts.json',
      recordId: scope === 'key' ? key : (scope === 'section' ? section : 'all'),
      details: `Textos estáticos del portal restaurados a valores originales (${detailTarget})`,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    const etagHeader = writeRes.newHash ? `"${writeRes.newHash}"` : null;
    if (etagHeader) res.setHeader('ETag', etagHeader);
    res.json({
      success: true,
      etag: etagHeader,
      ...buildAdminPortalTextsPayload(writeRes.doc)
    });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      const latest = await readPortalTextsStateAsync();
      return res.status(409).json({
        error: err.message,
        code: 'CONCURRENCY_CONFLICT',
        currentEtag: latest.etag ? `"${latest.etag}"` : null,
        updatedAt: latest.doc?.updatedAt || null,
        updatedBy: latest.doc?.updatedBy || null,
        overrides: latest.doc?.overrides || {}
      });
    }
    res.status(400).json({ error: err.message || 'No se pudieron restaurar los textos del portal.' });
  }
});

// ========================================================
// 5.G ADMINISTRACIÓN DE TEXTOS ESTÁTICOS POR MÓDULO
// (Directorio, Tu Gobierno en Números, Canales, Riesgo)
// ========================================================

function getModuleTextsFilePath(moduleKey) {
  const def = getModuleTextsDefinition(moduleKey);
  if (!def) throw new Error(`Módulo de textos no soportado: ${moduleKey}`);
  return path.join(DATA_DIR, def.fileName);
}

function readModuleTextsState(moduleKey) {
  const def = getModuleTextsDefinition(moduleKey);
  if (!def) throw new Error(`Módulo de textos no soportado: ${moduleKey}`);
  const filePath = getModuleTextsFilePath(def.key);
  if (!fs.existsSync(filePath)) {
    const snap = readPreservedTextsSnapshot();
    const baked = readBakedTextOverridesFile(__dirname);
    const savedMod = (snap.modules?.[def.key] && Object.keys(snap.modules[def.key].overrides || {}).length > 0)
      ? snap.modules[def.key]
      : baked?.modules?.[def.key];
    const initNorm = normalizeModuleTextsDoc(
      def.key,
      savedMod && Object.keys(savedMod.overrides || {}).length > 0
        ? savedMod
        : { overrides: {}, updatedAt: null, updatedBy: null }
    );
    safeWriteJsonBackup(filePath, {
      overrides: initNorm.overrides,
      updatedAt: initNorm.updatedAt,
      updatedBy: initNorm.updatedBy
    }, 'sistema');
  }
  const raw = readJsonFile(filePath);
  let doc = normalizeModuleTextsDoc(def.key, raw);

  if (Object.keys(doc.overrides).length === 0 && !doc.updatedAt) {
    const snap = readPreservedTextsSnapshot();
    const baked = readBakedTextOverridesFile(__dirname);
    const savedMod = (snap.modules?.[def.key] && Object.keys(snap.modules[def.key].overrides || {}).length > 0)
      ? snap.modules[def.key]
      : baked?.modules?.[def.key];
    if (savedMod && Object.keys(savedMod.overrides || {}).length > 0) {
      const hydrated = normalizeModuleTextsDoc(def.key, savedMod);
      if (Object.keys(hydrated.overrides).length > 0) {
        safeWriteJsonBackup(filePath, {
          overrides: hydrated.overrides,
          updatedAt: hydrated.updatedAt || null,
          updatedBy: hydrated.updatedBy || 'snapshot-recovery'
        }, 'sistema');
        doc = hydrated;
      }
    }
  }

  const etag = computeFileHash(filePath);
  return { def, doc, etag, filePath };
}

async function readModuleTextsStateAsync(moduleKey) {
  const jsonState = readModuleTextsState(moduleKey);
  const modKey = jsonState.def.key;
  if (await isSqlFeatureActive(['pia_site_texts'], modKey)) {
    try {
      const sqlRes = await readSiteTextsFromSql(modKey);
      if (sqlRes) {
        const doc = normalizeModuleTextsDoc(modKey, {
          overrides: sqlRes.overrides,
          updatedAt: sqlRes.updatedAt,
          updatedBy: sqlRes.updatedBy
        });
        return {
          ...jsonState,
          doc,
          etag: computeDatasetHash({ overrides: doc.overrides, updatedAt: doc.updatedAt, updatedBy: doc.updatedBy }),
          source: 'sql'
        };
      }
      if (jsonState.doc.updatedAt || Object.keys(jsonState.doc.overrides).length > 0) {
        await writeSiteTextsToSql(modKey, jsonState.doc.overrides, jsonState.doc.updatedBy || 'sistema', jsonState.doc.updatedAt).catch(() => {});
      }
      return {
        ...jsonState,
        etag: computeDatasetHash({ overrides: jsonState.doc.overrides, updatedAt: jsonState.doc.updatedAt, updatedBy: jsonState.doc.updatedBy }),
        source: 'sql'
      };
    } catch (err) {
      console.error(`[ModuleTexts SQL:${modKey}] Fallback a respaldo JSON:`, err.message);
    }
  }
  return { ...jsonState, source: 'json' };
}

function buildAdminModuleTextsPayload(def, doc, cloudSync = null) {
  const sectionLabelMap = new Map(def.sections.map(s => [s.id, s.label]));
  const items = def.catalog.map(entry => {
    const currentValue = doc.texts[entry.key] ?? entry.defaultText;
    const isModified = Object.prototype.hasOwnProperty.call(doc.overrides, entry.key) && currentValue !== entry.defaultText;
    return {
      key: entry.key,
      section: entry.section,
      sectionLabel: sectionLabelMap.get(entry.section) || entry.section,
      label: entry.label,
      description: entry.description,
      defaultText: entry.defaultText,
      currentValue,
      isModified,
      maxLength: entry.maxLength,
      multiline: Boolean(entry.multiline)
    };
  });
  const modifiedCount = items.filter(i => i.isModified).length;
  return {
    module: def.key,
    moduleMeta: {
      key: def.key,
      title: def.title,
      shortLabel: def.shortLabel,
      description: def.description,
      publicUrl: def.publicUrl,
      icon: def.icon
    },
    sections: def.sections,
    items,
    texts: doc.texts,
    overrides: doc.overrides,
    stats: {
      total: items.length,
      modified: modifiedCount
    },
    updatedAt: doc.updatedAt,
    updatedBy: doc.updatedBy,
    ...(cloudSync ? { cloudSync } : {})
  };
}

async function writeModuleTextsStateAsync(moduleKey, nextOverrides, userUpn, expectedHash = null, explicitUpdatedAt = null) {
  const def = getModuleTextsDefinition(moduleKey);
  const filePath = getModuleTextsFilePath(def.key);
  const normalized = normalizeModuleTextsDoc(def.key, {
    overrides: nextOverrides,
    updatedAt: explicitUpdatedAt || new Date().toISOString(),
    updatedBy: userUpn || 'sistema'
  });

  if (await isSqlFeatureActive(['pia_site_texts'], def.key)) {
    const current = await readModuleTextsStateAsync(def.key);
    assertEtagMatchValue(current.etag, expectedHash);
    await writeSiteTextsToSql(def.key, normalized.overrides, normalized.updatedBy, normalized.updatedAt);
    const backupRes = safeWriteJsonBackup(filePath, {
      overrides: normalized.overrides,
      updatedAt: normalized.updatedAt,
      updatedBy: normalized.updatedBy
    }, userUpn);
    persistPreservedTextsSnapshot(userUpn || 'sistema');
    if (shouldAutoMaterializeCode()) await materializeAllTextsToCodeAsync();
    invalidateCloudTextCache(def.key);
    return {
      def,
      doc: normalized,
      newHash: computeDatasetHash({ overrides: normalized.overrides, updatedAt: normalized.updatedAt, updatedBy: normalized.updatedBy }),
      backupCreated: backupRes.backupCreated || 'SQL + Respaldo JSON',
      source: 'sql'
    };
  }

  const writeRes = atomicWriteJson(filePath, {
    overrides: normalized.overrides,
    updatedAt: normalized.updatedAt,
    updatedBy: normalized.updatedBy
  }, expectedHash, userUpn);
  persistPreservedTextsSnapshot(userUpn || 'sistema');
  if (shouldAutoMaterializeCode()) materializeAllTextsToCode();
  invalidateCloudTextCache(def.key);
  return {
    def,
    doc: normalized,
    newHash: writeRes.newHash,
    backupCreated: writeRes.backupCreated,
    source: 'json'
  };
}

function checkTextModuleAccess(req, res, next) {
  const modKey = normalizeTextModuleKey(req.params.module);
  if (!modKey) {
    return res.status(400).json({ error: 'Módulo de textos no reconocido.' });
  }
  req.textModuleKey = modKey;
  const modules = Array.isArray(req.user?.modules) ? req.user.modules : [];
  if (req.user?.role !== 'admin' && !modules.includes(modKey)) {
    return res.status(403).json({ error: `No posee permisos asignados para gestionar los textos del módulo "${modKey}".` });
  }
  next();
}

// Consulta pública de textos estáticos vigentes para cada módulo
app.get('/api/module-texts/:module', async (req, res) => {
  const modKey = normalizeTextModuleKey(req.params.module);
  if (!modKey) {
    return res.status(404).json({ error: 'Módulo de textos no encontrado.' });
  }
  try {
    const localState = await readModuleTextsStateAsync(modKey);
    const { doc, etag } = await reconcileTextDocWithCloud(localState.def.key, localState);
    if (etag) res.setHeader('ETag', `"${etag}"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.json({
      success: true,
      module: localState.def.key,
      texts: doc.texts,
      modifiedKeys: Object.keys(doc.overrides),
      updatedAt: doc.updatedAt
    });
  } catch (err) {
    res.status(500).json({ error: 'No fue posible obtener los textos del módulo.' });
  }
});

// Catálogo resumen de módulos con textos administrables accesibles al operador autenticado
app.get('/api/admin/module-texts/catalog', requireAuth, requireOperator, async (req, res) => {
  try {
    const userModules = Array.isArray(req.user?.modules) ? req.user.modules : [];
    const isAdmin = req.user?.role === 'admin';
    const forceCloud = req.query?.sync === '1';
    const summaries = [];
    for (const key of TEXT_MODULES_ORDER) {
      if (!isAdmin && !userModules.includes(key)) continue;
      const localState = await readModuleTextsStateAsync(key);
      const { doc } = await reconcileTextDocWithCloud(localState.def.key, localState, { force: forceCloud });
      const def = localState.def;
      summaries.push({
        key: def.key,
        title: def.title,
        shortLabel: def.shortLabel,
        description: def.description,
        publicUrl: def.publicUrl,
        icon: def.icon,
        stats: {
          total: def.catalog.length,
          modified: Object.keys(doc.overrides).length
        },
        updatedAt: doc.updatedAt,
        updatedBy: doc.updatedBy
      });
    }
    res.json({ success: true, modules: summaries });
  } catch (err) {
    res.status(500).json({ error: 'No fue posible listar los módulos de textos disponibles.' });
  }
});

// Lectura administrativa completa de textos estáticos editables de un módulo
app.get('/api/admin/module-texts/:module', requireAuth, requireOperator, checkTextModuleAccess, async (req, res) => {
  try {
    const localState = await readModuleTextsStateAsync(req.textModuleKey);
    const forceCloud = req.query?.sync === '1';
    const { doc, etag, cloudSync } = await reconcileTextDocWithCloud(localState.def.key, localState, { force: forceCloud });
    const etagHeader = etag ? `"${etag}"` : null;
    if (etagHeader) res.setHeader('ETag', etagHeader);
    res.json({
      success: true,
      etag: etagHeader,
      ...buildAdminModuleTextsPayload(localState.def, doc, cloudSync)
    });
  } catch (err) {
    res.status(500).json({ error: 'No fue posible obtener la configuración de textos del módulo.' });
  }
});

// Actualización controlada (individual o por lote) de textos estáticos de un módulo
app.put('/api/admin/module-texts/:module', requireAuth, requireOperator, checkTextModuleAccess, async (req, res) => {
  const modKey = req.textModuleKey;
  const def = getModuleTextsDefinition(modKey);
  const rawUpdates = req.body?.updates;

  if (!rawUpdates || typeof rawUpdates !== 'object' || Array.isArray(rawUpdates)) {
    return res.status(400).json({ error: 'Debe enviar un objeto "updates" con los textos a actualizar.' });
  }

  const updateEntries = Object.entries(rawUpdates);
  if (updateEntries.length === 0) {
    return res.status(400).json({ error: 'No se incluyeron textos para actualizar.' });
  }
  if (updateEntries.length > def.catalog.length) {
    return res.status(400).json({ error: 'La cantidad de claves enviadas excede el catálogo permitido.' });
  }

  const validatedUpdates = {};
  const errors = [];
  for (const [key, val] of updateEntries) {
    const check = sanitizeAndValidateModuleText(modKey, key, val);
    if (!check.valid) {
      errors.push(check.error);
    } else {
      validatedUpdates[check.entry.key] = {
        value: check.value,
        entry: check.entry
      };
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join(' ') });
  }

  try {
    const { doc } = await readModuleTextsStateAsync(modKey);
    const nextOverrides = { ...doc.overrides };
    const changedKeys = [];

    for (const [key, info] of Object.entries(validatedUpdates)) {
      const prevVal = doc.texts[key] ?? info.entry.defaultText;
      if (info.value === info.entry.defaultText) {
        delete nextOverrides[key];
      } else {
        nextOverrides[key] = info.value;
      }
      if (prevVal !== info.value) {
        changedKeys.push(key);
      }
    }

    const ifMatch = cleanEtag(req.headers['if-match']);
    const userUpn = req.user.upn || req.user.email || 'sistema';
    const writeRes = await writeModuleTextsStateAsync(modKey, nextOverrides, userUpn, ifMatch || null);

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ACTUALIZACIÓN',
      module: modKey,
      target: def.fileName,
      recordId: changedKeys.length === 1 ? changedKeys[0] : 'batch_texts',
      details: changedKeys.length > 0
        ? `Textos estáticos de '${def.shortLabel}' actualizados (${changedKeys.length}): ${changedKeys.slice(0, 6).join(', ')}${changedKeys.length > 6 ? '...' : ''}`
        : `Guardado de textos estáticos de '${def.shortLabel}' (${updateEntries.length} elementos revisados)`,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    const etagHeader = writeRes.newHash ? `"${writeRes.newHash}"` : null;
    if (etagHeader) res.setHeader('ETag', etagHeader);
    res.json({
      success: true,
      etag: etagHeader,
      changedCount: changedKeys.length,
      ...buildAdminModuleTextsPayload(writeRes.def, writeRes.doc)
    });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      const latest = await readModuleTextsStateAsync(modKey);
      return res.status(409).json({
        error: err.message,
        code: 'CONCURRENCY_CONFLICT',
        currentEtag: latest.etag ? `"${latest.etag}"` : null,
        updatedAt: latest.doc?.updatedAt || null,
        updatedBy: latest.doc?.updatedBy || null,
        overrides: latest.doc?.overrides || {}
      });
    }
    res.status(400).json({ error: err.message || 'No se pudieron guardar los textos del módulo.' });
  }
});

// Restaurar texto individual, por sección o todo el catálogo de un módulo a valores originales
app.post('/api/admin/module-texts/:module/reset', requireAuth, requireOperator, checkTextModuleAccess, async (req, res) => {
  const modKey = req.textModuleKey;
  const def = getModuleTextsDefinition(modKey);
  const scope = req.body?.scope;
  const key = typeof req.body?.key === 'string' ? req.body.key.trim() : '';
  const section = typeof req.body?.section === 'string' ? req.body.section.trim() : '';

  if (!['key', 'section', 'all'].includes(scope)) {
    return res.status(400).json({ error: 'El parámetro "scope" debe ser "key", "section" o "all".' });
  }
  if (scope === 'key' && !def.catalogMap.has(key)) {
    return res.status(400).json({ error: `La clave indicada no existe en el catálogo de "${def.shortLabel}".` });
  }
  if (scope === 'section' && !def.sections.some(s => s.id === section)) {
    return res.status(400).json({ error: 'La sección indicada no existe en el catálogo del módulo.' });
  }

  try {
    const { doc } = await readModuleTextsStateAsync(modKey);
    let nextOverrides = { ...doc.overrides };

    if (scope === 'all') {
      nextOverrides = {};
    } else if (scope === 'key') {
      delete nextOverrides[key];
    } else if (scope === 'section') {
      for (const entry of def.catalog) {
        if (entry.section === section) {
          delete nextOverrides[entry.key];
        }
      }
    }

    const ifMatch = cleanEtag(req.headers['if-match']);
    const userUpn = req.user.upn || req.user.email || 'sistema';
    const writeRes = await writeModuleTextsStateAsync(modKey, nextOverrides, userUpn, ifMatch || null);

    const detailTarget = scope === 'all'
      ? `todos los textos de '${def.shortLabel}'`
      : scope === 'section'
        ? `sección '${section}' de '${def.shortLabel}'`
        : `clave '${key}' de '${def.shortLabel}'`;

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'RESTAURACIÓN',
      module: modKey,
      target: def.fileName,
      recordId: scope === 'key' ? key : (scope === 'section' ? section : 'all'),
      details: `Textos estáticos restaurados a valores originales (${detailTarget})`,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    const etagHeader = writeRes.newHash ? `"${writeRes.newHash}"` : null;
    if (etagHeader) res.setHeader('ETag', etagHeader);
    res.json({
      success: true,
      etag: etagHeader,
      ...buildAdminModuleTextsPayload(writeRes.def, writeRes.doc)
    });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      const latest = await readModuleTextsStateAsync(modKey);
      return res.status(409).json({
        error: err.message,
        code: 'CONCURRENCY_CONFLICT',
        currentEtag: latest.etag ? `"${latest.etag}"` : null,
        updatedAt: latest.doc?.updatedAt || null,
        updatedBy: latest.doc?.updatedBy || null,
        overrides: latest.doc?.overrides || {}
      });
    }
    res.status(400).json({ error: err.message || 'No se pudieron restaurar los textos del módulo.' });
  }
});

// ========================================================
// 5.H RESPALDO CONSOLIDADO Y SINCRONIZACIÓN DE TEXTOS (PRODUCCIÓN <-> PREVIEW)
// ========================================================

function userHasTextModulePermission(user, modId) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const userModules = Array.isArray(user.modules) ? user.modules : [];
  return userModules.includes(modId);
}

// Exportación segura de instantánea completa de textos personalizados (portal + 4 módulos)
app.get('/api/admin/texts/export-bundle', requireAuth, requireOperator, async (req, res) => {
  try {
    const modules = {};
    let totalModified = 0;

    for (const id of ALL_TEXT_DOC_IDS) {
      if (!userHasTextModulePermission(req.user, id)) continue;
      if (id === 'portal') {
        const localState = await readPortalTextsStateAsync();
        const { doc } = await reconcileTextDocWithCloud('portal', localState);
        modules.portal = {
          overrides: doc.overrides,
          modifiedCount: Object.keys(doc.overrides).length,
          updatedAt: doc.updatedAt,
          updatedBy: doc.updatedBy
        };
        totalModified += Object.keys(doc.overrides).length;
      } else {
        const localState = await readModuleTextsStateAsync(id);
        const { doc } = await reconcileTextDocWithCloud(localState.def.key, localState);
        modules[localState.def.key] = {
          overrides: doc.overrides,
          modifiedCount: Object.keys(doc.overrides).length,
          updatedAt: doc.updatedAt,
          updatedBy: doc.updatedBy
        };
        totalModified += Object.keys(doc.overrides).length;
      }
    }

    res.json({
      success: true,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      exportedBy: req.user.upn || req.user.email,
      totalModified,
      modules
    });
  } catch (err) {
    res.status(500).json({ error: 'No fue posible exportar el respaldo de textos.' });
  }
});

// Importación validada de respaldo JSON de textos (merge o replace)
app.post('/api/admin/texts/import-bundle', requireAuth, requireOperator, async (req, res) => {
  const rawModules = req.body?.modules;
  const mode = req.body?.mode === 'replace' ? 'replace' : 'merge';

  if (!rawModules || typeof rawModules !== 'object' || Array.isArray(rawModules)) {
    return res.status(400).json({ error: 'Debe enviar un objeto "modules" con los textos a importar.' });
  }

  const incomingEntries = Object.entries(rawModules);
  if (incomingEntries.length === 0) {
    return res.status(400).json({ error: 'El respaldo no contiene módulos de textos para importar.' });
  }

  const validatedModules = {};
  const errors = [];

  for (const [rawKey, modPayload] of incomingEntries) {
    const canonical = rawKey === 'portal' ? 'portal' : normalizeTextModuleKey(rawKey);
    if (!canonical || !ALL_TEXT_DOC_IDS.includes(canonical)) {
      errors.push(`Módulo de textos no reconocido en respaldo: "${rawKey}".`);
      continue;
    }
    if (!userHasTextModulePermission(req.user, canonical)) {
      return res.status(403).json({ error: `No posee permisos asignados para importar textos en el módulo "${canonical}".` });
    }
    if (!modPayload || typeof modPayload !== 'object' || Array.isArray(modPayload)) {
      errors.push(`Estructura inválida para el módulo "${canonical}".`);
      continue;
    }

    const rawOverrides = (modPayload.overrides && typeof modPayload.overrides === 'object' && !Array.isArray(modPayload.overrides))
      ? modPayload.overrides
      : modPayload;

    if (!rawOverrides || typeof rawOverrides !== 'object' || Array.isArray(rawOverrides)) {
      errors.push(`Se esperaba un mapa "overrides" válido para "${canonical}".`);
      continue;
    }

    const cleanModOverrides = {};
    for (const [textKey, textVal] of Object.entries(rawOverrides)) {
      if (textKey === 'updatedAt' || textKey === 'updatedBy' || textKey === 'modifiedCount') continue;
      const check = canonical === 'portal'
        ? sanitizeAndValidatePortalText(textKey, textVal)
        : sanitizeAndValidateModuleText(canonical, textKey, textVal);

      if (!check.valid) {
        errors.push(check.error);
      } else if (check.value !== check.entry.defaultText) {
        cleanModOverrides[check.entry.key] = check.value;
      }
    }

    validatedModules[canonical] = cleanModOverrides;
  }

  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join(' ') });
  }

  try {
    const userUpn = req.user.upn || req.user.email || 'sistema';
    const appliedModules = [];
    let totalKeysApplied = 0;

    for (const [modId, incomingMap] of Object.entries(validatedModules)) {
      if (modId === 'portal') {
        const { doc } = await readPortalTextsStateAsync();
        const nextOverrides = mode === 'replace'
          ? { ...incomingMap }
          : { ...doc.overrides, ...incomingMap };
        const unchanged = areOverrideMapsEqual(doc.overrides, nextOverrides);
        if (!unchanged) {
          await writePortalTextsStateAsync(nextOverrides, userUpn, null);
        }
        appliedModules.push({ module: 'portal', modifiedCount: Object.keys(nextOverrides).length });
        totalKeysApplied += Object.keys(nextOverrides).length;
      } else {
        const { doc } = await readModuleTextsStateAsync(modId);
        const nextOverrides = mode === 'replace'
          ? { ...incomingMap }
          : { ...doc.overrides, ...incomingMap };
        const unchanged = areOverrideMapsEqual(doc.overrides, nextOverrides);
        if (!unchanged) {
          await writeModuleTextsStateAsync(modId, nextOverrides, userUpn, null);
        }
        appliedModules.push({ module: modId, modifiedCount: Object.keys(nextOverrides).length });
        totalKeysApplied += Object.keys(nextOverrides).length;
      }
    }

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'IMPORTACIÓN RESPALDO TEXTOS',
      module: 'portal',
      target: 'preserved_texts_snapshot.json',
      recordId: mode,
      details: `Respaldo de textos aplicado (${mode}) en ${appliedModules.map(a => `${a.module}:${a.modifiedCount}`).join(', ')}`,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    res.json({
      success: true,
      mode,
      appliedModules,
      totalKeysApplied
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'No fue posible aplicar el respaldo de textos.' });
  }
});

// Sincronización forzada desde Firestore (/published_texts/{docId}) hacia almacenamiento local
app.post('/api/admin/texts/sync-from-cloud', requireAuth, requireOperator, async (req, res) => {
  const requestedMod = typeof req.body?.module === 'string' ? req.body.module.trim() : 'all';
  const mode = req.body?.mode === 'merge' ? 'merge' : 'replace';

  let targetIds = ALL_TEXT_DOC_IDS;
  if (requestedMod && requestedMod !== 'all') {
    const canonical = requestedMod === 'portal' ? 'portal' : normalizeTextModuleKey(requestedMod);
    if (!canonical || !ALL_TEXT_DOC_IDS.includes(canonical)) {
      return res.status(400).json({ error: 'Módulo de sincronización no reconocido.' });
    }
    if (!userHasTextModulePermission(req.user, canonical)) {
      return res.status(403).json({ error: `No posee permisos asignados para sincronizar "${canonical}".` });
    }
    targetIds = [canonical];
  } else {
    targetIds = ALL_TEXT_DOC_IDS.filter(id => userHasTextModulePermission(req.user, id));
  }

  try {
    const userUpn = req.user.upn || req.user.email || 'cloud-sync';
    const results = [];
    let syncedCount = 0;

    for (const id of targetIds) {
      const cloudDoc = await fetchFirestorePublishedTextsDoc(id, { force: true });
      if (!cloudDoc || !cloudDoc.exists) {
        results.push({ module: id, status: 'empty_in_cloud', modifiedCount: 0 });
        continue;
      }

      if (id === 'portal') {
        const { doc } = await readPortalTextsStateAsync();
        const nextOverrides = mode === 'merge'
          ? { ...doc.overrides, ...cloudDoc.overrides }
          : { ...cloudDoc.overrides };
        await writePortalTextsStateAsync(nextOverrides, userUpn, null, cloudDoc.updatedAt || new Date().toISOString());
        results.push({ module: 'portal', status: 'synced', modifiedCount: Object.keys(nextOverrides).length });
        syncedCount++;
      } else {
        const { doc } = await readModuleTextsStateAsync(id);
        const nextOverrides = mode === 'merge'
          ? { ...doc.overrides, ...cloudDoc.overrides }
          : { ...cloudDoc.overrides };
        await writeModuleTextsStateAsync(id, nextOverrides, userUpn, null, cloudDoc.updatedAt || new Date().toISOString());
        results.push({ module: id, status: 'synced', modifiedCount: Object.keys(nextOverrides).length });
        syncedCount++;
      }
    }

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'SINCRONIZACIÓN NUBE TEXTOS',
      module: 'portal',
      target: 'firestore:published_texts',
      recordId: requestedMod,
      details: `Sincronización desde la nube ejecutada (${mode}) para ${targetIds.join(', ')} (${syncedCount} módulos encontrados en nube)`,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    res.json({
      success: true,
      syncedCount,
      results
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'No fue posible sincronizar desde la nube.' });
  }
});

// ========================================================
// 5.I GUÍA MULTILINGÜE, PERSISTENCIA EN CÓDIGO Y SINCRONIZACIÓN DE DATOS (PRODUCCIÓN <-> PREVIEW)
// ========================================================

const DATA_DOC_IDS = [
  'canales',
  'directorio',
  'tableros',
  'riesgo',
  'portal',
  'vehiculos',
  'ui_config',
  'canales_settings',
  'pages_visibility',
  'chatbot_knowledge',
  'chatbot_settings'
];

const CLOUD_GENERIC_CACHE_TTL_MS = 15000;
const cloudMultilingualCache = new Map();
const cloudDataCache = new Map();

function invalidateCloudMultilingualCache(docId = null) {
  if (docId) cloudMultilingualCache.delete(docId);
  else cloudMultilingualCache.clear();
}

function invalidateCloudDataCache(docId = null) {
  if (docId) cloudDataCache.delete(docId);
  else cloudDataCache.clear();
}

function readSyncState() {
  const raw = readJsonFile(SYNC_STATE_FILE);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { schemaVersion: 1, texts: {}, multilingual: {}, datasets: {} };
  }
  return {
    schemaVersion: 1,
    texts: (raw.texts && typeof raw.texts === 'object') ? raw.texts : {},
    multilingual: (raw.multilingual && typeof raw.multilingual === 'object') ? raw.multilingual : {},
    datasets: (raw.datasets && typeof raw.datasets === 'object') ? raw.datasets : {}
  };
}

function writeSyncState(nextState) {
  try {
    const tmp = path.join(DATA_DIR, `.tmp_sync_state_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`);
    fs.writeFileSync(tmp, JSON.stringify(nextState, null, 2), 'utf8');
    fs.renameSync(tmp, SYNC_STATE_FILE);
  } catch (err) {
    console.error('Advertencia escribiendo sync_state.json:', err.message);
  }
}

function markLocalSyncWrite(category, docId, iso = null) {
  const st = readSyncState();
  if (!st[category] || typeof st[category] !== 'object') st[category] = {};
  const prev = st[category][docId] || {};
  st[category][docId] = {
    ...prev,
    lastLocalWriteAt: iso || new Date().toISOString()
  };
  writeSyncState(st);
}

function markCloudSyncApplied(category, docId, cloudIso = null) {
  const st = readSyncState();
  if (!st[category] || typeof st[category] !== 'object') st[category] = {};
  const prev = st[category][docId] || {};
  st[category][docId] = {
    ...prev,
    lastCloudSyncAt: cloudIso || new Date().toISOString()
  };
  writeSyncState(st);
}

function decodeFirestoreValue(val) {
  if (!val || typeof val !== 'object') return null;
  if (Object.prototype.hasOwnProperty.call(val, 'nullValue')) return null;
  if (Object.prototype.hasOwnProperty.call(val, 'booleanValue')) return Boolean(val.booleanValue);
  if (Object.prototype.hasOwnProperty.call(val, 'integerValue')) return Number(val.integerValue);
  if (Object.prototype.hasOwnProperty.call(val, 'doubleValue')) return Number(val.doubleValue);
  if (Object.prototype.hasOwnProperty.call(val, 'stringValue')) return String(val.stringValue);
  if (Object.prototype.hasOwnProperty.call(val, 'timestampValue')) return String(val.timestampValue);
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

async function fetchFirestoreDocument(collectionName, docId, cacheMap, { force = false } = {}) {
  if (!FIREBASE_PROJECT_ID || !FIRESTORE_DATABASE_ID) return null;
  const now = Date.now();
  const cached = cacheMap.get(docId);
  if (!force && cached && (now - cached.fetchedAt) < CLOUD_GENERIC_CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal
    }).finally(() => clearTimeout(timer));

    if (res.status === 404) {
      const notFound = { exists: false, docId, fields: null, updatedAt: null };
      cacheMap.set(docId, { fetchedAt: now, data: notFound });
      return notFound;
    }
    if (!res.ok) return cached ? cached.data : null;

    const rawJson = await res.json();
    if (!rawJson || !rawJson.fields) return cached ? cached.data : null;

    const decodedFields = {};
    for (const [k, v] of Object.entries(rawJson.fields)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      decodedFields[k] = decodeFirestoreValue(v);
    }

    const updatedAt = decodedFields.clientUpdatedAtIso
      || decodedFields.updatedAt
      || rawJson.updateTime
      || null;

    const parsed = {
      exists: true,
      docId,
      fields: decodedFields,
      updatedAt
    };
    cacheMap.set(docId, { fetchedAt: now, data: parsed });
    return parsed;
  } catch (_) {
    return cached ? cached.data : null;
  }
}

function readMultilingualGuideState() {
  if (!fs.existsSync(MULTILINGUAL_GUIDE_FILE)) {
    const initDoc = normalizeMultilingualDoc({});
    safeWriteJsonBackup(MULTILINGUAL_GUIDE_FILE, initDoc, 'sistema');
  }
  const raw = readJsonFile(MULTILINGUAL_GUIDE_FILE);
  const doc = normalizeMultilingualDoc(raw);
  const etag = computeFileHash(MULTILINGUAL_GUIDE_FILE);
  return { doc, etag };
}

async function readMultilingualGuideStateAsync() {
  const jsonState = readMultilingualGuideState();
  if (await isSqlFeatureActive(['pia_multilingual_guide'])) {
    try {
      const sqlRes = await readMultilingualFromSql();
      if (sqlRes) {
        const doc = normalizeMultilingualDoc(sqlRes.rawDoc);
        return {
          doc,
          etag: computeDatasetHash({ portal: doc.portal, canales: doc.canales, i18n: doc.i18n, updatedAt: doc.updatedAt }),
          source: 'sql'
        };
      }
      if (jsonState.doc.updatedAt) {
        await writeFullMultilingualToSql(jsonState.doc, jsonState.doc.updatedBy || 'sistema').catch(() => {});
      }
      return {
        doc: jsonState.doc,
        etag: computeDatasetHash({ portal: jsonState.doc.portal, canales: jsonState.doc.canales, i18n: jsonState.doc.i18n, updatedAt: jsonState.doc.updatedAt }),
        source: 'sql'
      };
    } catch (err) {
      console.error('[Multilingual SQL] Fallback a respaldo JSON:', err.message);
    }
  }
  return { ...jsonState, source: 'json' };
}

async function writeMultilingualGuideStateAsync(nextDoc, userUpn = 'sistema', expectedHash = null, { updatedSection = null, explicitUpdatedAt = null, fromCloud = false } = {}) {
  const nowIso = explicitUpdatedAt || new Date().toISOString();
  const prevMeta = (nextDoc && nextDoc.sectionUpdatedAt && typeof nextDoc.sectionUpdatedAt === 'object')
    ? { ...nextDoc.sectionUpdatedAt }
    : {};
  if (updatedSection && MULTILINGUAL_SECTIONS.includes(updatedSection)) {
    prevMeta[updatedSection] = nowIso;
  }
  const normalized = normalizeMultilingualDoc({
    ...nextDoc,
    updatedAt: nowIso,
    updatedBy: userUpn || 'sistema',
    sectionUpdatedAt: prevMeta
  });

  let newHash = null;
  let backupCreated = null;
  let source = 'json';

  if (await isSqlFeatureActive(['pia_multilingual_guide'])) {
    const current = await readMultilingualGuideStateAsync();
    assertEtagMatchValue(current.etag, expectedHash);
    if (updatedSection && MULTILINGUAL_SECTIONS.includes(updatedSection)) {
      await writeMultilingualSectionToSql(updatedSection, normalized[updatedSection], normalized.updatedBy, nowIso);
    } else {
      await writeFullMultilingualToSql(normalized, normalized.updatedBy);
    }
    const backupRes = safeWriteJsonBackup(MULTILINGUAL_GUIDE_FILE, normalized, userUpn);
    newHash = computeDatasetHash({ portal: normalized.portal, canales: normalized.canales, i18n: normalized.i18n, updatedAt: normalized.updatedAt });
    backupCreated = backupRes.backupCreated || 'SQL + Respaldo JSON';
    source = 'sql';
  } else {
    const writeRes = atomicWriteJson(MULTILINGUAL_GUIDE_FILE, normalized, expectedHash, userUpn);
    newHash = writeRes.newHash;
    backupCreated = writeRes.backupCreated;
  }

  let matResult = null;
  if (shouldAutoMaterializeCode()) {
    try {
      matResult = materializeMultilingualCodeFile(__dirname, normalized);
    } catch (err) {
      console.error('Advertencia materializando pia-multilingual-data.js:', err.message);
    }
  }

  if (updatedSection) {
    if (!fromCloud) markLocalSyncWrite('multilingual', updatedSection, nowIso);
    invalidateCloudMultilingualCache(updatedSection);
  } else {
    for (const sec of MULTILINGUAL_SECTIONS) {
      if (!fromCloud) markLocalSyncWrite('multilingual', sec, nowIso);
    }
    invalidateCloudMultilingualCache();
  }
  return {
    doc: normalized,
    newHash,
    backupCreated,
    materializedFile: matResult?.file || null,
    source
  };
}

async function reconcileMultilingualWithCloud({ section = null, force = false } = {}) {
  const localState = await readMultilingualGuideStateAsync();
  if (!FIRESTORE_DATABASE_ID) {
    return {
      doc: localState.doc,
      etag: localState.etag,
      cloudSync: { available: false, syncedSections: [] }
    };
  }

  const targetSections = section && MULTILINGUAL_SECTIONS.includes(section)
    ? [section]
    : MULTILINGUAL_SECTIONS;

  let currentDoc = localState.doc;
  let currentEtag = localState.etag;
  const syncState = readSyncState();
  const syncedSections = [];
  const cloudSectionsMeta = {};

  for (const sec of targetSections) {
    const cloudDoc = await fetchFirestoreDocument('published_multilingual', sec, cloudMultilingualCache, { force });
    cloudSectionsMeta[sec] = {
      existsInCloud: Boolean(cloudDoc && cloudDoc.exists),
      cloudUpdatedAt: cloudDoc?.updatedAt || null
    };
    if (!cloudDoc || !cloudDoc.exists || !cloudDoc.fields?.data || typeof cloudDoc.fields.data !== 'object') {
      continue;
    }

    const cloudMs = parseIsoMs(cloudDoc.updatedAt);
    const localSecIso = currentDoc.sectionUpdatedAt?.[sec] || currentDoc.updatedAt;
    const localWriteIso = syncState.multilingual?.[sec]?.lastLocalWriteAt;
    const localCloudIso = syncState.multilingual?.[sec]?.lastCloudSyncAt;
    const baselineMs = Math.max(parseIsoMs(localSecIso), parseIsoMs(localWriteIso), parseIsoMs(localCloudIso));

    const differs = JSON.stringify(currentDoc[sec]) !== JSON.stringify(cloudDoc.fields.data);
    const shouldAdopt = differs && (
      (force && cloudMs >= baselineMs) ||
      cloudMs > (baselineMs + 1000) ||
      (!baselineMs && !localSecIso)
    );

    if (shouldAdopt) {
      const mergedSection = mergeSectionIntoCurrent(sec, currentDoc[sec], cloudDoc.fields.data);
      const nextDoc = {
        ...currentDoc,
        [sec]: mergedSection
      };
      const writeRes = await writeMultilingualGuideStateAsync(nextDoc, 'cloud-sync', null, {
        updatedSection: sec,
        explicitUpdatedAt: cloudDoc.updatedAt || new Date().toISOString(),
        fromCloud: true
      });
      markCloudSyncApplied('multilingual', sec, cloudDoc.updatedAt || new Date().toISOString());
      currentDoc = writeRes.doc;
      currentEtag = writeRes.newHash;
      syncedSections.push(sec);
    }
  }

  return {
    doc: currentDoc,
    etag: currentEtag,
    cloudSync: {
      available: true,
      syncedSections,
      sections: cloudSectionsMeta
    }
  };
}

function normalizeDatasetDocId(raw) {
  const clean = String(raw || '').trim();
  if (DATA_DOC_IDS.includes(clean)) return clean;
  const alias = normalizeModuleKey(clean);
  if (DATA_DOC_IDS.includes(alias)) return alias;
  return null;
}

async function readDatasetForCloudAsync(docId) {
  const id = normalizeDatasetDocId(docId);
  if (!id) throw new Error(`Dataset no reconocido: ${docId}`);

  if (id === 'canales' || id === 'directorio' || id === 'tableros') {
    const items = getModuleRecords(id);
    return { docId: id, kind: 'array', data: { items }, itemCount: items.length };
  }
  if (id === 'riesgo') {
    const full = readJsonFile(WHITELIST_JSON_MAP['riesgo']) || { years: { '2025': { instituciones: [] } } };
    const instCount = Array.isArray(full?.years?.['2025']?.instituciones) ? full.years['2025'].instituciones.length : 0;
    return { docId: 'riesgo', kind: 'object', data: { doc: full }, itemCount: instCount };
  }
  if (id === 'portal') {
    const raw = readJsonFile(WHITELIST_JSON_MAP['portal']) || {};
    const doc = normalizePortalDocument(raw);
    return { docId: 'portal', kind: 'object', data: { doc }, itemCount: doc.metricas.length };
  }
  if (id === 'vehiculos') {
    const full = readJsonFile(WHITELIST_JSON_MAP['vehiculos']) || { catalogInstituciones: [], vehicles: [] };
    const normalized = {
      catalogInstituciones: Array.isArray(full.catalogInstituciones) ? full.catalogInstituciones : [],
      vehicles: Array.isArray(full.vehicles) ? full.vehicles : []
    };
    return { docId: 'vehiculos', kind: 'object', data: { doc: normalized }, itemCount: normalized.vehicles.length };
  }
  if (id === 'ui_config') {
    const { config } = await readModulesUiConfigAsync();
    const kpiTotal = Object.values(config.kpis || {}).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0);
    return { docId: 'ui_config', kind: 'object', data: { doc: config }, itemCount: kpiTotal };
  }
  if (id === 'canales_settings') {
    const cfg = await getCanalesSettingsAsync();
    return { docId: 'canales_settings', kind: 'object', data: { doc: cfg }, itemCount: 2 };
  }
  if (id === 'pages_visibility') {
    const cfg = await getPagesVisibilityAsync();
    return { docId: 'pages_visibility', kind: 'object', data: { doc: cfg }, itemCount: VALID_PORTAL_PAGE_KEYS.length };
  }
  if (id === 'chatbot_settings') {
    const cfg = getChatbotSettings();
    return { docId: 'chatbot_settings', kind: 'object', data: { doc: cfg }, itemCount: 1 };
  }
  // chatbot_knowledge
  const kb = getChatbotKnowledge();
  return { docId: 'chatbot_knowledge', kind: 'array', data: { items: kb }, itemCount: kb.length };
}

async function applyDatasetPayloadToDiskAsync(docId, rawWrapper, userUpn = 'cloud-sync', { fromCloud = false } = {}) {
  const id = normalizeDatasetDocId(docId);
  if (!id) throw new Error(`Dataset no soportado: ${docId}`);
  const nowIso = new Date().toISOString();

  if (id === 'canales' || id === 'directorio' || id === 'tableros') {
    const items = Array.isArray(rawWrapper)
      ? rawWrapper
      : (Array.isArray(rawWrapper?.items) ? rawWrapper.items : null);
    if (!items) throw new Error(`Se esperaba un arreglo de registros para "${id}".`);
    const writeRes = saveModuleRecords(id, items, userUpn, null);
    if (!fromCloud) markLocalSyncWrite('datasets', id, nowIso);
    invalidateCloudDataCache(id);
    return { docId: id, itemCount: items.length, newHash: writeRes.newHash };
  }

  if (id === 'riesgo') {
    const obj = (rawWrapper && rawWrapper.doc && typeof rawWrapper.doc === 'object') ? rawWrapper.doc : rawWrapper;
    if (Array.isArray(obj)) {
      const writeRes = saveModuleRecords('riesgo', obj, userUpn, null);
      if (!fromCloud) markLocalSyncWrite('datasets', 'riesgo', nowIso);
      invalidateCloudDataCache('riesgo');
      return { docId: 'riesgo', itemCount: obj.length, newHash: writeRes.newHash };
    }
    if (!obj || typeof obj !== 'object' || !obj.years) {
      throw new Error('Estructura inválida para el dataset de Riesgo en la Mira (se requiere objeto "years").');
    }
    const writeRes = atomicWriteJson(WHITELIST_JSON_MAP['riesgo'], obj, null, userUpn);
    if (!fromCloud) markLocalSyncWrite('datasets', 'riesgo', nowIso);
    invalidateCloudDataCache('riesgo');
    const count = Array.isArray(obj.years?.['2025']?.instituciones) ? obj.years['2025'].instituciones.length : 0;
    return { docId: 'riesgo', itemCount: count, newHash: writeRes.newHash };
  }

  if (id === 'portal') {
    const obj = (rawWrapper && rawWrapper.doc && typeof rawWrapper.doc === 'object') ? rawWrapper.doc : rawWrapper;
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      throw new Error('Estructura inválida para el dataset de métricas del Portal.');
    }
    const normalized = normalizePortalDocument(obj);
    const writeRes = atomicWriteJson(WHITELIST_JSON_MAP['portal'], normalized, null, userUpn);
    if (!fromCloud) markLocalSyncWrite('datasets', 'portal', nowIso);
    invalidateCloudDataCache('portal');
    return { docId: 'portal', itemCount: normalized.metricas.length, newHash: writeRes.newHash };
  }

  if (id === 'vehiculos') {
    const obj = (rawWrapper && rawWrapper.doc && typeof rawWrapper.doc === 'object') ? rawWrapper.doc : rawWrapper;
    if (!obj || typeof obj !== 'object' || (!Array.isArray(obj.vehicles) && !Array.isArray(obj))) {
      throw new Error('Estructura inválida para el dataset de Transparencia Vehicular.');
    }
    const existing = readJsonFile(WHITELIST_JSON_MAP['vehiculos']) || { catalogInstituciones: [], vehicles: [] };
    const normalized = Array.isArray(obj)
      ? {
          catalogInstituciones: Array.isArray(existing.catalogInstituciones) ? existing.catalogInstituciones : [],
          vehicles: obj
        }
      : {
          catalogInstituciones: Array.isArray(obj.catalogInstituciones)
            ? obj.catalogInstituciones
            : (Array.isArray(existing.catalogInstituciones) ? existing.catalogInstituciones : []),
          vehicles: obj.vehicles
        };
    const writeRes = atomicWriteJson(WHITELIST_JSON_MAP['vehiculos'], normalized, null, userUpn);
    if (!fromCloud) markLocalSyncWrite('datasets', 'vehiculos', nowIso);
    invalidateCloudDataCache('vehiculos');
    return { docId: 'vehiculos', itemCount: normalized.vehicles.length, newHash: writeRes.newHash };
  }

  if (id === 'ui_config') {
    const obj = (rawWrapper && rawWrapper.doc && typeof rawWrapper.doc === 'object') ? rawWrapper.doc : rawWrapper;
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      throw new Error('Estructura inválida para la configuración visual (ui_config).');
    }
    const writeRes = await writeModulesUiConfigAsync(obj, userUpn, null, { fromCloud });
    const kpiCount = Object.values(writeRes.config.kpis || {}).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0);
    return { docId: 'ui_config', itemCount: kpiCount, newHash: writeRes.newHash };
  }

  if (id === 'canales_settings') {
    const obj = (rawWrapper && rawWrapper.doc && typeof rawWrapper.doc === 'object') ? rawWrapper.doc : rawWrapper;
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      throw new Error('Estructura inválida para configuración de Canales.');
    }
    const saved = await saveCanalesSettingsAsync({
      showProtocolos: Boolean(obj.showProtocolos),
      showDashboardCnc: Boolean(obj.showDashboardCnc),
      updatedAt: obj.updatedAt || nowIso
    }, userUpn);
    if (!fromCloud) markLocalSyncWrite('datasets', 'canales_settings', saved.updatedAt);
    invalidateCloudDataCache('canales_settings');
    return { docId: 'canales_settings', itemCount: 2, newHash: computeDatasetHash(saved) };
  }

  if (id === 'pages_visibility') {
    const obj = (rawWrapper && rawWrapper.doc && typeof rawWrapper.doc === 'object') ? rawWrapper.doc : rawWrapper;
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      throw new Error('Estructura inválida para visibilidad de páginas del portal.');
    }
    const normalized = normalizePagesVisibilityDoc(obj);
    const saved = await savePagesVisibilityAsync(normalized.pages, userUpn, obj.updatedAt || nowIso);
    if (!fromCloud) markLocalSyncWrite('datasets', 'pages_visibility', saved.updatedAt);
    invalidateCloudDataCache('pages_visibility');
    return { docId: 'pages_visibility', itemCount: VALID_PORTAL_PAGE_KEYS.length, newHash: computeDatasetHash(saved) };
  }

  if (id === 'chatbot_settings') {
    const obj = (rawWrapper && rawWrapper.doc && typeof rawWrapper.doc === 'object') ? rawWrapper.doc : rawWrapper;
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      throw new Error('Estructura inválida para configuración del asistente IA.');
    }
    const current = getChatbotSettings();
    const parsedTemp = Number(obj.temperature);
    const parsedMaxTokens = Number(obj.maxTokens);
    const normalized = {
      ...current,
      model: typeof obj.model === 'string' && obj.model.trim() ? obj.model.trim().slice(0, 80) : current.model,
      temperature: Number.isFinite(parsedTemp) && parsedTemp >= 0 && parsedTemp <= 1 ? parsedTemp : current.temperature,
      maxTokens: Number.isInteger(parsedMaxTokens) && parsedMaxTokens >= 128 && parsedMaxTokens <= 8192 ? parsedMaxTokens : current.maxTokens,
      systemPrompt: typeof obj.systemPrompt === 'string' && obj.systemPrompt.trim() ? obj.systemPrompt.trim().slice(0, 4000) : current.systemPrompt,
      enabled: obj.enabled !== undefined ? Boolean(obj.enabled) : current.enabled,
      features: (obj.features && typeof obj.features === 'object' && !Array.isArray(obj.features)) ? obj.features : current.features,
      updatedAt: typeof obj.updatedAt === 'string' && obj.updatedAt ? obj.updatedAt : nowIso
    };
    const writeRes = atomicWriteJson(CHATBOT_SETTINGS_FILE, normalized, null, userUpn);
    if (!fromCloud) markLocalSyncWrite('datasets', 'chatbot_settings', normalized.updatedAt);
    invalidateCloudDataCache('chatbot_settings');
    return { docId: 'chatbot_settings', itemCount: 1, newHash: writeRes.newHash };
  }

  // chatbot_knowledge
  const kbItems = Array.isArray(rawWrapper)
    ? rawWrapper
    : (Array.isArray(rawWrapper?.items) ? rawWrapper.items : null);
  if (!kbItems) throw new Error('Se esperaba un arreglo de entradas para chatbot_knowledge.');
  const sanitizedKb = kbItems
    .filter(item => item && typeof item === 'object' && item.title && item.content)
    .map((item, idx) => ({
      id: String(item.id || `kb_${Date.now()}_${idx}`),
      title: String(item.title).trim().slice(0, 200),
      category: String(item.category || 'General').trim().slice(0, 80),
      content: String(item.content).trim().slice(0, 3000),
      keywords: Array.isArray(item.keywords) ? item.keywords.map(k => String(k).trim()).filter(Boolean) : [],
      link: String(item.link || '/').trim().slice(0, 300)
    }));
  const writeRes = atomicWriteJson(CHATBOT_KNOWLEDGE_FILE, sanitizedKb, null, userUpn);
  if (!fromCloud) markLocalSyncWrite('datasets', 'chatbot_knowledge', nowIso);
  invalidateCloudDataCache('chatbot_knowledge');
  return { docId: 'chatbot_knowledge', itemCount: sanitizedKb.length, newHash: writeRes.newHash };
}

async function reconcileDatasetWithCloud(docId, { force = false } = {}) {
  const id = normalizeDatasetDocId(docId);
  if (!id || !FIRESTORE_DATABASE_ID) return { synced: false, docId: id };

  const cloudDoc = await fetchFirestoreDocument('published_data', id, cloudDataCache, { force });
  if (!cloudDoc || !cloudDoc.exists || !cloudDoc.fields?.data) {
    return { synced: false, existsInCloud: false, docId: id };
  }

  const syncState = readSyncState();
  const entry = syncState.datasets?.[id] || {};
  const cloudMs = parseIsoMs(cloudDoc.updatedAt);
  const localBaselineMs = Math.max(parseIsoMs(entry.lastLocalWriteAt), parseIsoMs(entry.lastCloudSyncAt));

  if (force ? (cloudMs >= localBaselineMs || !entry.lastLocalWriteAt) : (cloudMs > localBaselineMs + 1000)) {
    try {
      const currentPayload = await readDatasetForCloudAsync(id);
      if (JSON.stringify(currentPayload.data) !== JSON.stringify(cloudDoc.fields.data)) {
        await applyDatasetPayloadToDiskAsync(id, cloudDoc.fields.data, 'cloud-sync', { fromCloud: true });
        markCloudSyncApplied('datasets', id, cloudDoc.updatedAt || new Date().toISOString());
        return { synced: true, existsInCloud: true, docId: id, cloudUpdatedAt: cloudDoc.updatedAt };
      }
      markCloudSyncApplied('datasets', id, cloudDoc.updatedAt || new Date().toISOString());
    } catch (err) {
      console.error(`Advertencia reconciliando dataset ${id} desde nube:`, err.message);
    }
  }

  return { synced: false, existsInCloud: true, docId: id, cloudUpdatedAt: cloudDoc.updatedAt };
}

function userHasDatasetPermission(user, docId) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const mods = Array.isArray(user.modules) ? user.modules : [];
  if (docId === 'ui_config') {
    return ['portal', 'canales', 'directorio', 'tableros', 'riesgo', 'vehiculos'].some(m => mods.includes(m));
  }
  if (docId === 'canales_settings') return mods.includes('canales');
  if (docId === 'pages_visibility') return mods.includes('page-visibility') || mods.includes('portal');
  if (docId === 'chatbot_knowledge' || docId === 'chatbot_settings') return mods.includes('chatbot');
  return mods.includes(docId);
}

// Consulta pública de la Guía Multilingüe vigente (Portal Inclusión Universal, Canales Guía Maya e i18n)
app.get('/api/multilingual-guide', async (req, res) => {
  try {
    const { doc, etag } = await reconcileMultilingualWithCloud();
    if (etag) res.setHeader('ETag', `"${etag}"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.json({
      success: true,
      portal: doc.portal,
      canales: doc.canales,
      i18n: doc.i18n,
      updatedAt: doc.updatedAt,
      sectionUpdatedAt: doc.sectionUpdatedAt
    });
  } catch (err) {
    res.status(500).json({ error: 'No fue posible obtener la guía multilingüe.' });
  }
});

// Lectura administrativa completa de la Guía Multilingüe
app.get('/api/admin/multilingual-guide', requireAuth, requireOperator, requireMultilingualGuideAccess, async (req, res) => {
  try {
    const forceCloud = req.query?.sync === '1';
    const { doc, etag, cloudSync } = await reconcileMultilingualWithCloud({ force: forceCloud });
    const etagHeader = etag ? `"${etag}"` : null;
    if (etagHeader) res.setHeader('ETag', etagHeader);
    res.json({
      success: true,
      etag: etagHeader,
      ...buildAdminMultilingualPayload(doc, cloudSync)
    });
  } catch (err) {
    res.status(500).json({ error: 'No fue posible cargar la guía multilingüe para administración.' });
  }
});

// Guardado controlado de una sección de la Guía Multilingüe + respaldo JSON / materialización condicional en código
app.put('/api/admin/multilingual-guide', requireAuth, requireOperator, requireMultilingualGuideAccess, async (req, res) => {
  const { section, data } = req.body || {};
  const check = validateMultilingualSectionPayload(section, data);
  if (!check.valid) {
    return res.status(400).json({ error: check.error });
  }

  try {
    const { doc } = await readMultilingualGuideStateAsync();
    const mergedSection = mergeSectionIntoCurrent(section, doc[section], data);
    const nextDoc = {
      ...doc,
      [section]: mergedSection
    };
    const ifMatch = cleanEtag(req.headers['if-match']);
    const userUpn = req.user.upn || req.user.email || 'sistema';
    const writeRes = await writeMultilingualGuideStateAsync(nextDoc, userUpn, ifMatch || null, { updatedSection: section });

    const touchedLangs = Object.keys(data).join(', ');
    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'ACTUALIZACIÓN',
      module: 'multilingual-guide',
      target: `multilingual_guide.json (${section})`,
      recordId: section,
      details: `Guía Multilingüe (${section}) actualizada (${touchedLangs}) [${writeRes.source.toUpperCase()}]`,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    const etagHeader = writeRes.newHash ? `"${writeRes.newHash}"` : null;
    if (etagHeader) res.setHeader('ETag', etagHeader);
    res.json({
      success: true,
      etag: etagHeader,
      section,
      materializedFile: writeRes.materializedFile,
      ...buildAdminMultilingualPayload(writeRes.doc)
    });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      const latest = await readMultilingualGuideStateAsync();
      return res.status(409).json({
        error: err.message,
        code: 'CONCURRENCY_CONFLICT',
        currentEtag: latest.etag ? `"${latest.etag}"` : null,
        updatedAt: latest.doc?.updatedAt || null,
        updatedBy: latest.doc?.updatedBy || null
      });
    }
    res.status(400).json({ error: err.message || 'No se pudo guardar la guía multilingüe.' });
  }
});

// Restauración por idioma o sección completa de la Guía Multilingüe
app.post('/api/admin/multilingual-guide/reset', requireAuth, requireOperator, requireMultilingualGuideAccess, async (req, res) => {
  const section = String(req.body?.section || '').trim();
  const lang = typeof req.body?.lang === 'string' ? req.body.lang.trim() : '';

  if (!MULTILINGUAL_SECTIONS.includes(section)) {
    return res.status(400).json({ error: 'La sección debe ser "portal", "canales" o "i18n".' });
  }
  const allowedLangs = section === 'portal' ? PORTAL_LANG_ORDER : CANALES_LANG_ORDER;
  if (lang && !allowedLangs.includes(lang)) {
    return res.status(400).json({ error: `Idioma "${lang}" no válido para la sección "${section}".` });
  }

  try {
    const { doc } = await readMultilingualGuideStateAsync();
    const defaultSource = section === 'portal'
      ? DEFAULT_PORTAL_MULTILINGUAL
      : (section === 'canales' ? DEFAULT_CANALES_MULTILINGUAL : DEFAULT_I18N_DICTIONARY);

    let nextSection;
    if (lang) {
      nextSection = {
        ...doc[section],
        [lang]: JSON.parse(JSON.stringify(defaultSource[lang]))
      };
    } else {
      nextSection = JSON.parse(JSON.stringify(defaultSource));
    }

    const ifMatch = cleanEtag(req.headers['if-match']);
    const userUpn = req.user.upn || req.user.email || 'sistema';
    const writeRes = await writeMultilingualGuideStateAsync({
      ...doc,
      [section]: nextSection
    }, userUpn, ifMatch || null, { updatedSection: section });

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'RESTAURACIÓN',
      module: 'multilingual-guide',
      target: `multilingual_guide.json (${section})`,
      recordId: lang ? `${section}:${lang}` : section,
      details: `Guía Multilingüe (${section}${lang ? ` · ${lang}` : ''}) restaurada a valores originales [${writeRes.source.toUpperCase()}]`,
      backupCreated: writeRes.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    const etagHeader = writeRes.newHash ? `"${writeRes.newHash}"` : null;
    if (etagHeader) res.setHeader('ETag', etagHeader);
    res.json({
      success: true,
      etag: etagHeader,
      section,
      lang: lang || null,
      materializedFile: writeRes.materializedFile,
      ...buildAdminMultilingualPayload(writeRes.doc)
    });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      const latest = await readMultilingualGuideStateAsync();
      return res.status(409).json({
        error: err.message,
        code: 'CONCURRENCY_CONFLICT',
        currentEtag: latest.etag ? `"${latest.etag}"` : null,
        updatedAt: latest.doc?.updatedAt || null,
        updatedBy: latest.doc?.updatedBy || null
      });
    }
    res.status(400).json({ error: err.message || 'No se pudo restaurar la guía multilingüe.' });
  }
});

// Estado global de sincronización y archivos materializados en código
app.get('/api/admin/sync/status', requireAuth, requireOperator, async (req, res) => {
  try {
    const syncState = readSyncState();
    const bakedFiles = getBakedFilesStatus(__dirname);
    const { doc: portalTexts } = await readPortalTextsStateAsync();
    const { doc: mgDoc } = await readMultilingualGuideStateAsync();
    const mgPayload = buildAdminMultilingualPayload(mgDoc);

    const textsSummary = {
      portal: Object.keys(portalTexts.overrides).length
    };
    for (const modKey of TEXT_MODULES_ORDER) {
      const { doc } = await readModuleTextsStateAsync(modKey);
      textsSummary[modKey] = Object.keys(doc.overrides).length;
    }

    const datasetsSummary = {};
    for (const docId of DATA_DOC_IDS) {
      try {
        const ds = await readDatasetForCloudAsync(docId);
        datasetsSummary[docId] = {
          itemCount: ds.itemCount,
          lastLocalWriteAt: syncState.datasets?.[docId]?.lastLocalWriteAt || null,
          lastCloudSyncAt: syncState.datasets?.[docId]?.lastCloudSyncAt || null
        };
      } catch (_) {
        datasetsSummary[docId] = { itemCount: 0, lastLocalWriteAt: null, lastCloudSyncAt: null };
      }
    }

    const storageCfg = storageConfig.getConfig();
    const sqlTextsActive = await isSqlFeatureActive(['pia_site_texts']);
    const isExternalDataDir = Boolean(process.env.PIA_DATA_DIR);
    const ephemeralContainerRisk = !sqlTextsActive && !isExternalDataDir;

    res.json({
      success: true,
      storageMode: storageCfg.mode || 'json',
      sqlActive: sqlTextsActive,
      isExternalDataDir,
      ephemeralContainerRisk,
      cloudConfigured: Boolean(FIREBASE_PROJECT_ID && FIRESTORE_DATABASE_ID),
      firebaseProjectId: FIREBASE_PROJECT_ID,
      firestoreDatabaseId: FIRESTORE_DATABASE_ID,
      autoCodeMaterialize: shouldAutoMaterializeCode(),
      bakedFiles,
      textsSummary,
      multilingualStats: mgPayload.stats,
      datasetsSummary,
      syncState
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'No fue posible consultar el estado de sincronización.' });
  }
});

// Lectura canónica de un dataset individual para sincronización inmediata hacia Firestore
app.get('/api/admin/sync/dataset/:docId', requireAuth, requireOperator, async (req, res) => {
  const docId = normalizeDatasetDocId(req.params.docId);
  if (!docId) {
    return res.status(404).json({ error: 'Dataset no reconocido.' });
  }
  if (!userHasDatasetPermission(req.user, docId)) {
    return res.status(403).json({ error: `No posee permisos asignados para acceder al dataset "${docId}".` });
  }
  try {
    const payload = await readDatasetForCloudAsync(docId);
    res.json({
      success: true,
      ...payload
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Error leyendo dataset.' });
  }
});

// Exportación unificada de todo el portal: Textos Estáticos + Guía Multilingüe + Todos los JSON/Datasets
app.get('/api/admin/sync/export-all', requireAuth, requireOperator, async (req, res) => {
  try {
    const texts = {};
    for (const id of ALL_TEXT_DOC_IDS) {
      if (!userHasTextModulePermission(req.user, id)) continue;
      if (id === 'portal') {
        const { doc } = await readPortalTextsStateAsync();
        texts.portal = { overrides: doc.overrides, updatedAt: doc.updatedAt, updatedBy: doc.updatedBy };
      } else {
        const { doc } = await readModuleTextsStateAsync(id);
        texts[id] = { overrides: doc.overrides, updatedAt: doc.updatedAt, updatedBy: doc.updatedBy };
      }
    }

    const { doc: mgDoc } = await readMultilingualGuideStateAsync();
    const datasets = {};
    for (const docId of DATA_DOC_IDS) {
      if (!userHasDatasetPermission(req.user, docId)) continue;
      const ds = await readDatasetForCloudAsync(docId);
      datasets[docId] = {
        kind: ds.kind,
        itemCount: ds.itemCount,
        data: ds.data
      };
    }

    res.json({
      success: true,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      exportedBy: req.user.upn || req.user.email,
      texts,
      multilingual: {
        portal: mgDoc.portal,
        canales: mgDoc.canales,
        i18n: mgDoc.i18n,
        updatedAt: mgDoc.updatedAt,
        updatedBy: mgDoc.updatedBy
      },
      datasets
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'No fue posible generar el respaldo unificado.' });
  }
});

// Importación unificada validada (textos + guía multilingüe + datasets JSON)
app.post('/api/admin/sync/import-all', requireAuth, requireOperator, async (req, res) => {
  const body = req.body || {};
  const mode = body.mode === 'replace' ? 'replace' : 'merge';
  const hasTexts = Boolean(body.texts && typeof body.texts === 'object' && !Array.isArray(body.texts));
  const hasMultilingual = Boolean(body.multilingual && typeof body.multilingual === 'object' && !Array.isArray(body.multilingual));
  const hasDatasets = Boolean(body.datasets && typeof body.datasets === 'object' && !Array.isArray(body.datasets));

  if (!hasTexts && !hasMultilingual && !hasDatasets) {
    return res.status(400).json({ error: 'El respaldo debe incluir al menos una sección ("texts", "multilingual" o "datasets").' });
  }

  const userUpn = req.user.upn || req.user.email || 'sistema';
  const errors = [];

  // 1. Prevalidar textos
  const validatedTexts = {};
  if (hasTexts) {
    for (const [rawKey, modPayload] of Object.entries(body.texts)) {
      const canonical = rawKey === 'portal' ? 'portal' : normalizeTextModuleKey(rawKey);
      if (!canonical || !ALL_TEXT_DOC_IDS.includes(canonical)) {
        errors.push(`Módulo de textos no reconocido: "${rawKey}".`);
        continue;
      }
      if (!userHasTextModulePermission(req.user, canonical)) {
        return res.status(403).json({ error: `No posee permisos para importar textos en "${canonical}".` });
      }
      const rawOverrides = (modPayload?.overrides && typeof modPayload.overrides === 'object') ? modPayload.overrides : modPayload;
      if (!rawOverrides || typeof rawOverrides !== 'object' || Array.isArray(rawOverrides)) {
        errors.push(`Mapa de textos inválido para "${canonical}".`);
        continue;
      }
      const cleanMap = {};
      for (const [k, v] of Object.entries(rawOverrides)) {
        if (k === 'updatedAt' || k === 'updatedBy' || k === 'modifiedCount') continue;
        const chk = canonical === 'portal'
          ? sanitizeAndValidatePortalText(k, v)
          : sanitizeAndValidateModuleText(canonical, k, v);
        if (!chk.valid) errors.push(chk.error);
        else if (chk.value !== chk.entry.defaultText) cleanMap[chk.entry.key] = chk.value;
      }
      validatedTexts[canonical] = cleanMap;
    }
  }

  // 2. Prevalidar guía multilingüe
  const validatedMultilingual = {};
  if (hasMultilingual) {
    for (const sec of MULTILINGUAL_SECTIONS) {
      if (body.multilingual[sec] === undefined) continue;
      const canImportMg = req.user.role === 'admin'
        || userHasTextModulePermission(req.user, 'multilingual-guide')
        || userHasTextModulePermission(req.user, 'guide')
        || userHasTextModulePermission(req.user, 'portal')
        || userHasTextModulePermission(req.user, 'canales');
      if (!canImportMg) {
        return res.status(403).json({ error: 'No posee permisos para importar la Guía Multilingüe.' });
      }
      const chk = validateMultilingualSectionPayload(sec, body.multilingual[sec]);
      if (!chk.valid) errors.push(chk.error);
      else validatedMultilingual[sec] = body.multilingual[sec];
    }
  }

  // 3. Prevalidar datasets JSON
  const validatedDatasets = {};
  if (hasDatasets) {
    for (const [rawDocId, dsVal] of Object.entries(body.datasets)) {
      const docId = normalizeDatasetDocId(rawDocId);
      if (!docId) {
        errors.push(`Dataset no reconocido en respaldo: "${rawDocId}".`);
        continue;
      }
      if (!userHasDatasetPermission(req.user, docId)) {
        return res.status(403).json({ error: `No posee permisos para importar el dataset "${docId}".` });
      }
      const rawData = (dsVal && typeof dsVal === 'object' && dsVal.data !== undefined) ? dsVal.data : dsVal;
      if (!rawData || typeof rawData !== 'object') {
        errors.push(`Estructura inválida para el dataset "${docId}".`);
        continue;
      }
      validatedDatasets[docId] = rawData;
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join(' ') });
  }

  try {
    const applied = { texts: [], multilingual: [], datasets: [] };

    for (const [modId, incoming] of Object.entries(validatedTexts)) {
      if (modId === 'portal') {
        const { doc } = await readPortalTextsStateAsync();
        const nextOv = mode === 'replace' ? { ...incoming } : { ...doc.overrides, ...incoming };
        if (!areOverrideMapsEqual(doc.overrides, nextOv)) {
          await writePortalTextsStateAsync(nextOv, userUpn, null);
        }
        applied.texts.push({ module: 'portal', modifiedCount: Object.keys(nextOv).length });
      } else {
        const { doc } = await readModuleTextsStateAsync(modId);
        const nextOv = mode === 'replace' ? { ...incoming } : { ...doc.overrides, ...incoming };
        if (!areOverrideMapsEqual(doc.overrides, nextOv)) {
          await writeModuleTextsStateAsync(modId, nextOv, userUpn, null);
        }
        applied.texts.push({ module: modId, modifiedCount: Object.keys(nextOv).length });
      }
    }

    const mgSecs = Object.keys(validatedMultilingual);
    if (mgSecs.length > 0) {
      let { doc: currentMg } = await readMultilingualGuideStateAsync();
      for (const sec of mgSecs) {
        currentMg = {
          ...currentMg,
          [sec]: mergeSectionIntoCurrent(sec, currentMg[sec], validatedMultilingual[sec])
        };
        applied.multilingual.push(sec);
      }
      await writeMultilingualGuideStateAsync(currentMg, userUpn, null);
    }

    for (const [docId, rawData] of Object.entries(validatedDatasets)) {
      const dsRes = await applyDatasetPayloadToDiskAsync(docId, rawData, userUpn, { fromCloud: false });
      applied.datasets.push(dsRes);
    }

    if (shouldAutoMaterializeCode()) {
      await materializeAllTextsToCodeAsync();
    }

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'IMPORTACIÓN UNIFICADA',
      module: 'multilingual-guide',
      target: 'export-import-all',
      recordId: mode,
      details: `Respaldo unificado aplicado (${mode}): textos(${applied.texts.length}), multilingüe(${applied.multilingual.length}), datasets(${applied.datasets.length})`,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    res.json({
      success: true,
      mode,
      applied,
      bakedFiles: getBakedFilesStatus(__dirname)
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'No fue posible aplicar el respaldo unificado.' });
  }
});

// Trae todo lo publicado en Firestore (published_texts, published_multilingual, published_data) hacia JSON/SQL
app.post('/api/admin/sync/pull-all-cloud', requireAuth, requireOperator, async (req, res) => {
  try {
    const userUpn = req.user.upn || req.user.email || 'cloud-sync';
    const summary = { texts: [], multilingual: [], datasets: [] };

    for (const id of ALL_TEXT_DOC_IDS) {
      if (!userHasTextModulePermission(req.user, id)) continue;
      const cloudDoc = await fetchFirestorePublishedTextsDoc(id, { force: true });
      if (!cloudDoc || !cloudDoc.exists) {
        summary.texts.push({ docId: id, status: 'empty_in_cloud' });
        continue;
      }
      if (id === 'portal') {
        await writePortalTextsStateAsync(cloudDoc.overrides, userUpn, null, cloudDoc.updatedAt || new Date().toISOString());
      } else {
        await writeModuleTextsStateAsync(id, cloudDoc.overrides, userUpn, null, cloudDoc.updatedAt || new Date().toISOString());
      }
      summary.texts.push({ docId: id, status: 'synced', modifiedCount: Object.keys(cloudDoc.overrides).length });
    }

    const mgRes = await reconcileMultilingualWithCloud({ force: true });
    summary.multilingual = mgRes.cloudSync?.syncedSections || [];

    for (const docId of DATA_DOC_IDS) {
      if (!userHasDatasetPermission(req.user, docId)) continue;
      const dsRes = await reconcileDatasetWithCloud(docId, { force: true });
      summary.datasets.push({
        docId,
        status: dsRes.synced ? 'synced' : (dsRes.existsInCloud ? 'up_to_date' : 'empty_in_cloud')
      });
    }

    if (shouldAutoMaterializeCode()) {
      await materializeAllTextsToCodeAsync();
      const { doc: latestMg } = await readMultilingualGuideStateAsync();
      materializeMultilingualCodeFile(__dirname, latestMg);
    }

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'SINCRONIZACIÓN GLOBAL NUBE',
      module: 'multilingual-guide',
      target: 'firestore -> json/sql',
      recordId: 'pull_all',
      details: `Sincronización completa desde nube hacia respaldo local/SQL`,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    res.json({
      success: true,
      summary,
      bakedFiles: getBakedFilesStatus(__dirname)
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'No fue posible sincronizar todo desde la nube.' });
  }
});

// Materialización explícita en archivos de código (/js/pia-baked-texts.js, /js/pia-multilingual-data.js, /db/bakedTextOverrides.json)
app.post('/api/admin/sync/materialize', requireAuth, requireOperator, async (req, res) => {
  try {
    const textsRes = await materializeAllTextsToCodeAsync({ force: true });
    const { doc: mgDoc } = await readMultilingualGuideStateAsync();
    const mgRes = materializeMultilingualCodeFile(__dirname, mgDoc);

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: req.user.role === 'admin' ? 'admin' : `data_operator_${req.user.operatorIndex}`,
      action: 'MATERIALIZACIÓN EN CÓDIGO',
      module: 'multilingual-guide',
      target: 'js/*.js + db/bakedTextOverrides.json',
      recordId: 'materialize',
      details: `Archivos estáticos de código regenerados en disco desde el almacén vigente`,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    res.json({
      success: true,
      textsResult: textsRes,
      multilingualResult: mgRes,
      bakedFiles: getBakedFilesStatus(__dirname)
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'No fue posible materializar los archivos de código.' });
  }
});

// Lectura de módulos (Público y Operadores) con ETag y soporte híbrido JSON / SQL / Firebase
app.get('/api/:module', async (req, res, next) => {
  const { module } = req.params;
  if (RESERVED_MODULES.includes(module)) return next();
  try {
    const datasetId = normalizeDatasetDocId(module);
    if (datasetId && hybridStorage.getModuleSource(module) !== 'firebase') {
      await reconcileDatasetWithCloud(datasetId).catch(() => {});
    }
    const { source, records, etag } = await hybridStorage.readModule(module);
    if (etag) res.setHeader('ETag', `"${etag}"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('X-PIA-Storage-Source', source);
    res.json(records);
  } catch (err) {
    const status = err.statusCode || (err.code === 'SQL_NOT_CONFIGURED' || err.code === 'FIREBASE_NOT_CONFIGURED' ? 503 : 400);
    res.status(status).json({ error: err.message });
  }
});

app.get('/api/:module/:id', async (req, res, next) => {
  const { module, id } = req.params;
  if (RESERVED_MODULES.includes(module)) return next();
  try {
    const { source, item, etag } = await hybridStorage.readRecordById(module, id);
    if (etag) res.setHeader('ETag', `"${etag}"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('X-PIA-Storage-Source', source);
    if (!item) return res.status(404).json({ error: 'Registro no encontrado' });
    res.json(item);
  } catch (err) {
    const status = err.statusCode || (err.code === 'SQL_NOT_CONFIGURED' || err.code === 'FIREBASE_NOT_CONFIGURED' ? 503 : 400);
    res.status(status).json({ error: err.message });
  }
});

// POST: Creación de registros (Exclusivo para operadores autorizados)
app.post('/api/:module', requireAuth, requireOperator, async (req, res, next) => {
  const { module } = req.params;
  if (RESERVED_MODULES.includes(module)) return next();

  try {
    const ifMatch = cleanEtag(req.headers['if-match']);
    const expectedHash = ifMatch || req.body?._expectedHash || null;
    if (req.body && req.body._expectedHash) delete req.body._expectedHash;

    const firebaseIdToken = cleanFirebaseTokenHeader(req.headers['x-firebase-id-token']);
    const modKey = normalizeModuleKey(module);
    const createPayload = modKey === 'tableros'
      ? sanitizeTableroMutationPayload(req.body, { isCreate: true })
      : modKey === 'directorio'
        ? sanitizeDirectorioMutationPayload(req.body, { isCreate: true })
        : modKey === 'vehiculos'
          ? sanitizeVehiculoMutationPayload(req.body, { isCreate: true })
          : req.body;

    const result = await hybridStorage.createRecord(module, createPayload, req.user.upn, expectedHash, { firebaseIdToken });
    const createdId = result.record?.id;
    const datasetId = normalizeDatasetDocId(module);
    if (datasetId && result.source !== 'firebase') {
      markLocalSyncWrite('datasets', datasetId);
      invalidateCloudDataCache(datasetId);
    }

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: `data_operator_${req.user.operatorIndex}`,
      action: 'CREACIÓN',
      module,
      target: `${module} (${result.source.toUpperCase()})`,
      recordId: createdId,
      details: `Registro ID ${createdId} creado en ${result.source.toUpperCase()} por Operador ${req.user.operatorIndex} (${req.user.displayName})`,
      backupCreated: result.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (result.newHash) res.setHeader('ETag', `"${result.newHash}"`);
    res.setHeader('X-PIA-Storage-Source', result.source);
    res.status(201).json(result.record);
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
  }
});

// PUT: Modificación de registros (Exclusivo para operadores autorizados)
app.put('/api/:module/:id', requireAuth, requireOperator, async (req, res, next) => {
  const { module, id } = req.params;
  if (RESERVED_MODULES.includes(module)) return next();

  try {
    const ifMatch = cleanEtag(req.headers['if-match']);
    const expectedHash = ifMatch || req.body?._expectedHash || null;
    if (req.body && req.body._expectedHash) delete req.body._expectedHash;

    const firebaseIdToken = cleanFirebaseTokenHeader(req.headers['x-firebase-id-token']);
    const modKey = normalizeModuleKey(module);
    const updatePayload = modKey === 'tableros'
      ? sanitizeTableroMutationPayload(req.body, { isCreate: false })
      : modKey === 'directorio'
        ? sanitizeDirectorioMutationPayload(req.body, { isCreate: false })
        : modKey === 'vehiculos'
          ? sanitizeVehiculoMutationPayload(req.body, { isCreate: false })
          : req.body;

    const result = await hybridStorage.updateRecord(module, id, updatePayload, req.user.upn, expectedHash, { firebaseIdToken });
    if (!result) return res.status(404).json({ error: 'Registro no encontrado' });
    const datasetId = normalizeDatasetDocId(module);
    if (datasetId && result.source !== 'firebase') {
      markLocalSyncWrite('datasets', datasetId);
      invalidateCloudDataCache(datasetId);
    }

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: `data_operator_${req.user.operatorIndex}`,
      action: 'ACTUALIZACIÓN',
      module,
      target: `${module} (${result.source.toUpperCase()})`,
      recordId: id,
      details: `Registro ID ${id} actualizado en ${result.source.toUpperCase()} por Operador ${req.user.operatorIndex} (${req.user.displayName})`,
      backupCreated: result.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (result.newHash) res.setHeader('ETag', `"${result.newHash}"`);
    res.setHeader('X-PIA-Storage-Source', result.source);
    res.json(result.record);
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
  }
});

// DELETE: Eliminación de registros (Exclusivo para operadores autorizados)
app.delete('/api/:module/:id', requireAuth, requireOperator, async (req, res, next) => {
  const { module, id } = req.params;
  if (RESERVED_MODULES.includes(module)) return next();

  try {
    const ifMatch = cleanEtag(req.headers['if-match']);
    const expectedHash = ifMatch || null;
    const firebaseIdToken = cleanFirebaseTokenHeader(req.headers['x-firebase-id-token']);

    const result = await hybridStorage.deleteRecord(module, id, req.user.upn, expectedHash, { firebaseIdToken });
    if (!result) return res.status(404).json({ error: 'Registro no encontrado' });
    const datasetId = normalizeDatasetDocId(module);
    if (datasetId && result.source !== 'firebase') {
      markLocalSyncWrite('datasets', datasetId);
      invalidateCloudDataCache(datasetId);
    }

    logAudit({
      user: req.user.upn,
      userOid: req.user.oid,
      userRole: `data_operator_${req.user.operatorIndex}`,
      action: 'ELIMINACIÓN',
      module,
      target: `${module} (${result.source.toUpperCase()})`,
      recordId: id,
      details: `Registro ID ${id} eliminado en ${result.source.toUpperCase()} por Operador ${req.user.operatorIndex} (${req.user.displayName})`,
      backupCreated: result.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });

    if (result.newHash) res.setHeader('ETag', `"${result.newHash}"`);
    res.setHeader('X-PIA-Storage-Source', result.source);
    res.json({ message: 'Registro eliminado correctamente', success: true });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
  }
});

// ========================================================
// 6. AUDITORÍA Y DASHBOARD DE ADMINISTRACIÓN
// ========================================================

app.get('/api/audit', requireAuth, requireOperator, (req, res) => {
  res.json(getAuditLogs());
});

app.get('/api/dashboard/stats', requireAuth, requireOperator, async (req, res) => {
  try {
    const [canalesRes, directorioRes, tablerosRes, riesgoRes, vehiculosRes] = await Promise.all([
      hybridStorage.readModule('canales'),
      hybridStorage.readModule('directorio'),
      hybridStorage.readModule('tableros'),
      hybridStorage.readModule('riesgo'),
      hybridStorage.readModule('vehiculos')
    ]);
    const auditLog = getAuditLogs();

    const totalRegs =
      canalesRes.records.length +
      directorioRes.records.length +
      tablerosRes.records.length +
      riesgoRes.records.length +
      vehiculosRes.records.length;

    const currentStorage = storageConfig.getConfig();

    res.json({
      modulos: 6,
      registros: totalRegs,
      operadoresAutorizados: getAuthorizedOperators().length,
      instituciones: 68,
      tableros: tablerosRes.records.length,
      vehiculos: vehiculosRes.records.length,
      visitasTotales: getVisitsData().totalVisits || 0,
      creados: auditLog.filter(a => a.action === 'CREACIÓN').length,
      actualizados: auditLog.filter(a => a.action === 'ACTUALIZACIÓN').length,
      eliminados: auditLog.filter(a => a.action === 'ELIMINACIÓN').length,
      storageMode: currentStorage.mode,
      storageSources: {
        canales: canalesRes.source,
        directorio: directorioRes.source,
        tableros: tablerosRes.source,
        riesgo: riesgoRes.source,
        vehiculos: vehiculosRes.source
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/dashboard/audit', requireAuth, requireOperator, (req, res) => {
  res.json(getAuditLogs().slice(0, 20));
});

// Endpoint administrativo para consultar contador y estadísticas reales de visitas
app.get('/api/admin/visits', requireAuth, requireOperator, (req, res) => {
  try {
    const data = getVisitsData();
    const todayStr = new Date().toISOString().split('T')[0];
    const todayVisits = (data.recentVisits || []).filter(v => v.timestamp && v.timestamp.startsWith(todayStr)).length;

    let topPage = { path: '/', name: 'Portal Principal / Inicio', visits: 0 };
    for (const [p, info] of Object.entries(data.pages || {})) {
      if ((info.visits || 0) >= topPage.visits) {
        topPage = { path: p, name: info.name, visits: info.visits };
      }
    }

    res.json({
      totalVisits: data.totalVisits || 0,
      todayVisits,
      topPage,
      lastUpdated: data.lastUpdated,
      pages: data.pages || {},
      recentVisits: (data.recentVisits || []).slice(0, 40)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Endpoint para registro de visitas desde el cliente (analítica real)
app.post('/api/analytics/visit', (req, res) => {
  const pagePath = (req.body && req.body.path) || '/';
  recordPageVisit(pagePath, req);
  res.json({ success: true, recorded: true });
});

// ========================================================
// 7. ASISTENTE VIRTUAL LUPITA (GEMINI BACKEND PROXY SEGURO)
// ========================================================

const CHATBOT_SETTINGS_FILE = CHATBOT_SETTINGS_PATH_PORTABLE;
const CHATBOT_KNOWLEDGE_FILE = CHATBOT_KNOWLEDGE_PATH_PORTABLE;
const CHATBOT_CONVERSATIONS_FILE = path.join(DATA_DIR, 'chatbot_conversations.json');

let genAIInstance = null;
function getGenAI() {
  if (!genAIInstance && process.env.GEMINI_API_KEY) {
    genAIInstance = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'pia-guatemala-institutional' } }
    });
  }
  return genAIInstance;
}

function getChatbotSettings() {
  return readJsonFile(CHATBOT_SETTINGS_FILE) || {
    model: 'gemini-3.6-flash',
    temperature: 0.2,
    maxTokens: 1024,
    systemPrompt: 'Te llamas Lupita. Eres la Asistente Virtual Oficial Inteligente del Portal de Integridad Activa (PIA) del Gobierno de Guatemala.',
    enabled: true
  };
}

function getChatbotKnowledge() {
  const data = readJsonFile(CHATBOT_KNOWLEDGE_FILE);
  return Array.isArray(data) ? data : [];
}

function getChatbotConversations() {
  const data = readJsonFile(CHATBOT_CONVERSATIONS_FILE);
  return Array.isArray(data) ? data : [];
}

function writeChatbotConversationsSafe(list) {
  try {
    const dir = path.dirname(CHATBOT_CONVERSATIONS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const bounded = Array.isArray(list) ? list.slice(0, 250) : [];
    const tmpPath = `${CHATBOT_CONVERSATIONS_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(bounded, null, 2), 'utf8');
    fs.renameSync(tmpPath, CHATBOT_CONVERSATIONS_FILE);
  } catch (err) {
    console.warn('Advertencia guardando historial de Lupita:', err.message);
  }
}

function handleCreateChatbotKnowledge(req, res) {
  const { title, category, content, keywords, link } = req.body || {};
  if (!title || !content) return res.status(400).json({ error: 'Título y contenido son obligatorios' });

  const knowledge = getChatbotKnowledge();
  const newItem = {
    id: `kb_${Date.now()}`,
    title: String(title).trim(),
    category: category ? String(category).trim() : 'General',
    content: String(content).trim(),
    keywords: Array.isArray(keywords) ? keywords.map(k => String(k).trim()).filter(Boolean) : String(keywords || '').split(',').map(k => k.trim()).filter(Boolean),
    link: link ? String(link).trim() : '/'
  };

  knowledge.unshift(newItem);
  atomicWriteJson(CHATBOT_KNOWLEDGE_FILE, knowledge, null, req.user.upn || req.user.email);
  markLocalSyncWrite('datasets', 'chatbot_knowledge');
  invalidateCloudDataCache('chatbot_knowledge');

  logAudit({
    user: req.user.upn || req.user.email,
    userOid: req.user.oid,
    userRole: `data_operator_${req.user.operatorIndex}`,
    action: 'CREACIÓN CONOCIMIENTO IA',
    module: 'chatbot',
    target: newItem.id,
    details: `Artículo agregado a la base de Lupita por Operador ${req.user.operatorIndex}: '${newItem.title}'`,
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
  });

  res.status(201).json(newItem);
}

function handleUpdateChatbotKnowledge(req, res) {
  const { id } = req.params;
  const { title, category, content, keywords, link } = req.body || {};
  if (!title || !content) return res.status(400).json({ error: 'Título y contenido son obligatorios' });

  const knowledge = getChatbotKnowledge();
  const idx = knowledge.findIndex(k => String(k.id) === String(id));
  if (idx === -1) return res.status(404).json({ error: 'Artículo no encontrado' });

  const updated = {
    ...knowledge[idx],
    title: String(title).trim(),
    category: category ? String(category).trim() : (knowledge[idx].category || 'General'),
    content: String(content).trim(),
    keywords: Array.isArray(keywords)
      ? keywords.map(k => String(k).trim()).filter(Boolean)
      : String(keywords || '').split(',').map(k => k.trim()).filter(Boolean),
    link: link ? String(link).trim() : (knowledge[idx].link || '/')
  };

  knowledge[idx] = updated;
  atomicWriteJson(CHATBOT_KNOWLEDGE_FILE, knowledge, null, req.user.upn || req.user.email);
  markLocalSyncWrite('datasets', 'chatbot_knowledge');
  invalidateCloudDataCache('chatbot_knowledge');

  logAudit({
    user: req.user.upn || req.user.email,
    userOid: req.user.oid,
    userRole: `data_operator_${req.user.operatorIndex}`,
    action: 'ACTUALIZACIÓN CONOCIMIENTO IA',
    module: 'chatbot',
    target: id,
    details: `Artículo actualizado en la base de Lupita por Operador ${req.user.operatorIndex}: '${updated.title}'`,
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
  });

  res.json(updated);
}

function handleDeleteChatbotKnowledge(req, res) {
  const { id } = req.params;
  let knowledge = getChatbotKnowledge();
  const item = knowledge.find(k => String(k.id) === String(id));
  if (!item) return res.status(404).json({ error: 'Artículo no encontrado' });

  knowledge = knowledge.filter(k => String(k.id) !== String(id));
  atomicWriteJson(CHATBOT_KNOWLEDGE_FILE, knowledge, null, req.user.upn || req.user.email);
  markLocalSyncWrite('datasets', 'chatbot_knowledge');
  invalidateCloudDataCache('chatbot_knowledge');

  logAudit({
    user: req.user.upn || req.user.email,
    userOid: req.user.oid,
    userRole: `data_operator_${req.user.operatorIndex}`,
    action: 'ELIMINACIÓN CONOCIMIENTO IA',
    module: 'chatbot',
    target: id,
    details: `Artículo eliminado de la base de Lupita por Operador ${req.user.operatorIndex}: '${item.title}'`,
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
  });

  res.json({ success: true });
}

function searchKnowledgeBase(query) {
  const knowledge = getChatbotKnowledge();
  const qLower = (query || '').toLowerCase();
  const tokens = qLower.split(/\s+/).filter(t => t.length > 2);

  const scored = knowledge.map(item => {
    let score = 0;
    const titleLower = (item.title || '').toLowerCase();
    const contentLower = (item.content || '').toLowerCase();
    const keywords = (item.keywords || []).map(k => String(k).toLowerCase());

    if (qLower.includes(titleLower) || titleLower.includes(qLower)) score += 10;
    keywords.forEach(kw => { if (qLower.includes(kw)) score += 8; });
    tokens.forEach(t => {
      if (titleLower.includes(t)) score += 4;
      if (keywords.some(kw => kw.includes(t))) score += 4;
      if (contentLower.includes(t)) score += 2;
    });
    return { ...item, score };
  });

  return scored.filter(i => i.score > 0).sort((a, b) => b.score - a.score).slice(0, 4);
}

// Límite de tasa para el chat público (20 consultas / minuto por IP)
const chatbotRateLimits = new Map();
function checkChatbotRateLimit(ip) {
  const now = Date.now();
  const history = (chatbotRateLimits.get(ip) || []).filter(ts => now - ts < 60000);
  if (history.length >= 20) return false;
  history.push(now);
  chatbotRateLimits.set(ip, history);
  return true;
}

// Configuración pública del chatbot
app.get('/api/chatbot/config', async (req, res) => {
  await reconcileDatasetWithCloud('chatbot_settings').catch(() => {});
  const settings = getChatbotSettings();
  res.json({
    enabled: settings.enabled,
    faqs: [
      "¿Cómo presento una denuncia anónima por corrupción?",
      "¿Dónde puedo consultar el directorio de funcionarios?",
      "¿Qué es una Oficina de Probidad?",
      "¿Cómo verificar una placa de vehículo oficial?",
      "Ver estadísticas del portal PIA"
    ]
  });
});

app.get('/api/chatbot/knowledge', async (req, res) => {
  await reconcileDatasetWithCloud('chatbot_knowledge').catch(() => {});
  res.json(getChatbotKnowledge());
});

// Adición y modificación de conocimiento: Requiere ser uno de los dos operadores autorizados
app.post('/api/chatbot/knowledge', requireAuth, requireOperator, handleCreateChatbotKnowledge);
app.put('/api/chatbot/knowledge/:id', requireAuth, requireOperator, handleUpdateChatbotKnowledge);
app.delete('/api/chatbot/knowledge/:id', requireAuth, requireOperator, handleDeleteChatbotKnowledge);

// Fallback heurístico institucional sin conexión externa
function generateFallbackResponse(query, knowledgeItems, visiblePages = DEFAULT_PAGES_VISIBILITY) {
  const q = (query || '').toLowerCase();
  const vis = visiblePages || DEFAULT_PAGES_VISIBILITY;
  if (knowledgeItems && knowledgeItems.length > 0) {
    const top = knowledgeItems[0];
    const topLink = String(top.link || '');
    const hideLink = topLink.includes('/vehiculos') && !vis.vehiculos;
    let reply = `De acuerdo con la información oficial del Portal de Integridad Activa:\n\n**${top.title}**\n${top.content}\n\n`;
    if (top.link && !hideLink) reply += `📌 Puedes ingresar directamente a esta sección: [Ver ${top.title}](${top.link})`;
    return reply;
  }
  if ((q.includes('denunci') || q.includes('soborno') || q.includes('corrupc')) && vis.canales !== false) {
    return `Para presentar una denuncia por irregularidades o actos de corrupción, accede a la sección **Canales por la Integridad**. Puedes hacerlo de forma 100% confidencial o anónima.\n\n👉 [Ir al formulario de denuncias](/canales-por-la-integridad/)`;
  }
  if ((q.includes('directorio') || q.includes('ministr') || q.includes('funcionario')) && vis.directorio !== false) {
    return `Puedes consultar el directorio de autoridades y encargados de probidad en nuestro módulo oficial.\n\n👉 [Consultar Directorio Ejecutivo](/directorio/)`;
  }
  if ((q.includes('vehicul') || q.includes('carro') || q.includes('placa')) && vis.vehiculos === true) {
    return `En **Transparencia Vehicular** puedes buscar cualquier vehículo oficial del Estado por placa para verificar su asignación e informar uso indebido.\n\n👉 [Ingresar a Transparencia Vehicular](/vehiculos/)`;
  }
  if ((q.includes('estadist') || q.includes('numero') || q.includes('cifra')) && vis.tableros !== false) {
    return `En **Tu Gobierno en Números** encontrarás datos actualizados sobre oficinas de probidad, canales de denuncia y denuncias penales planteadas.\n\n👉 [Ver Gobierno en Números](/gobierno_en_numeros/)`;
  }
  return `Gracias por tu consulta al Portal de Integridad Activa (PIA). Puedo ayudarte a resolver dudas sobre cómo presentar denuncias de corrupción, consultar el directorio de funcionarios o ver las estadísticas del Gobierno de Guatemala.\n\n¿Deseas orientación sobre alguna de estas secciones?`;
}

// Endpoint de consulta pública a Lupita
app.post('/api/chatbot/chat', async (req, res) => {
  const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';

  if (!checkChatbotRateLimit(clientIp)) {
    return res.status(429).json({
      error: 'Ha realizado demasiadas consultas seguidas. Por favor espere un momento antes de volver a escribir.'
    });
  }

  const settings = getChatbotSettings();
  if (!settings.enabled) {
    return res.status(503).json({
      error: 'El asistente virtual se encuentra temporalmente en mantenimiento.'
    });
  }

  let { message, history } = req.body || {};
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Mensaje inválido.' });
  }

  const cleanMessage = message.replace(/<[^>]*>?/gm, '').trim().slice(0, 1000);
  const startTime = Date.now();
  const visState = await getPagesVisibilityAsync().catch(() => ({ pages: DEFAULT_PAGES_VISIBILITY }));
  const visiblePages = visState.pages || DEFAULT_PAGES_VISIBILITY;
  const relevantKnowledge = searchKnowledgeBase(cleanMessage).filter(k => {
    const lnk = String(k?.link || '');
    return !(lnk.includes('/vehiculos') && !visiblePages.vehiculos);
  });

  const activeRelativeLinks = PORTAL_PAGES_CATALOG
    .filter(p => visiblePages[p.key])
    .map(p => `'${p.path}'`)
    .join(', ');

  let responseText = '';
  const references = relevantKnowledge.map(k => ({ title: k.title, link: k.link || '/' }));
  const ai = getGenAI();

  if (ai) {
    try {
      let contextText = `DATOS Y CONOCIMIENTO OFICIAL DEL PORTAL PIA:\n`;
      relevantKnowledge.forEach((item, idx) => {
        contextText += `${idx + 1}. [${item.title}]: ${item.content} (Enlace: ${item.link || '/'})\n`;
      });

      const systemInstruction = `${settings.systemPrompt}\n\n${contextText}\nInstrucciones: Responde siempre en español de manera clara, amable e institucional. Enlaces relativos actualmente habilitados: ${activeRelativeLinks || "'/'"}. No recomiendes módulos deshabilitados.`;

      let contents = [];
      if (Array.isArray(history)) {
        history.slice(-6).forEach(h => {
          if (h.role === 'user' || h.role === 'model') {
            contents.push({ role: h.role, parts: [{ text: String(h.text || '') }] });
          }
        });
      }
      contents.push({ role: 'user', parts: [{ text: cleanMessage }] });

      const modelName = settings.model || 'gemini-3.6-flash';
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Timeout de conexión con Gemini API')), 4000)
      );

      const generatePromise = ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction,
          temperature: Number(settings.temperature) || 0.2,
          maxOutputTokens: Number(settings.maxTokens) || 1024
        }
      });

      const result = await Promise.race([generatePromise, timeoutPromise]);
      responseText = result.text || generateFallbackResponse(cleanMessage, relevantKnowledge, visiblePages);
    } catch (err) {
      console.warn('Fallback heurístico activado para Lupita:', err.message);
      responseText = generateFallbackResponse(cleanMessage, relevantKnowledge, visiblePages);
    }
  } else {
    // Modo fallback cuando GEMINI_API_KEY no está configurada aún
    responseText = generateFallbackResponse(cleanMessage, relevantKnowledge);
  }

  const responseTimeMs = Date.now() - startTime;
  const messageId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  const conversations = getChatbotConversations();
  const cleanSessionId = String(req.body?.sessionId || '').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 64)
    || `ses_${Date.now().toString(36)}`;
  conversations.unshift({
    id: messageId,
    sessionId: cleanSessionId,
    timestamp: new Date().toISOString(),
    userMessage: cleanMessage.slice(0, 300),
    botResponse: String(responseText || '').slice(0, 400),
    responseTimeMs,
    matchedCount: relevantKnowledge.length,
    rating: null
  });
  writeChatbotConversationsSafe(conversations);

  res.json({
    messageId,
    text: responseText,
    references,
    responseTimeMs
  });
});

app.post('/api/chatbot/rate', (req, res) => {
  const { messageId, rating } = req.body || {};
  const cleanRating = (rating === 'like' || rating === 'dislike') ? rating : null;
  if (messageId && cleanRating) {
    const conversations = getChatbotConversations();
    const idx = conversations.findIndex(c => String(c.id) === String(messageId));
    if (idx !== -1) {
      conversations[idx].rating = cleanRating;
      conversations[idx].ratedAt = new Date().toISOString();
      writeChatbotConversationsSafe(conversations);
    }
  }
  res.json({ success: true, message: 'Gracias por su retroalimentación.' });
});

// Admin stats reales basadas en historial de conversaciones
app.get('/api/admin/chatbot/stats', requireAuth, requireOperator, (req, res) => {
  const settings = getChatbotSettings();
  const knowledge = getChatbotKnowledge();
  const conversations = getChatbotConversations();

  const totalConversations = conversations.length;
  const avgResponseTimeMs = totalConversations > 0
    ? Math.round(conversations.reduce((acc, c) => acc + (Number(c.responseTimeMs) || 0), 0) / totalConversations)
    : 0;

  const rated = conversations.filter(c => c.rating === 'like' || c.rating === 'dislike');
  const likes = rated.filter(c => c.rating === 'like').length;
  const satisfactionRate = rated.length > 0
    ? Math.round((likes / rated.length) * 100)
    : (totalConversations > 0 ? 100 : 0);

  // Últimos 7 días reales
  const dayBuckets = new Map();
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    dayBuckets.set(d.toISOString().slice(0, 10), 0);
  }
  conversations.forEach(c => {
    const dayKey = String(c.timestamp || '').slice(0, 10);
    if (dayBuckets.has(dayKey)) {
      dayBuckets.set(dayKey, dayBuckets.get(dayKey) + 1);
    }
  });
  const dailyStats = Array.from(dayBuckets.entries()).map(([date, count]) => ({ date, count }));

  // Preguntas frecuentes reales
  const freqMap = new Map();
  conversations.forEach(c => {
    const rawQ = String(c.userMessage || '').trim();
    if (!rawQ) return;
    const norm = rawQ.toLowerCase();
    const cur = freqMap.get(norm);
    if (cur) cur.count++;
    else freqMap.set(norm, { query: rawQ, count: 1 });
  });
  const frequentQueries = Array.from(freqMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // Consultas sin coincidencia en KB o valoradas como no útiles
  const unansweredSeen = new Set();
  const unansweredQueries = [];
  for (const c of conversations) {
    if (Number(c.matchedCount || 0) === 0 || c.rating === 'dislike') {
      const q = String(c.userMessage || '').trim();
      const key = q.toLowerCase();
      if (q && !unansweredSeen.has(key)) {
        unansweredSeen.add(key);
        unansweredQueries.push({ query: q, date: c.timestamp || new Date().toISOString() });
        if (unansweredQueries.length >= 10) break;
      }
    }
  }

  res.json({
    totalConversations,
    avgResponseTimeMs,
    satisfactionRate,
    ratedCount: rated.length,
    knowledgeCount: knowledge.length,
    dailyStats,
    frequentQueries,
    unansweredQueries,
    model: settings.model,
    enabled: settings.enabled
  });
});

app.get('/api/admin/chatbot/knowledge', requireAuth, requireOperator, async (req, res) => {
  await reconcileDatasetWithCloud('chatbot_knowledge', { force: req.query?.sync === '1' }).catch(() => {});
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.json(getChatbotKnowledge());
});

app.post('/api/admin/chatbot/knowledge', requireAuth, requireOperator, handleCreateChatbotKnowledge);
app.put('/api/admin/chatbot/knowledge/:id', requireAuth, requireOperator, handleUpdateChatbotKnowledge);
app.delete('/api/admin/chatbot/knowledge/:id', requireAuth, requireOperator, handleDeleteChatbotKnowledge);

app.get('/api/admin/chatbot/conversations', requireAuth, requireOperator, (req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.json(getChatbotConversations());
});

app.get('/api/admin/chatbot/settings', requireAuth, requireOperator, async (req, res) => {
  await reconcileDatasetWithCloud('chatbot_settings', { force: req.query?.sync === '1' }).catch(() => {});
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.json(getChatbotSettings());
});

app.put('/api/admin/chatbot/settings', requireAuth, requireOperator, (req, res) => {
  const { model, temperature, maxTokens, systemPrompt, enabled } = req.body || {};
  const current = getChatbotSettings();

  const cleanModel = typeof model === 'string' && model.trim() ? model.trim().slice(0, 80) : current.model;
  const parsedTemp = Number(temperature);
  if (temperature !== undefined && (!Number.isFinite(parsedTemp) || parsedTemp < 0 || parsedTemp > 1)) {
    return res.status(400).json({ error: 'La temperatura debe estar entre 0 y 1.' });
  }
  const parsedMaxTokens = Number(maxTokens);
  if (maxTokens !== undefined && (!Number.isInteger(parsedMaxTokens) || parsedMaxTokens < 128 || parsedMaxTokens > 8192)) {
    return res.status(400).json({ error: 'El límite de tokens debe ser un entero entre 128 y 8192.' });
  }
  const cleanPrompt = typeof systemPrompt === 'string' && systemPrompt.trim()
    ? systemPrompt.trim().slice(0, 4000)
    : current.systemPrompt;

  const updated = {
    ...current,
    model: cleanModel,
    temperature: temperature !== undefined ? parsedTemp : current.temperature,
    maxTokens: maxTokens !== undefined ? parsedMaxTokens : current.maxTokens,
    systemPrompt: cleanPrompt,
    enabled: enabled !== undefined ? Boolean(enabled) : current.enabled,
    updatedAt: new Date().toISOString()
  };

  const writeRes = atomicWriteJson(CHATBOT_SETTINGS_FILE, updated, null, req.user.upn || req.user.email);
  markLocalSyncWrite('datasets', 'chatbot_settings', updated.updatedAt);
  invalidateCloudDataCache('chatbot_settings');

  logAudit({
    user: req.user.upn || req.user.email,
    userOid: req.user.oid,
    userRole: `data_operator_${req.user.operatorIndex}`,
    action: 'ACTUALIZACIÓN CONFIGURACIÓN IA',
    module: 'chatbot',
    target: 'chatbot_settings.json',
    details: `Parámetros de Lupita actualizados (modelo: ${updated.model}, activo: ${updated.enabled})`,
    backupCreated: writeRes.backupCreated,
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
  });

  res.json({ success: true, settings: updated });
});

// Archivo upload endpoint autenticado para operadores (con validación real de imagen)
app.post('/api/files/upload', requireAuth, requireOperator, async (req, res) => {
  const { filename, dataUrl } = req.body || {};
  if (!dataUrl) {
    return res.status(400).json({ error: 'Debe enviar la imagen codificada en Base64 (dataUrl).' });
  }
  try {
    const saved = saveValidatedBase64Image(filename, dataUrl);
    if (await isSqlFeatureActive(['pia_ui_media_assets'])) {
      await saveUiMediaAssetToSql({
        filename: saved.filename,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
        buffer: saved.buffer,
        uploadedBy: req.user.upn || req.user.email || 'sistema'
      });
    }
    res.status(201).json({
      success: true,
      url: saved.url,
      filename: saved.filename,
      sizeBytes: saved.sizeBytes
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Archivo inválido.' });
  }
});

// Edición controlada de ficheros JSON institucionales (solo operadores autorizados en lista blanca)
const RAW_JSON_ALLOWLIST = {
  '/data_portal.json': WHITELIST_JSON_MAP['data_portal.json'],
  'data_portal.json': WHITELIST_JSON_MAP['data_portal.json'],
  'portal': WHITELIST_JSON_MAP['data_portal.json'],
  '/canales-por-la-integridad/data_directorio.json': WHITELIST_JSON_MAP['data_directorio.json'],
  'canales-por-la-integridad/data_directorio.json': WHITELIST_JSON_MAP['data_directorio.json'],
  'data_directorio.json': WHITELIST_JSON_MAP['data_directorio.json'],
  'canales': WHITELIST_JSON_MAP['data_directorio.json'],
  '/directorio/data_acceso.json': WHITELIST_JSON_MAP['data_acceso.json'],
  'directorio/data_acceso.json': WHITELIST_JSON_MAP['data_acceso.json'],
  'data_acceso.json': WHITELIST_JSON_MAP['data_acceso.json'],
  'directorio': WHITELIST_JSON_MAP['data_acceso.json'],
  '/gobierno_en_numeros/data_tableros.json': WHITELIST_JSON_MAP['data_tableros.json'],
  'gobierno_en_numeros/data_tableros.json': WHITELIST_JSON_MAP['data_tableros.json'],
  'data_tableros.json': WHITELIST_JSON_MAP['data_tableros.json'],
  'tableros': WHITELIST_JSON_MAP['data_tableros.json'],
  '/riesgo/datos.json': WHITELIST_JSON_MAP['datos.json'],
  'riesgo/datos.json': WHITELIST_JSON_MAP['datos.json'],
  'datos.json': WHITELIST_JSON_MAP['datos.json'],
  'riesgo': WHITELIST_JSON_MAP['datos.json'],
  '/vehiculos/vehiculos.json': WHITELIST_JSON_MAP['vehiculos.json'],
  'vehiculos/vehiculos.json': WHITELIST_JSON_MAP['vehiculos.json'],
  'vehiculos.json': WHITELIST_JSON_MAP['vehiculos.json'],
  'vehiculos': WHITELIST_JSON_MAP['vehiculos.json']
};

function resolveWhitelistedJsonPath(rawPath) {
  const candidate = String(rawPath || '').trim();
  if (!candidate || candidate.includes('..') || candidate.includes('\\')) return null;
  return RAW_JSON_ALLOWLIST[candidate] || null;
}

app.get('/api/raw-json', requireAuth, requireOperator, requireDatabaseAccess, (req, res) => {
  const targetFile = resolveWhitelistedJsonPath(req.query.path);
  if (!targetFile) {
    return res.status(403).json({ error: 'Ruta JSON no permitida o fuera de la lista blanca institucional.' });
  }
  const data = readJsonFile(targetFile);
  if (data === null) {
    return res.status(404).json({ error: 'Archivo JSON no encontrado.' });
  }
  const hash = computeFileHash(targetFile);
  if (hash) res.setHeader('ETag', `"${hash}"`);
  res.json(data);
});

app.post('/api/raw-json', requireAuth, requireOperator, requireDatabaseAccess, (req, res) => {
  const { path: reqPath, data } = req.body || {};
  const targetFile = resolveWhitelistedJsonPath(reqPath);
  if (!targetFile) {
    return res.status(403).json({ error: 'Ruta JSON no permitida o fuera de la lista blanca institucional.' });
  }
  if (typeof data !== 'object' || data === null) {
    return res.status(400).json({ error: 'El contenido JSON debe ser un objeto o arreglo válido.' });
  }
  try {
    const ifMatch = cleanEtag(req.headers['if-match']);
    const result = atomicWriteJson(targetFile, data, ifMatch || null, req.user.email);
    const matchedDocEntry = Object.entries(PUBLIC_JSON_ROUTE_MODULE_MAP).find(([, mod]) => WHITELIST_JSON_MAP[mod] === targetFile);
    if (matchedDocEntry) {
      const dsId = normalizeDatasetDocId(matchedDocEntry[1]);
      if (dsId) {
        markLocalSyncWrite('datasets', dsId);
        invalidateCloudDataCache(dsId);
      }
    }
    logAudit({
      user: req.user.email,
      userOid: req.user.uid,
      userRole: req.user.role,
      action: 'EDICIÓN DIRECTA JSON',
      module: 'database',
      target: path.basename(targetFile),
      details: `Archivo JSON '${path.basename(targetFile)}' actualizado desde el Editor Directo JSON.`,
      backupCreated: result.backupCreated,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1'
    });
    if (result.newHash) res.setHeader('ETag', `"${result.newHash}"`);
    res.json({ success: true, backupCreated: result.backupCreated, newHash: result.newHash });
  } catch (err) {
    if (err.code === 'CONCURRENCY_CONFLICT') {
      return res.status(409).json({ error: err.message, code: 'CONCURRENCY_CONFLICT' });
    }
    res.status(400).json({ error: err.message });
  }
});

// ========================================================
// 8. SERVICIO DE ARCHIVOS ESTÁTICOS Y PÁGINAS DEL PORTAL
// ========================================================

// Interceptor transparente: si un módulo usa SQL o modo híbrido con SQL, sus rutas JSON públicas
// responden directamente desde MySQL/MariaDB conservando exactamente la estructura esperada.
const PUBLIC_JSON_ROUTE_MODULE_MAP = {
  '/data_portal.json': 'portal',
  '/canales-por-la-integridad/data_directorio.json': 'canales',
  '/directorio/data_acceso.json': 'directorio',
  '/gobierno_en_numeros/data_tableros.json': 'tableros',
  '/riesgo/datos.json': 'riesgo',
  '/vehiculos/vehiculos.json': 'vehiculos'
};

app.get(Object.keys(PUBLIC_JSON_ROUTE_MODULE_MAP), async (req, res, next) => {
  const moduleKey = PUBLIC_JSON_ROUTE_MODULE_MAP[req.path];
  if (!moduleKey) return next();
  try {
    const datasetId = normalizeDatasetDocId(moduleKey);
    if (datasetId && hybridStorage.getModuleSource(moduleKey) !== 'firebase') {
      await reconcileDatasetWithCloud(datasetId).catch(() => {});
    }
    const publicDoc = await hybridStorage.getPublicDocument(moduleKey);
    if (publicDoc !== null) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('X-PIA-Storage-Source', publicDoc.source);
      return res.json(publicDoc.data);
    }
    const portableJsonFile = WHITELIST_JSON_MAP[moduleKey];
    if (IS_EXTERNAL_DATA_DIR && portableJsonFile && fs.existsSync(portableJsonFile)) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('X-PIA-Storage-Source', 'external-data-dir');
      return res.sendFile(portableJsonFile);
    }
    return next();
  } catch (err) {
    console.error(`[HybridStorage] Error sirviendo ${req.path} desde almacenamiento remoto:`, err.message);
    return res.status(503).json({ error: 'Error consultando base de datos para este módulo.' });
  }
});

const sendFreshHtml = (filePath, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.sendFile(filePath);
};

app.get('/manifest.json', (req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.sendFile(path.join(__dirname, 'manifest.json'));
});

app.get('/sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Service-Worker-Allowed', '/');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.sendFile(path.join(__dirname, 'sw.js'));
});

app.get('/offline.html', (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  res.sendFile(path.join(__dirname, 'offline.html'));
});

app.use('/icons', express.static(path.join(__dirname, 'icons'), {
  maxAge: '1d',
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'public, max-age=86400');
  }
}));

app.use('/img', express.static(path.join(__dirname, 'img')));
app.get('/uploads/backgrounds/:filename', async (req, res) => {
  const rawName = String(req.params.filename || '').trim();
  if (!/^[a-zA-Z0-9._-]+\.(?:png|jpe?g|webp)$/i.test(rawName) || rawName.includes('..')) {
    return res.status(400).json({ error: 'Nombre de archivo inválido.' });
  }

  const codePath = path.resolve(UPLOADS_BG_DIR, rawName);
  if (codePath.startsWith(UPLOADS_BG_DIR + path.sep) && fs.existsSync(codePath)) {
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(codePath);
  }

  const dataPath = path.resolve(DATA_UPLOADS_BG_DIR, rawName);
  if (dataPath.startsWith(DATA_UPLOADS_BG_DIR + path.sep) && fs.existsSync(dataPath)) {
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(dataPath);
  }

  if (await isSqlFeatureActive(['pia_ui_media_assets'])) {
    try {
      const asset = await getUiMediaAssetFromSql(rawName);
      if (asset && asset.buffer) {
        res.setHeader('Content-Type', asset.mimeType || 'image/png');
        res.setHeader('Cache-Control', 'no-cache');
        return res.send(asset.buffer);
      }
    } catch (_) {}
  }

  return res.status(404).json({ error: 'Imagen no encontrada.' });
});
app.use('/uploads', express.static(UPLOADS_DIR));

let plateVisionAIInstance = null;
function getPlateVisionAI() {
  if (!plateVisionAIInstance && process.env.GEMINI_API_KEY) {
    plateVisionAIInstance = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
    });
  }
  return plateVisionAIInstance;
}

function normalizeGuatemalanPlateCodeServer(raw) {
  const clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) return '';
  const mStd = clean.match(/^([A-Z]{1,3})(\d{3})([A-Z]{3})$/);
  if (mStd) return `${mStd[1]}-${mStd[2]}${mStd[3]}`;
  const mLegacy = clean.match(/^([A-Z]{1,3})(\d{3,6})$/);
  if (mLegacy) return `${mLegacy[1]}-${mLegacy[2]}`;
  return '';
}

app.post('/api/vehiculos/recognize-plate', async (req, res) => {
  const { imageDataUrl, plateFormatHint } = req.body || {};
  if (typeof imageDataUrl !== 'string' || !imageDataUrl.trim()) {
    return res.status(400).json({ ok: false, error: 'Se requiere la imagen codificada en Base64 (imageDataUrl).' });
  }
  const match = imageDataUrl.trim().match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    return res.status(400).json({ ok: false, error: 'Formato de imagen inválido. Solo se admiten JPEG, PNG o WebP en Data URL.' });
  }
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const base64Data = match[2].replace(/\s+/g, '');
  if (base64Data.length > 5600000) {
    return res.status(400).json({ ok: false, error: 'La imagen excede el tamaño máximo permitido (4 MB).' });
  }

  const ai = getPlateVisionAI();
  if (!ai) {
    return res.status(503).json({
      ok: false,
      fallbackLocal: true,
      reason: 'unconfigured',
      error: 'Servicio de visión en la nube no configurado en este entorno.'
    });
  }

  const formatHint = plateFormatHint === 'moto'
    ? 'El usuario encuadró una placa compacta o de motocicleta guatemalteca (ej. M-123ABC).'
    : 'El usuario encuadró una placa rectangular estándar de vehículo guatemalteco 2:1 (ej. O-123ABC, P-456DEF, TC-901STU).';

  try {
    const interactionPromise = ai.interactions.create({
      model: 'gemini-4-hydrogen',
      store: false,
      system_instruction: [
        'Eres un lector especializado en placas de circulación de la República de Guatemala (SAT).',
        'Extrae únicamente el número de placa vehicular visible en la imagen.',
        'Formatos válidos de Guatemala: 1 a 3 letras de prefijo (O, P, C, A, M, U, T, E, D, G, S, TC, CD, CC, MI, OI, TE, MT, DIS) + 3 dígitos + 3 letras (ej. O-123ABC, P-456DEF, TC-901STU) o formato antiguo prefijo + dígitos (ej. CD-1234).',
        'IGNORA los textos impresos del marco como "GUATEMALA", "CENTRO AMÉRICA", "SAT", años o marcas de vehículos.',
        'Devuelve la placa normalizada con guion después del prefijo (ej. "O-123ABC"). Si no hay una placa legible, indica detected=false y plate="".'
      ].join(' '),
      generation_config: { thinking_level: 'low' },
      input: [
        { type: 'image', mime_type: mimeType, data: base64Data },
        { type: 'text', text: `${formatHint} Identifica exactamente los caracteres de la placa guatemalteca.` }
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            detected: { type: 'boolean', description: 'true si se distingue claramente una placa guatemalteca' },
            plate: { type: 'string', description: 'Placa normalizada con guion, ej. O-123ABC, o cadena vacía' },
            plateType: { type: 'string', description: 'Prefijo de tipo de placa (O, P, C, A, M, TC, etc.)' },
            confidence: { type: 'number', description: 'Confianza estimada entre 0 y 1' }
          },
          required: ['detected', 'plate', 'plateType', 'confidence']
        }
      }
    });

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Tiempo de espera agotado al analizar la placa.')), 6500)
    );
    const interaction = await Promise.race([interactionPromise, timeoutPromise]);
    const rawJson = String(interaction.output_text || '{}').trim();
    const parsed = JSON.parse(rawJson);
    const normalized = normalizeGuatemalanPlateCodeServer(parsed.plate);
    if (parsed.detected && normalized) {
      return res.json({
        ok: true,
        engine: 'gemini-vision',
        plate: normalized,
        plateType: String(parsed.plateType || normalized.split('-')[0] || '').toUpperCase().slice(0, 6),
        confidence: Math.max(0, Math.min(1, Number(parsed.confidence) || 0.85))
      });
    }
    return res.json({
      ok: false,
      engine: 'gemini-vision',
      fallbackLocal: true,
      plate: '',
      confidence: 0
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      fallbackLocal: true,
      reason: 'upstream_error',
      error: err?.message || 'No fue posible consultar el servicio de visión en la nube.'
    });
  }
});

async function serveControlledPortalPage(pageKey, visitPath, filePath, req, res) {
  try {
    await reconcileDatasetWithCloud('pages_visibility').catch(() => {});
    const vis = await getPagesVisibilityAsync();
    if (!vis.pages[pageKey]) {
      return res.redirect(302, '/');
    }
  } catch (_) {
    if (!DEFAULT_PAGES_VISIBILITY[pageKey]) {
      return res.redirect(302, '/');
    }
  }
  recordPageVisit(visitPath, req);
  return sendFreshHtml(filePath, res);
}

app.get(['/vehiculos', '/vehiculos/', '/vehiculos/index.html'], (req, res) =>
  serveControlledPortalPage('vehiculos', '/vehiculos', path.join(__dirname, 'vehiculos', 'index.html'), req, res)
);

app.get(['/directorio', '/directorio/', '/directorio/index.html'], (req, res) =>
  serveControlledPortalPage('directorio', '/directorio', path.join(__dirname, 'directorio', 'index.html'), req, res)
);

app.get(['/canales-por-la-integridad', '/canales-por-la-integridad/', '/canales-por-la-integridad/index.html'], (req, res) =>
  serveControlledPortalPage('canales', '/canales-por-la-integridad', path.join(__dirname, 'canales-por-la-integridad', 'index.html'), req, res)
);

app.get(['/gobierno_en_numeros', '/gobierno_en_numeros/', '/gobierno_en_numeros/index.html'], (req, res) =>
  serveControlledPortalPage('tableros', '/gobierno_en_numeros', path.join(__dirname, 'gobierno_en_numeros', 'index.html'), req, res)
);

app.get(['/riesgo', '/riesgo/', '/riesgo/index.html'], (req, res) =>
  serveControlledPortalPage('riesgo', '/riesgo', path.join(__dirname, 'riesgo', 'index.html'), req, res)
);

app.get('/', (req, res) => {
  recordPageVisit('/', req);
  sendFreshHtml(path.join(__dirname, 'index.html'), res);
});

// Bloquear acceso público HTTP directo a scripts CLI y módulos servidor internos de administración
app.use('/admin/scripts', (req, res) => {
  res.status(403).json({ error: 'Acceso denegado: los scripts administrativos CLI solo pueden ejecutarse desde consola del servidor.' });
});

app.use('/admin/database-manager.js', (req, res) => {
  res.status(403).json({ error: 'Acceso denegado: el módulo servidor database-manager.js solo puede ejecutarse en el backend.' });
});

app.use(express.static(__dirname, {
  setHeaders: (res, pathUrl) => {
    if (pathUrl.endsWith('.html') || pathUrl.endsWith('.js') || pathUrl.endsWith('.json')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
  }
}));

app.get('/admin*', (req, res) => {
  sendFreshHtml(path.join(__dirname, 'admin', 'index.html'), res);
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Ocurrió un error interno en el servidor.' });
});

const httpServer = app.listen(PORT, '0.0.0.0', () => {
  console.log(`[PIA Institutional Backend] Servidor ejecutándose en http://0.0.0.0:${PORT}`);
  console.log(`[Seguridad] Modelo para DOS Operadores Activo con Firebase Auth (Proyecto: ${FIREBASE_PROJECT_ID})`);
  if (FIRESTORE_DATABASE_ID) {
    setTimeout(async () => {
      try {
        for (const id of ALL_TEXT_DOC_IDS) {
          const st = id === 'portal' ? await readPortalTextsStateAsync() : await readModuleTextsStateAsync(id);
          await reconcileTextDocWithCloud(id, st, { force: true }).catch(() => {});
        }
        await reconcileMultilingualWithCloud({ force: true }).catch(() => {});
        for (const dsId of DATA_DOC_IDS) {
          await reconcileDatasetWithCloud(dsId, { force: true }).catch(() => {});
        }
      } catch (_) {}
    }, 250).unref();
  }
});

httpServer.on('error', (err) => {
  console.error(`[PIA Institutional Backend] Error al iniciar el servidor en puerto ${PORT}:`, err.message);
  process.exit(1);
});

const shutdownGracefully = () => {
  httpServer.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 2000).unref();
};

process.on('SIGTERM', shutdownGracefully);
process.on('SIGINT', shutdownGracefully);
