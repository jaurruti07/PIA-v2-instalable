// scripts/firebase/verificar-semilla.mjs
// Guardia de las pruebas contra los emuladores: compara el contenido del emulador de Firestore (y las
// cuentas de prueba del emulador de Authentication) con la carga inicial y termina con código 1
// listando las diferencias. Así un emulador ensuciado por una prueba (datos que no se restauraron)
// falla de inmediato con un mensaje claro, en lugar de romper después las pruebas del sitio público.
//
// Qué compara:
//   - Cada colección que escribe la semilla (datos-iniciales/ convertidos con conjuntosADocs):
//     mismos IDs y mismo contenido, sin contar `updatedAt`.
//   - Los paquetes públicos `published_data/*`: mismo payload (JSON equivalente) e itemCount que
//     paquetesDeConjuntos sobre la semilla.
//   - Vehículos: o bien exactamente las placas de demostración de la semilla, o bien exactamente las
//     placas canónicas de la exportación real (`npm run cargar:vehiculos`); el paquete
//     `vehiculos_instituciones` debe tener los totales que salen de los vehículos que hay.
//   - La visibilidad de la página `vehiculos` puede estar encendida o apagada; las demás no.
//   - Restos de pruebas: cuentas `@pruebas.invalid` (Auth y pia_users_roles), su bitácora, y
//     documentos en colecciones que la semilla deja vacías (p. ej. pia_ui_media_assets, pia_textos_i18n)
//     y paquetes i18n_* (la semilla no publica ediciones de textos).
//
// Uso (las variables del emulador las pone el script de npm):
//   npm run verificar:semilla
//   npm run verificar:semilla -- --vehiculos <ruta/vehiculos_publicos.json>
//   PIA_VEHICULOS_EXPORTACION=<ruta> npm run verificar:semilla
// Sin ruta se aceptan la exportación real ../../salida/vehiculos_publicos.json (desde la raíz del
// repo, fuera de él) y la de prueba tests/fixtures/vehiculos-publicos.fixture.json (la de la CI).
// Solo lee; nunca escribe.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { BUNDLE_KEYS, normalizePlate, vehicleDocId } from '@pia/datos';
import { parseBundleDoc } from '@pia/datos/firebase';
import {
  COLECCIONES, conjuntosADocs, contarVehiculosPorInstitucion, docsAVisibilidad, paqueteADoc, paqueteDeConjuntos
} from '@pia/datos/admin';
import { leerDatosSemilla } from './datos-semilla.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opcion = (n) => {
  const i = args.indexOf(n);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null;
};
// Exportaciones aceptadas para los vehículos cargados con `cargar:vehiculos`, en orden:
//   1. --vehiculos <ruta> o la variable PIA_VEHICULOS_EXPORTACION (si se da, es la única aceptada);
//   2. si no, la exportación real del espacio de trabajo (../../salida/vehiculos_publicos.json, fuera
//      del repositorio) y la exportación de prueba versionada (tests/fixtures/), que es la que carga la
//      CI porque la real no está en el repositorio. Vale la que coincida exactamente con el emulador.
const RUTA_EXPLICITA = opcion('--vehiculos') || process.env.PIA_VEHICULOS_EXPORTACION || '';
const RUTA_REAL = path.resolve(ROOT, '..', '..', 'salida', 'vehiculos_publicos.json');
const RUTA_FIXTURE = path.join(ROOT, 'tests', 'fixtures', 'vehiculos-publicos.fixture.json');
const RUTAS_EXPORTACION = RUTA_EXPLICITA ? [path.resolve(ROOT, RUTA_EXPLICITA)] : [RUTA_REAL, RUTA_FIXTURE];
const DOMINIO_PRUEBAS = '@pruebas.invalid';
const MAX_LISTA = 15;

const firestoreEmu = process.env.FIRESTORE_EMULATOR_HOST || '';
const authEmu = process.env.FIREBASE_AUTH_EMULATOR_HOST || '';
if (!firestoreEmu || !authEmu) {
  console.error('[verificar-semilla] ERROR: faltan FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST. Solo se verifica el emulador (use `npm run verificar:semilla`).');
  process.exit(2);
}
const projectId = process.env.GCLOUD_PROJECT || 'demo-pia';

