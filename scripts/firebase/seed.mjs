// scripts/firebase/seed.mjs
// Carga inicial de Firestore (colecciones relacionales pia_* + paquetes públicos published_data)
// a partir de los archivos JSON de scripts/firebase/datos-iniciales/, y crea la primera cuenta de administración
// (usuario de Firebase Authentication + documento pia_users_roles/{uid}).
//
// SEGURIDAD: por defecto solo corre contra los EMULADORES. Se niega a correr si no están
// definidas FIRESTORE_EMULATOR_HOST y FIREBASE_AUTH_EMULATOR_HOST, salvo que se pase
// explícitamente el par `--project <id> --produccion`.
//
// Uso:
//   npm run seed                      (emuladores; las variables las pone el script de npm)
//   npm run seed -- --reset           (vacía Firestore y Auth del emulador antes de cargar)
//   node scripts/firebase/seed.mjs --project <id> --produccion   (proyecto real; credenciales ADC)
//
// Es idempotente: volver a correrlo sobrescribe los mismos documentos.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import * as model from '../../js/firebase/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const HERE = path.join(ROOT, 'scripts', 'firebase');
const CONFIG_PATH = path.join(HERE, 'seed.config.json');
const EXAMPLE_PATH = path.join(HERE, 'seed.config.example.json');
const DATOS = path.join(HERE, 'datos-iniciales');

// ----------------------------------------------------------------------------
// Argumentos y modo de ejecución
// ----------------------------------------------------------------------------
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null;
};

const firestoreEmu = process.env.FIRESTORE_EMULATOR_HOST || '';
const authEmu = process.env.FIREBASE_AUTH_EMULATOR_HOST || '';
const produccion = flag('--produccion');
const projectArg = option('--project');
const reset = flag('--reset');

function fail(msg) {
  console.error(`\n[seed] ERROR: ${msg}\n`);
  process.exit(1);
}

let mode;
let projectId;
if (produccion) {
  if (!projectArg) fail('--produccion exige también --project <id>.');
  if (firestoreEmu || authEmu) fail('--produccion no se puede combinar con variables de emulador (FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST).');
  if (reset) fail('--reset solo está permitido contra los emuladores.');
  mode = 'produccion';
  projectId = projectArg;
} else {
  if (!firestoreEmu) fail('FIRESTORE_EMULATOR_HOST no está definida. Este script solo escribe en los emuladores (use `npm run seed`), o pase `--project <id> --produccion` a propósito.');
  if (!authEmu) fail('FIREBASE_AUTH_EMULATOR_HOST no está definida: sin ella la cuenta de administración se crearía en Firebase Authentication REAL. Use `npm run seed`.');
  mode = 'emulador';
  projectId = projectArg || process.env.GCLOUD_PROJECT || 'demo-pia';
  if (!projectId.startsWith('demo-')) {
    console.warn(`[seed] Aviso: el proyecto del emulador "${projectId}" no empieza con "demo-".`);
  }
}

// ----------------------------------------------------------------------------
// Configuración de la cuenta de administración
// ----------------------------------------------------------------------------
if (!fs.existsSync(CONFIG_PATH)) {
  if (mode === 'produccion') fail(`Falta ${path.relative(ROOT, CONFIG_PATH)} con la cuenta de administración real.`);
  fs.copyFileSync(EXAMPLE_PATH, CONFIG_PATH);
  console.log(`[seed] Se creó ${path.relative(ROOT, CONFIG_PATH)} a partir del ejemplo (cuenta ficticia de desarrollo).`);
}
const seedConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
const example = JSON.parse(fs.readFileSync(EXAMPLE_PATH, 'utf8'));
const adminEmail = String(seedConfig.adminEmail || '').trim().toLowerCase();
const adminPassword = String(seedConfig.adminPassword || '');
const adminDisplayName = String(seedConfig.adminDisplayName || 'Administración PIA');
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(adminEmail)) fail('adminEmail no es un correo válido en seed.config.json.');
if (adminPassword.length < 8) fail('adminPassword debe tener al menos 8 caracteres.');
if (mode === 'produccion' && (adminPassword === example.adminPassword || adminEmail.endsWith('.test'))) {
  fail('En producción no se permite la cuenta de ejemplo (.test / contraseña de ejemplo).');
}

