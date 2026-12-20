// tests/rules/auditoria-seguridad.test.mjs
// Pruebas adversarias de firestore.rules (auditoría OWASP A01 «Control de acceso roto», ver
// docs/seguridad/owasp-top10.md). Cada caso es un ataque concreto: anónimo, cuenta registrada sin
// rol (el registro está abierto por diseño), operador inactivo, operador limitado a un módulo que
// intenta escalar, falsificación de la bitácora, enumeración de vehículos y documentos malformados.
//
// No usa las funciones de conversión del panel: los documentos se escriben a mano, tal como los
// mandaría un atacante con la configuración web pública y su propio token.
//
// Dos formas de ejecutarlo:
//   - En la CI, junto con las demás pruebas de reglas: `npm run test:rules` (emuladores nuevos).
//   - Contra los emuladores YA EN MARCHA (npm run emulators), sin tocar los datos de `demo-pia`:
//       npm run test:rules:local
//     Usa el proyecto desechable `demo-auditoria` (PIA_REGLAS_PROYECTO) y le carga firestore.rules.
//
// Además de las llamadas del SDK, hay llamadas REST directas (listar la colección, runQuery,
// documentos de un tamaño cercano al límite) con un token sin firma, que el emulador acepta.

import { before, after, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, collection, collectionGroup, getDocs, query, where,
  limit, orderBy, documentId, serverTimestamp, Timestamp
} from 'firebase/firestore';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PROJECT_ID = process.env.PIA_REGLAS_PROYECTO || 'demo-auditoria';
if (PROJECT_ID === 'demo-pia') {
  // clearFirestore() borraría la semilla de los emuladores de desarrollo.
  throw new Error('Esta suite borra su proyecto en cada caso: use un proyecto desechable, no demo-pia.');
}
const [HOST, PUERTO] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085').split(':');
const BASE_REST = `http://${HOST}:${PUERTO}/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

let env;

const ADMIN = { uid: 'uid_admin', email: 'admin@pia-auditoria.test' };
const DIR_OP = { uid: 'uid_dir', email: 'dir@pia-auditoria.test' };
const CANALES_OP = { uid: 'uid_canales', email: 'canales@pia-auditoria.test' };
const VEH_OP = { uid: 'uid_veh', email: 'veh@pia-auditoria.test' };
const AUDIT_OP = { uid: 'uid_audit', email: 'audit@pia-auditoria.test' };
const INACTIVE = { uid: 'uid_inactivo', email: 'inactivo@pia-auditoria.test' };
const NOROLE = { uid: 'uid_sin_rol', email: 'atacante@pia-auditoria.test' };

const ts = (data) => ({ ...data, updatedAt: serverTimestamp() });
const db = (u) => (u ? env.authenticatedContext(u.uid, { email: u.email }).firestore() : env.unauthenticatedContext().firestore());

// --- documentos válidos escritos a mano (forma exigida por firestore.rules) -------------------------

function rol(uid, email, role, modules, status = 'active', idx = 1) {
  return {
    docId: uid, email, display_name: `Usuario ${idx}`, role, modules, status,
    operator_index: idx, updated_at_iso: '2026-12-18T00:00:00.000Z'
  };
}

function directorio(id) {
  return {
    docId: `dir_${id}`, id, nombre_institucion: `Institución ${id}`, siglas: 'IX', sector: 'Ministerios',
    correo: '', telefono: '', direccion: '', horario_atencion: '', solicitud_en_linea: false,
    informacion_publica_oficio: false, sitio_web: '', latitud: 14.6, longitud: -90.5, ultima_actualizacion: ''
  };
}

function vehiculo(plate) {
  return {
    docId: `veh_${plate}`, fk_institucion_doc_id: '', plate, plate_type: 'O', department: 'Ministerio de Prueba',
    tipo_inst: 'Ministerio', brand: 'Toyota', model: 'Hilux', color: 'Blanco', year: 2022,
    authorized_use: 'Oficial', last_update: '2026-01-01'
  };
}

function paquete(key, payload = '[]') {
  return { docId: key, payload, itemCount: 0, schemaVersion: 2 };
}

const hoyIso = () => new Date().toISOString();

function bitacora(u, { role = 'data_operator_2', timestamp = hoyIso(), logId = `log_${Math.random().toString(36).slice(2)}` } = {}) {
  return {
    docId: `audit_${logId}`, log_id: logId, user_oid: u.uid, user_email: u.email, user_role: role,
    action: 'EDITAR', module: 'directorio', target: 'pia_directorio_acceso (FIREBASE)', record_id: '1',
    details: 'prueba', timestamp_iso: timestamp
  };
}

// --- REST con token sin firma (lo que haría un atacante con curl) ----------------------------------

function tokenSinFirma(u) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const ahora = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
    iss: `https://securetoken.google.com/${PROJECT_ID}`, aud: PROJECT_ID, iat: ahora, exp: ahora + 3600,
    auth_time: ahora, sub: u.uid, user_id: u.uid, email: u.email,
    firebase: { sign_in_provider: 'password', identities: {} }
  })}.`;
}

async function rest(metodo, ruta, { usuario = null, cuerpo } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (usuario) headers.Authorization = `Bearer ${tokenSinFirma(usuario)}`;
  const r = await fetch(`${BASE_REST}${ruta}`, { method: metodo, headers, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  return r.status;
}

// ---------------------------------------------------------------------------------------------------

before(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host: HOST, port: Number(PUERTO), rules: fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8') }
  });
});

after(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const d = c.firestore();
    const roles = [
      rol(ADMIN.uid, ADMIN.email, 'admin', [], 'active', 1),
      rol(DIR_OP.uid, DIR_OP.email, 'data_operator', ['directorio'], 'active', 2),
      rol(CANALES_OP.uid, CANALES_OP.email, 'data_operator', ['canales'], 'active', 3),
      rol(VEH_OP.uid, VEH_OP.email, 'data_operator', ['vehiculos'], 'active', 4),
      rol(AUDIT_OP.uid, AUDIT_OP.email, 'data_operator', ['audit'], 'active', 5),
      rol(INACTIVE.uid, INACTIVE.email, 'admin', [], 'inactive', 6)
    ];
    for (const r of roles) await setDoc(doc(d, 'pia_users_roles', r.docId), ts(r));
    await setDoc(doc(d, 'published_data', 'canales'), ts(paquete('canales', '[{"id":1}]')));
    await setDoc(doc(d, 'published_data', 'ui_config'), ts(paquete('ui_config', '{}')));
    await setDoc(doc(d, 'pia_vehiculos', 'veh_O-123ABC'), ts(vehiculo('O-123ABC')));
    await setDoc(doc(d, 'pia_vehiculos', 'veh_O-124ABC'), ts(vehiculo('O-124ABC')));
    await setDoc(doc(d, 'pia_directorio_acceso', 'dir_1'), ts(directorio(1)));
    const b = bitacora(ADMIN, { role: 'admin', logId: 'log_existente' });
    await setDoc(doc(d, 'pia_audit_logs', b.docId), ts(b));
  });
});

describe('Anónimo: enumeración y descarga masiva', () => {
  it('no lista pia_vehiculos por ningún camino del SDK (where, in, orderBy, collectionGroup)', async () => {
    const d = db(null);
    await assertFails(getDocs(query(collection(d, 'pia_vehiculos'), where('plate', '==', 'O-123ABC'), limit(1))));
    await assertFails(getDocs(query(collection(d, 'pia_vehiculos'), where(documentId(), 'in', ['veh_O-123ABC', 'veh_O-124ABC']))));
    await assertFails(getDocs(query(collection(d, 'pia_vehiculos'), orderBy('plate'), limit(1))));
    await assertFails(getDocs(query(collectionGroup(d, 'pia_vehiculos'), limit(1))));
    await assertFails(getDocs(query(collectionGroup(d, 'published_data'), limit(1))));
  });

  it('no lista por REST (listDocuments ni runQuery)', async () => {
    assert.equal(await rest('GET', '/pia_vehiculos?pageSize=1'), 403);
    assert.equal(await rest('GET', '/published_data?pageSize=1'), 403);
    assert.equal(await rest('POST', ':runQuery', {
      cuerpo: { structuredQuery: { from: [{ collectionId: 'pia_vehiculos', allDescendants: true }], limit: 1 } }
    }), 403);
  });

  it('lee un vehículo solo por ID exacto; los ID inválidos se niegan', async () => {
    const d = db(null);
    await assertSucceeds(getDoc(doc(d, 'pia_vehiculos', 'veh_O-123ABC')));
    await assertFails(getDoc(doc(d, 'pia_vehiculos', 'veh_O 123ABC')));
    await assertFails(getDoc(doc(d, 'pia_vehiculos', `veh_${'A'.repeat(200)}`)));
  });

  it('no lee ni escribe subcolecciones colgadas de documentos públicos', async () => {
    const d = db(null);
    await assertFails(getDoc(doc(d, 'pia_vehiculos', 'veh_O-123ABC', 'historial', 'x')));
    await assertFails(setDoc(doc(d, 'published_data', 'canales', 'extra', 'x'), { a: 1 }));
  });

  it('no lee roles ni bitácora; no escribe nada', async () => {
    const d = db(null);
    await assertFails(getDoc(doc(d, 'pia_users_roles', ADMIN.uid)));
    await assertFails(getDoc(doc(d, 'pia_audit_logs', 'audit_log_existente')));
    await assertFails(setDoc(doc(d, 'pia_vehiculos', 'veh_P-999ZZZ'), ts(vehiculo('P-999ZZZ'))));
    await assertFails(setDoc(doc(d, 'published_data', 'canales'), ts(paquete('canales'))));
  });
});

describe('Cuenta registrada sin documento de roles (registro abierto)', () => {
  it('no puede crearse su propio rol ni el de otro', async () => {
    const d = db(NOROLE);
    await assertFails(setDoc(doc(d, 'pia_users_roles', NOROLE.uid), ts(rol(NOROLE.uid, NOROLE.email, 'admin', []))));
    await assertFails(setDoc(doc(d, 'pia_users_roles', 'uid_x'), ts(rol('uid_x', 'x@x.test', 'data_operator', ['vehiculos']))));
  });

  it('no publica paquetes, no escribe en la bitácora, no lista nada', async () => {
    const d = db(NOROLE);
    await assertFails(setDoc(doc(d, 'published_data', 'canales'), ts(paquete('canales'))));
    const b = bitacora(NOROLE);
    await assertFails(setDoc(doc(d, 'pia_audit_logs', b.docId), ts(b)));
    await assertFails(getDocs(query(collection(d, 'pia_users_roles'), limit(10))));
    await assertFails(getDocs(query(collection(d, 'pia_audit_logs'), limit(10))));
    await assertFails(getDocs(query(collection(d, 'pia_vehiculos'), limit(10))));
  });

  it('por REST tampoco (token propio, sin rol)', async () => {
    assert.equal(await rest('GET', '/pia_users_roles?pageSize=5', { usuario: NOROLE }), 403);
    assert.equal(await rest('GET', `/pia_users_roles/${ADMIN.uid}`, { usuario: NOROLE }), 403);
  });
});

describe('Operador inactivo', () => {
  it('pierde todo, incluida la bitácora', async () => {
    const d = db(INACTIVE);
    await assertFails(setDoc(doc(d, 'pia_directorio_acceso', 'dir_2'), ts(directorio(2))));
    await assertFails(getDocs(query(collection(d, 'pia_audit_logs'), limit(10))));
    const b = bitacora(INACTIVE, { role: 'admin' });
    await assertFails(setDoc(doc(d, 'pia_audit_logs', b.docId), ts(b)));
    // No puede reactivarse a sí mismo (ya no es admin activo).
    await assertFails(setDoc(doc(d, 'pia_users_roles', INACTIVE.uid), ts(rol(INACTIVE.uid, INACTIVE.email, 'admin', [], 'active', 6))));
  });
});

describe('Operador de un módulo que intenta escalar', () => {
  it('no cambia su rol, módulos ni estado; no crea ni borra roles', async () => {
    const d = db(DIR_OP);
    const ref = doc(d, 'pia_users_roles', DIR_OP.uid);
    await assertFails(setDoc(ref, ts(rol(DIR_OP.uid, DIR_OP.email, 'data_operator', ['directorio', 'vehiculos'], 'active', 2))));
    await assertFails(setDoc(ref, ts(rol(DIR_OP.uid, DIR_OP.email, 'data_operator', [], 'active', 2))));
    await assertFails(updateDoc(ref, { modules: [], updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(ref));
    await assertFails(setDoc(doc(d, 'pia_users_roles', 'uid_complice'), ts(rol('uid_complice', 'c@x.test', 'admin', []))));
    await assertFails(getDoc(doc(d, 'pia_users_roles', ADMIN.uid)));
  });

  it('no escribe ni lista otros módulos', async () => {
    const d = db(DIR_OP);
    await assertFails(setDoc(doc(d, 'pia_vehiculos', 'veh_P-456DEF'), ts(vehiculo('P-456DEF'))));
    await assertFails(deleteDoc(doc(d, 'pia_vehiculos', 'veh_O-123ABC')));
    await assertFails(getDocs(query(collection(d, 'pia_canales_integridad'), limit(10))));
    await assertFails(setDoc(doc(d, 'published_data', 'canales'), ts(paquete('canales', '[{"x":"inyectado"}]'))));
    await assertFails(setDoc(doc(d, 'published_data', 'vehiculos_instituciones'), ts(paquete('vehiculos_instituciones'))));
  });

  it('no lee la bitácora sin el módulo audit; el operador de audit sí', async () => {
    await assertFails(getDocs(query(collection(db(DIR_OP), 'pia_audit_logs'), limit(10))));
    await assertSucceeds(getDocs(query(collection(db(AUDIT_OP), 'pia_audit_logs'), limit(10))));
  });

  it('ui_config es compartido: cualquier módulo con KPIs puede regenerarlo (riesgo residual documentado)', async () => {
    // Comportamiento ACTUAL, aceptado y documentado (hallazgo A01-04): el paquete ui_config reúne los
    // KPI, fondos e imágenes de todos los módulos, así que el operador de directorio puede reescribirlo
    // entero. Si se divide el paquete por módulo, este caso debe pasar a assertFails.
    await assertSucceeds(setDoc(doc(db(DIR_OP), 'published_data', 'ui_config'), ts(paquete('ui_config', '{}'))));
  });

  it('límite de lista: más de 500 o sin límite se niega', async () => {
    const d = db(DIR_OP);
    await assertSucceeds(getDocs(query(collection(d, 'pia_directorio_acceso'), limit(500))));
    await assertFails(getDocs(query(collection(d, 'pia_directorio_acceso'), limit(501))));
    await assertFails(getDocs(collection(d, 'pia_directorio_acceso')));
  });
});

describe('Forma de los documentos (campos extra, tipos, tamaños, IDs)', () => {
  it('directorio: campo extra, tipo cambiado, texto largo, docId distinto o updatedAt del cliente se niegan', async () => {
    const d = db(DIR_OP);
    const ref = doc(d, 'pia_directorio_acceso', 'dir_2');
    await assertSucceeds(setDoc(ref, ts(directorio(2))));
    await assertFails(setDoc(ref, ts({ ...directorio(2), admin: true })));
    await assertFails(setDoc(ref, ts({ ...directorio(2), id: '2' })));
    await assertFails(setDoc(ref, ts({ ...directorio(2), nombre_institucion: 'x'.repeat(301) })));
    await assertFails(setDoc(ref, ts({ ...directorio(2), docId: 'dir_3' })));
    await assertFails(setDoc(ref, { ...directorio(2), updatedAt: Timestamp.fromMillis(0) }));
    await assertFails(setDoc(doc(d, 'pia_directorio_acceso', 'dir_ñ'), ts({ ...directorio(2), docId: 'dir_ñ' })));
  });

  it('vehículos: chasis, motor u otros campos internos no se pueden guardar', async () => {
    const d = db(VEH_OP);
    const ref = doc(d, 'pia_vehiculos', 'veh_P-456DEF');
    await assertSucceeds(setDoc(ref, ts(vehiculo('P-456DEF'))));
    await assertFails(setDoc(ref, ts({ ...vehiculo('P-456DEF'), chasis: 'ABC123' })));
    await assertFails(setDoc(ref, ts({ ...vehiculo('P-456DEF'), motor: 'XYZ' })));
    await assertFails(setDoc(ref, ts({ ...vehiculo('P-456DEF'), responsable: 'Nombre Apellido' })));
    await assertFails(setDoc(doc(d, 'pia_vehiculos', 'veh_p-456def'), ts({ ...vehiculo('p-456def') })));
  });

  it('paquetes: campo extra, versión distinta, docId cambiado o carga vacía se niegan', async () => {
    const d = db(CANALES_OP);
    const ref = doc(d, 'published_data', 'canales');
    await assertSucceeds(setDoc(ref, ts(paquete('canales'))));
    await assertFails(setDoc(ref, ts({ ...paquete('canales'), extra: 1 })));
    await assertFails(setDoc(ref, ts({ ...paquete('canales'), schemaVersion: 3 })));
    await assertFails(setDoc(ref, ts({ ...paquete('canales'), docId: 'directorio' })));
    await assertFails(setDoc(ref, ts({ ...paquete('canales'), payload: '' })));
    await assertFails(setDoc(ref, ts({ ...paquete('canales'), payload: { a: 1 } })));
    await assertFails(deleteDoc(ref));
  });

  it('riesgo: el nombre de la institución exige al menos 3 caracteres sin contar espacios (como el panel)', async () => {
    const op = { uid: 'uid_riesgo', email: 'riesgo@pia-auditoria.test' };
    const ciclo = { docId: 'ciclo_2099', anio: '2099', estado_recoleccion: 'no_iniciado', fecha_actualizacion: '', ribbon_stats: [] };
    const institucion = (nombre) => ({
      docId: 'riesgo_2099_1', fk_ciclo_doc_id: 'ciclo_2099', id: 1, anio: '2099', siglas: '', nombre, sector: 'Ministerios',
      estado: 'cumple', nivel: 'Básico', check_identificacion: false, check_analisis: false, check_presentacion: false,
      buenas_practicas: false, verificacion_cgc: '', fecha_actualizacion: '2099-01-01'
    });
    await env.withSecurityRulesDisabled(async (c) => {
      const d = c.firestore();
      await setDoc(doc(d, 'pia_users_roles', op.uid), ts(rol(op.uid, op.email, 'data_operator', ['riesgo'], 'active', 7)));
      await setDoc(doc(d, 'pia_riesgo_ciclos', ciclo.docId), ts(ciclo));
    });
    const ref = doc(db(op), 'pia_riesgo_instituciones', 'riesgo_2099_1');
    await assertFails(setDoc(ref, ts(institucion('x'))));
    await assertFails(setDoc(ref, ts(institucion('ab'))));
    await assertFails(setDoc(ref, ts(institucion('   ab   '))));
    await assertSucceeds(setDoc(ref, ts(institucion('Ministerio de Prueba'))));
    // Tampoco se puede acortar al editar.
    await assertFails(setDoc(ref, ts(institucion('  '))));
  });

  it('documento de casi 1 MiB por REST: el paquete se limita a 900,000 caracteres', async () => {
    const grande = 'x'.repeat(900_001);
    const status = await rest('PATCH', '/published_data/canales', {
      usuario: CANALES_OP,
      cuerpo: { fields: { docId: { stringValue: 'canales' }, payload: { stringValue: grande }, itemCount: { integerValue: '0' }, schemaVersion: { integerValue: '2' }, updatedAt: { timestampValue: new Date().toISOString() } } }
    });
    assert.equal(status, 403);
  });
});

describe('Roles: el administrador', () => {
  it('no guarda campos extra ni roles inventados', async () => {
    const d = db(ADMIN);
    await assertFails(setDoc(doc(d, 'pia_users_roles', 'uid_n'), ts({ ...rol('uid_n', 'n@x.test', 'data_operator', []), superuser: true })));
    await assertFails(setDoc(doc(d, 'pia_users_roles', 'uid_n'), ts(rol('uid_n', 'n@x.test', 'owner', []))));
    await assertFails(setDoc(doc(d, 'pia_users_roles', 'uid_n'), ts({ ...rol('uid_n', 'n@x.test', 'data_operator', []), modules: 'todos' })));
    await assertSucceeds(setDoc(doc(d, 'pia_users_roles', 'uid_n'), ts(rol('uid_n', 'n@x.test', 'data_operator', ['riesgo']))));
  });
});

describe('Bitácora: integridad', () => {
  it('nadie la edita ni la borra, ni el administrador', async () => {
    const d = db(ADMIN);
    await assertFails(updateDoc(doc(d, 'pia_audit_logs', 'audit_log_existente'), { details: 'borrado', updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(doc(d, 'pia_audit_logs', 'audit_log_existente')));
    // Reescribir un ID existente con set() es una actualización: también se niega.
    await assertFails(setDoc(doc(d, 'pia_audit_logs', 'audit_log_existente'), ts(bitacora(ADMIN, { role: 'admin', logId: 'log_existente' }))));
  });

  it('el autor declarado es el del token (uid y correo)', async () => {
    const d = db(DIR_OP);
    const ajeno = { ...bitacora(DIR_OP), user_oid: ADMIN.uid };
    await assertFails(setDoc(doc(d, 'pia_audit_logs', ajeno.docId), ts(ajeno)));
    const otroCorreo = { ...bitacora(DIR_OP), user_email: ADMIN.email };
    await assertFails(setDoc(doc(d, 'pia_audit_logs', otroCorreo.docId), ts(otroCorreo)));
  });

  it('un operador no puede firmar como administrador (user_role debe ser su rol real)', async () => {
    const d = db(DIR_OP);
    const ok = bitacora(DIR_OP, { role: 'data_operator_2' });
    await assertSucceeds(setDoc(doc(d, 'pia_audit_logs', ok.docId), ts(ok)));
    const falso = bitacora(DIR_OP, { role: 'admin' });
    await assertFails(setDoc(doc(d, 'pia_audit_logs', falso.docId), ts(falso)));
    const raro = bitacora(DIR_OP, { role: 'superusuario' });
    await assertFails(setDoc(doc(d, 'pia_audit_logs', raro.docId), ts(raro)));
    // Y el administrador firma como admin.
    const adm = bitacora(ADMIN, { role: 'data_operator_1' });
    await assertFails(setDoc(doc(db(ADMIN), 'pia_audit_logs', adm.docId), ts(adm)));
  });

  it('timestamp_iso no se puede antedatar ni posdatar (la bitácora se ordena por ese campo)', async () => {
    const d = db(DIR_OP);
    const futuro = bitacora(DIR_OP, { timestamp: '9999-12-31T23:59:59.999Z' });
    await assertFails(setDoc(doc(d, 'pia_audit_logs', futuro.docId), ts(futuro)));
    const pasado = bitacora(DIR_OP, { timestamp: '2020-01-01T00:00:00.000Z' });
    await assertFails(setDoc(doc(d, 'pia_audit_logs', pasado.docId), ts(pasado)));
    const basura = bitacora(DIR_OP, { timestamp: 'mañana' });
    await assertFails(setDoc(doc(d, 'pia_audit_logs', basura.docId), ts(basura)));
    const ahora = bitacora(DIR_OP, { timestamp: hoyIso() });
    await assertSucceeds(setDoc(doc(d, 'pia_audit_logs', ahora.docId), ts(ahora)));
  });
});