// ----------------------------------------------------------------------------
// Comparación estable (claves ordenadas; Timestamp de Firestore como texto)
// ----------------------------------------------------------------------------
function canonico(v) {
  if (v === null || v === undefined) return null;
  if (Array.isArray(v)) return v.map(canonico);
  if (typeof v === 'object') {
    if (typeof v.toDate === 'function') return `ts:${v.toDate().toISOString()}`;
    const out = {};
    for (const k of Object.keys(v).sort()) out[k] = canonico(v[k]);
    return out;
  }
  return v;
}
const igual = (a, b) => JSON.stringify(canonico(a)) === JSON.stringify(canonico(b));
const sinUpdatedAt = ({ updatedAt: _u, ...resto }) => resto;

/** Campos de primer nivel que difieren entre dos objetos. */
function camposDistintos(a = {}, b = {}) {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !igual(a[k], b[k])).sort();
}

const diferencias = [];
const avisar = (msg) => diferencias.push(msg);
const lista = (xs) => xs.slice(0, MAX_LISTA).join(', ') + (xs.length > MAX_LISTA ? `, … (${xs.length - MAX_LISTA} más)` : '');

// ----------------------------------------------------------------------------
// Esperado: la semilla
// ----------------------------------------------------------------------------
const datasets = leerDatosSemilla((m) => console.warn(`[verificar-semilla] Aviso: ${m}`));
const esperados = conjuntosADocs(datasets);
const porColeccion = new Map();
for (const d of esperados) {
  if (!porColeccion.has(d.collection)) porColeccion.set(d.collection, new Map());
  porColeccion.get(d.collection).set(d.id, d.data);
}
const COL_VEH = COLECCIONES.vehiculos;
const COL_VIS = COLECCIONES.pagesVisibility;

const app = initializeApp({ projectId }, 'verificar-semilla');
const db = getFirestore(app);
const auth = getAuth(app);

async function leerColeccion(nombre) {
  const snap = await db.collection(nombre).get();
  return new Map(snap.docs.map((d) => [d.id, d.data()]));
}

// ----------------------------------------------------------------------------
// 1. Colecciones de la semilla (salvo pia_vehiculos, que va aparte)
// ----------------------------------------------------------------------------
for (const [col, esperadosCol] of porColeccion) {
  if (col === COL_VEH) continue;
  const actuales = await leerColeccion(col);
  const sobran = [...actuales.keys()].filter((id) => !esperadosCol.has(id)).sort();
  const faltan = [...esperadosCol.keys()].filter((id) => !actuales.has(id)).sort();
  if (sobran.length) avisar(`${col}: ${sobran.length} documento(s) que no están en la semilla: ${lista(sobran)}`);
  if (faltan.length) avisar(`${col}: faltan ${faltan.length} documento(s) de la semilla: ${lista(faltan)}`);
  const cambiados = [];
  for (const [id, esperado] of esperadosCol) {
    if (!actuales.has(id)) continue;
    let actual = sinUpdatedAt(actuales.get(id));
    let esp = esperado;
    // La visibilidad de la página de vehículos puede estar encendida o apagada.
    if (col === COL_VIS && id === 'page_vehiculos') {
      const ignorar = ({ visible: _v, updated_at_iso: _a, updated_by: _b, ...r }) => r;
      actual = ignorar(actual);
      esp = ignorar(esp);
    }
    const campos = camposDistintos(esp, actual);
    if (campos.length) cambiados.push(`${id} [${campos.join(', ')}]`);
  }
  if (cambiados.length) avisar(`${col}: ${cambiados.length} documento(s) distintos de la semilla: ${lista(cambiados)}`);
}