// ----------------------------------------------------------------------------
// Lectura de los conjuntos JSON iniciales (scripts/firebase/datos-iniciales/)
// ----------------------------------------------------------------------------
function readJson(name, fallback = null) {
  const p = path.join(DATOS, name);
  if (!fs.existsSync(p)) {
    console.warn(`[seed] Aviso: no existe ${path.relative(ROOT, p)}; se omite.`);
    return fallback;
  }
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

const chatbotSettings = readJson('chatbot_settings.json', {}) || {};
chatbotSettings.enabled = false; // Lupita (Gemini) no corre en el plan gratuito: siempre apagada.

const datasets = {
  canales: readJson('canales.json', []),
  directorio: readJson('directorio.json', []),
  tableros: readJson('tableros.json', []),
  riesgo: readJson('riesgo.json', { years: {}, riesgosFrecuentes: [] }),
  vehiculos: readJson('vehiculos-demo.json', { catalogInstituciones: [], vehicles: [] }),
  portal: readJson('portal.json', {}),
  pagesVisibility: readJson('pages_visibility.json', {}),
  canalesSettings: readJson('canales_settings.json', {}),
  uiConfig: readJson('modules_ui_config.json', {}),
  texts: {
    portal: readJson('portal_texts.json', {}),
    directorio: readJson('module_texts_directorio.json', {}),
    tableros: readJson('module_texts_tableros.json', {}),
    canales: readJson('module_texts_canales.json', {}),
    riesgo: readJson('module_texts_riesgo.json', {})
  },
  multilingual: readJson('multilingual_guide.json', {}),
  chatbotKnowledge: readJson('chatbot_knowledge.json', []),
  chatbotSettings
};

const { skipped } = model.dedupeVehiclesByPlate(datasets.vehiculos.vehicles);
const relational = model.datasetsToDocs(datasets);
const bundles = model.buildBundles(datasets);
const parents = relational.filter(d => !model.CHILD_COLLECTIONS.includes(d.collection));
const children = relational.filter(d => model.CHILD_COLLECTIONS.includes(d.collection));

// ----------------------------------------------------------------------------
// Resumen previo
// ----------------------------------------------------------------------------
const counts = {};
for (const d of relational) counts[d.collection] = (counts[d.collection] || 0) + 1;
console.log('\n=== Carga inicial del PIA (Firestore + Authentication) ===');
console.log(`Modo:       ${mode === 'emulador' ? `EMULADOR (Firestore ${firestoreEmu}, Auth ${authEmu})` : 'PRODUCCIÓN (proyecto real)'}`);
console.log(`Proyecto:   ${projectId}   Base de datos: (default)`);
if (reset) console.log('Reinicio:   se BORRARÁN todos los documentos y usuarios del emulador antes de cargar.');
console.log('Se escribirán (sobrescribiendo) estos documentos:');
for (const [col, n] of Object.entries(counts)) console.log(`  ${col.padEnd(40)} ${n}`);
console.log(`  ${'published_data (paquetes públicos)'.padEnd(40)} ${bundles.length}`);
console.log(`  ${'pia_users_roles (administración)'.padEnd(40)} 1`);
console.log(`Cuenta de administración: ${adminEmail} (Firebase Authentication, correo y contraseña)`);
console.log(`Vehículos: ${datasets.vehiculos.vehicles?.length || 0} filas en el JSON -> ${counts[model.COLLECTIONS.vehiculos] || 0} placas únicas` +
  (skipped.length ? `; ${skipped.length} filas sin placa válida se omiten.` : '.'));
console.log('');

// ----------------------------------------------------------------------------
// Conexión
// ----------------------------------------------------------------------------
const app = initializeApp({ projectId });
const db = getFirestore(app);
const auth = getAuth(app);

async function resetEmulators() {
  const fsUrl = `http://${firestoreEmu}/emulator/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents`;
  const authUrl = `http://${authEmu}/emulator/v1/projects/${encodeURIComponent(projectId)}/accounts`;
  for (const [label, url] of [['Firestore', fsUrl], ['Authentication', authUrl]]) {
    const res = await fetch(url, { method: 'DELETE' });
    if (!res.ok) fail(`No se pudo vaciar ${label} del emulador (HTTP ${res.status}).`);
    console.log(`[seed] ${label} del emulador vaciado.`);
  }
}

async function writeDocs(docs, label) {
  const CHUNK = 400;
  for (let i = 0; i < docs.length; i += CHUNK) {
    const batch = db.batch();
    for (const d of docs.slice(i, i + CHUNK)) {
      batch.set(db.collection(d.collection).doc(d.id), { ...d.data, updatedAt: FieldValue.serverTimestamp() });
    }
    await batch.commit();
  }
  console.log(`[seed] ${label}: ${docs.length} documentos.`);
}

async function ensureAdmin() {
  let user;
  try {
    user = await auth.getUserByEmail(adminEmail);
    user = await auth.updateUser(user.uid, { password: adminPassword, displayName: adminDisplayName, disabled: false });
    console.log(`[seed] Usuario de administración existente actualizado (uid ${user.uid}).`);
  } catch (err) {
    if (err?.code !== 'auth/user-not-found') throw err;
    user = await auth.createUser({ email: adminEmail, password: adminPassword, displayName: adminDisplayName, emailVerified: true });
    console.log(`[seed] Usuario de administración creado (uid ${user.uid}).`);
  }
  const roleDoc = model.userRoleToDoc(user.uid, {
    email: adminEmail, displayName: adminDisplayName, role: 'admin', modules: [], status: 'active', operatorIndex: 1
  });
  await writeDocs([roleDoc], 'pia_users_roles');
}

try {
  if (reset) await resetEmulators();
  // Padres primero: las reglas de los hijos verifican exists() sobre el estado previo al lote.
  await writeDocs(parents, 'Colecciones padre');
  await writeDocs(children, 'Colecciones hijas');
  await writeDocs(bundles, 'Paquetes públicos (published_data)');
  await ensureAdmin();
  console.log('\n[seed] Listo.\n');
  process.exit(0);
} catch (err) {
  fail(err?.stack || String(err));
}