// ----------------------------------------------------------------------------
// 2. Vehículos: demostración de la semilla o flota real exportada
// ----------------------------------------------------------------------------
const vehiculos = await leerColeccion(COL_VEH);
const placasActuales = new Set(vehiculos.keys());
const placasSemilla = new Set(porColeccion.get(COL_VEH)?.keys() ?? []);
let origenVehiculos = '';
if (placasActuales.size === placasSemilla.size && [...placasSemilla].every((id) => placasActuales.has(id))) {
  origenVehiculos = `demostración de la semilla (${placasSemilla.size})`;
  const cambiados = [...placasSemilla].filter((id) => !igual(porColeccion.get(COL_VEH).get(id), sinUpdatedAt(vehiculos.get(id))));
  if (cambiados.length) avisar(`${COL_VEH}: ${cambiados.length} vehículo(s) de demostración distintos de la semilla: ${lista(cambiados)}`);
} else if (RUTAS_EXPORTACION.some((r) => fs.existsSync(r))) {
  // Placas canónicas de cada exportación disponible; se usa la que coincide con el emulador o, si
  // ninguna coincide, la primera disponible (para listar las diferencias frente a ella).
  const candidatas = RUTAS_EXPORTACION.filter((r) => fs.existsSync(r)).map((ruta) => {
    const exp = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    const esperadas = new Set();
    for (const v of exp.vehiculos ?? []) {
      const p = String(v.placa ?? '');
      if (p && normalizePlate(p) === p) esperadas.add(vehicleDocId(p));
    }
    return { ruta, exp, esperadas };
  });
  const coincide = (c) => c.esperadas.size === placasActuales.size && [...c.esperadas].every((id) => placasActuales.has(id));
  const { ruta, exp, esperadas } = candidatas.find(coincide) ?? candidatas[0];
  const tipo = ruta === RUTA_FIXTURE ? 'exportación de prueba' : 'flota real';
  origenVehiculos = `${tipo} (${path.relative(process.cwd(), ruta)}, ${esperadas.size} placas canónicas)`;
  const sobran = [...placasActuales].filter((id) => !esperadas.has(id)).sort();
  const faltan = [...esperadas].filter((id) => !placasActuales.has(id)).sort();
  if (sobran.length) avisar(`${COL_VEH}: ${sobran.length} vehículo(s) que no están en la exportación: ${lista(sobran)}`);
  if (faltan.length) avisar(`${COL_VEH}: faltan ${faltan.length} vehículo(s) de la exportación: ${lista(faltan)}`);
  const generado = String(exp.generado ?? '');
  const otraFecha = [...vehiculos].filter(([id, d]) => esperadas.has(id) && d.last_update !== generado).map(([id]) => id);
  if (otraFecha.length) avisar(`${COL_VEH}: ${otraFecha.length} vehículo(s) modificados después de la carga (last_update ≠ ${generado}): ${lista(otraFecha)}`);
} else {
  origenVehiculos = 'desconocido';
  avisar(`${COL_VEH}: ${placasActuales.size} vehículos que no coinciden con los de la semilla y no se encontró ninguna exportación (${RUTAS_EXPORTACION.join(', ')}; use --vehiculos <ruta>).`);
}

// ----------------------------------------------------------------------------
// 3. Paquetes públicos
// ----------------------------------------------------------------------------
const paquetes = await leerColeccion('published_data');
const contadores = contarVehiculosPorInstitucion([...vehiculos.values()]);
const visibilidadActual = docsAVisibilidad([...(await leerColeccion(COL_VIS)).values()]);
const sobranPaquetes = [...paquetes.keys()].filter((k) => !BUNDLE_KEYS.includes(k));
if (sobranPaquetes.length) avisar(`published_data: paquetes que la semilla no escribe (restos de pruebas de «Textos e idiomas» si son i18n_*): ${lista(sobranPaquetes)}`);
const resumenPaquetes = [];
for (const clave of BUNDLE_KEYS) {
  const actual = paquetes.get(clave);
  if (!actual) { avisar(`published_data/${clave}: no existe.`); continue; }
  let esperado = paqueteDeConjuntos(clave, { ...datasets, vehicleCounts: contadores });
  if (clave === 'pages_visibility') {
    // El paquete debe reflejar la colección; fuera de `vehiculos`, la colección ya se comparó con la semilla.
    esperado = paqueteADoc(clave, visibilidadActual);
  }
  const payloadActual = parseBundleDoc(actual);
  const payloadEsperado = JSON.parse(esperado.data.payload);
  resumenPaquetes.push(`${clave} ${actual.itemCount}`);
  if (actual.itemCount !== esperado.data.itemCount) {
    avisar(`published_data/${clave}: itemCount ${actual.itemCount}, la semilla da ${esperado.data.itemCount}.`);
  }
  if (!igual(payloadActual, payloadEsperado)) {
    const detalle = Array.isArray(payloadEsperado) && Array.isArray(payloadActual)
      ? ` (${payloadActual.length} elementos; esperados ${payloadEsperado.length})`
      : payloadActual && typeof payloadActual === 'object' && !Array.isArray(payloadActual)
        ? ` (claves distintas: ${camposDistintos(payloadEsperado, payloadActual).join(', ') || '—'})`
        : '';
    avisar(`published_data/${clave}: el payload no coincide con la semilla${detalle}.`);
  }
}

// ----------------------------------------------------------------------------
// 4. Restos de pruebas
// ----------------------------------------------------------------------------
const roles = await leerColeccion(COLECCIONES.usersRoles);
const rolesPrueba = [...roles].filter(([, d]) => String(d.email ?? '').endsWith(DOMINIO_PRUEBAS)).map(([id, d]) => `${id} (${d.email})`);
if (rolesPrueba.length) avisar(`${COLECCIONES.usersRoles}: ${rolesPrueba.length} rol(es) de cuentas de prueba: ${lista(rolesPrueba)}`);

const bitacora = await db.collection(COLECCIONES.auditLogs).get();
const logsPrueba = bitacora.docs.filter((d) => String(d.get('user_email') ?? '').endsWith(DOMINIO_PRUEBAS));
if (logsPrueba.length) avisar(`${COLECCIONES.auditLogs}: ${logsPrueba.length} entrada(s) de cuentas de prueba.`);

// Sellos de bitácora (pia_audit_sellos/{uid}) de cuentas que ya no tienen rol, y marcas de
// publicación pendiente (la semilla publica todo: no debe quedar ninguna).
const sellos = await db.collection('pia_audit_sellos').select().get();
const sellosHuerfanos = sellos.docs.filter((d) => !roles.has(d.id)).map((d) => d.id);
if (sellosHuerfanos.length) avisar(`pia_audit_sellos: ${sellosHuerfanos.length} sello(s) de cuentas sin rol: ${lista(sellosHuerfanos)}`);
const marcasPendientes = (await db.collection('pia_publicacion_pendiente').select().get()).docs.map((d) => d.id);
if (marcasPendientes.length) avisar(`pia_publicacion_pendiente: ${marcasPendientes.length} paquete(s) marcados sin publicar: ${lista(marcasPendientes)}`);

// «Textos e idiomas» (pia_textos_i18n + paquetes i18n_*): la semilla no deja ninguna edición; los
// paquetes i18n_* que queden aparecen arriba como «paquetes desconocidos».
for (const col of [COLECCIONES.uiMediaAssets, COLECCIONES.storageMigrations, 'pia_textos_i18n']) {
  const n = (await db.collection(col).select().get()).size;
  if (n && !porColeccion.has(col)) avisar(`${col}: ${n} documento(s); la semilla no escribe ninguno.`);
}

const usuariosPrueba = [];
let token;
do {
  const pagina = await auth.listUsers(1000, token);
  for (const u of pagina.users) if (String(u.email ?? '').endsWith(DOMINIO_PRUEBAS)) usuariosPrueba.push(u.email);
  token = pagina.pageToken;
} while (token);
if (usuariosPrueba.length) avisar(`Authentication: ${usuariosPrueba.length} cuenta(s) de prueba: ${lista(usuariosPrueba)}`);

// ----------------------------------------------------------------------------
// Resultado
// ----------------------------------------------------------------------------
console.log(`[verificar-semilla] Emulador ${firestoreEmu} (proyecto ${projectId}). Vehículos: ${origenVehiculos}; ` +
  `página de vehículos ${visibilidadActual.pages.vehiculos ? 'visible' : 'oculta'}.`);
console.log(`[verificar-semilla] Paquetes (itemCount): ${resumenPaquetes.join(', ')}.`);
if (diferencias.length) {
  console.error(`\n[verificar-semilla] El emulador NO está como la semilla (${diferencias.length} diferencia(s)):`);
  for (const d of diferencias) console.error(`  - ${d}`);
  console.error('\nSi una prueba dejó restos, corríjala; para volver al estado inicial:\n' +
    '  npm run seed -- --reset && npm run cargar:vehiculos -- ../../salida/vehiculos_publicos.json --reemplazar\n' +
    'o, sin la exportación real (como en la CI), con la exportación de prueba:\n' +
    '  npm run seed -- --reset && npm run cargar:vehiculos -- tests/fixtures/vehiculos-publicos.fixture.json --reemplazar\n');
  process.exit(1);
}
console.log('[verificar-semilla] OK: el emulador coincide con la semilla.');
process.exit(0);
