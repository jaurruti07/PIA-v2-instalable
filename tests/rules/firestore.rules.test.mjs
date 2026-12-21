// tests/rules/firestore.rules.test.mjs
// Pruebas de firestore.rules contra el emulador de Firestore.
// Ejecutar con: npm run test:rules   (arranca los emuladores, corre las pruebas y los apaga)
// Los documentos se arman con las mismas funciones del panel (@pia/datos/admin; node --import tsx).
// o, con los emuladores ya en marcha: npm run test:rules:local (proyecto desechable, no demo-pia).

import { before, after, beforeEach, describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} from '@firebase/rules-unit-testing';
import {
  doc, getDoc, collection, getDocs, query, limit, serverTimestamp
} from 'firebase/firestore';
import { comoAutor, setDoc, updateDoc, deleteDoc } from './apoyo-bitacora.mjs';
import { parseBundleDoc } from '@pia/datos/firebase';
import {
  bitacoraADoc, institucionADocs, paqueteDeConjuntos, registroDirectorioADocs, usuarioADoc, vehiculoADoc
} from '@pia/datos/admin';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// Proyecto del emulador: demo-pia en `npm run test:rules` (emuladores nuevos, vacíos);
// PIA_REGLAS_PROYECTO lo cambia para no borrar la semilla de unos emuladores en marcha.
const PROJECT_ID = process.env.PIA_REGLAS_PROYECTO || 'demo-pia';

let env;

const withTs = (data) => ({ ...data, updatedAt: serverTimestamp() });

const ADMIN = { uid: 'uid_admin', email: 'admin@pia-dev.test' };
const DIR_OP = { uid: 'uid_dir', email: 'dir@pia-dev.test' };
const INACTIVE = { uid: 'uid_inactivo', email: 'inactivo@pia-dev.test' };
const NOROLE = { uid: 'uid_sin_rol', email: 'sinrol@pia-dev.test' };

const sampleDirectorio = registroDirectorioADocs({
  id: 900, nombre_institucion: 'Institución de prueba', siglas: 'IDP', sector: 'Ministerios',
  enlaces_solicitud: ['https://ejemplo.test/solicitud'], enlaces_oficio: []
})[0];

const sampleInst = institucionADocs({ id: 'Ministerio de Prueba', nombre: 'Ministerio de Prueba', siglas: 'MP', sector: 'Ministerios' })[0];

const sampleVehicle = vehiculoADoc({
  plate: 'o-123abc', plateType: 'O', department: 'Ministerio de Prueba', tipoInst: 'Ministerio',
  brand: 'Toyota', model: 'Hilux', color: 'Blanco', year: 2022, authorizedUse: 'Oficial', lastUpdate: '2026-01-01'
}, [sampleInst.data]);

function ctx(user) {
  const u = user;
  return comoAutor(env.authenticatedContext(u.uid, { email: u.email, auth_time: Math.floor(Date.now() / 1000) }).firestore(), { ...u, rol: u.uid === 'uid_admin' ? 'admin' : 'data_operator' });
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8') }
  });
});

after(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    const roles = [
      usuarioADoc(ADMIN.uid, { email: ADMIN.email, displayName: 'Admin', role: 'admin', modules: [], status: 'active', operatorIndex: 1 }),
      usuarioADoc(DIR_OP.uid, { email: DIR_OP.email, displayName: 'Operador directorio', role: 'data_operator', modules: ['directorio'], status: 'active', operatorIndex: 2 }),
      usuarioADoc(INACTIVE.uid, { email: INACTIVE.email, displayName: 'Inactivo', role: 'admin', modules: [], status: 'inactive', operatorIndex: 3 })
    ];
    for (const r of roles) await setDoc(doc(db, r.collection, r.id), withTs(r.data));
    const bundle = paqueteDeConjuntos('canales', { canales: [{ id: 1, institucion: 'X', tipo: 'Ministerios' }] });
    await setDoc(doc(db, 'published_data', bundle.id), withTs(bundle.data));
    await setDoc(doc(db, sampleInst.collection, sampleInst.id), withTs(sampleInst.data));
    await setDoc(doc(db, sampleVehicle.collection, sampleVehicle.id), withTs(sampleVehicle.data));
    await setDoc(doc(db, sampleDirectorio.collection, sampleDirectorio.id), withTs(sampleDirectorio.data));
  });
});

describe('Acceso público (anónimo)', () => {
  it('lee un paquete published_data con get', async () => {
    const db = env.unauthenticatedContext().firestore();
    const snap = await assertSucceeds(getDoc(doc(db, 'published_data', 'canales')));
    const payload = parseBundleDoc(snap.data());
    if (!Array.isArray(payload) || payload.length !== 1) throw new Error('payload inesperado');
  });

  it('no puede listar published_data ni leer claves fuera de la lista', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDocs(query(collection(db, 'published_data'), limit(10))));
    await assertFails(getDoc(doc(db, 'published_data', 'secreto')));
  });

  it('no puede escribir un paquete', async () => {
    const db = env.unauthenticatedContext().firestore();
    const b = paqueteDeConjuntos('canales', { canales: [] });
    await assertFails(setDoc(doc(db, 'published_data', 'canales'), withTs(b.data)));
  });

  it('lee un vehículo por ID (placa exacta)', async () => {
    const db = env.unauthenticatedContext().firestore();
    const snap = await assertSucceeds(getDoc(doc(db, 'pia_vehiculos', 'veh_O-123ABC')));
    if (snap.data().plate !== 'O-123ABC') throw new Error('placa inesperada');
  });

  it('no puede listar pia_vehiculos (descarga masiva)', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDocs(query(collection(db, 'pia_vehiculos'), limit(10))));
    await assertFails(getDocs(collection(db, 'pia_vehiculos')));
  });

  it('no puede leer ninguna otra colección pia_*', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'pia_directorio_acceso', sampleDirectorio.id)));
    await assertFails(getDocs(query(collection(db, 'pia_directorio_acceso'), limit(10))));
    await assertFails(getDoc(doc(db, 'pia_vehiculos_instituciones', sampleInst.id)));
    await assertFails(getDoc(doc(db, 'pia_users_roles', ADMIN.uid)));
  });
});

describe('Usuarios autenticados y roles', () => {
  it('un usuario sin documento de roles no puede escribir', async () => {
    const db = ctx(NOROLE);
    const d = registroDirectorioADocs({ id: 901, nombre_institucion: 'Otra', sector: 'Ministerios' })[0];
    await assertFails(setDoc(doc(db, d.collection, d.id), withTs(d.data)));
    await assertFails(getDocs(query(collection(db, 'pia_directorio_acceso'), limit(10))));
  });

  it('operador de directorio escribe un documento válido de directorio', async () => {
    const db = ctx(DIR_OP);
    const d = registroDirectorioADocs({ id: 902, nombre_institucion: 'Nueva', sector: 'Secretaría X' })[0];
    await assertSucceeds(setDoc(doc(db, d.collection, d.id), withTs(d.data)));
    await assertSucceeds(getDocs(query(collection(db, 'pia_directorio_acceso'), limit(100))));
  });

  it('operador de directorio no puede listar sin límite', async () => {
    const db = ctx(DIR_OP);
    await assertFails(getDocs(collection(db, 'pia_directorio_acceso')));
  });

  it('operador de directorio publica el paquete directorio pero no el de canales', async () => {
    const db = ctx(DIR_OP);
    const ok = paqueteDeConjuntos('directorio', { directorio: [] });
    const no = paqueteDeConjuntos('canales', { canales: [] });
    await assertSucceeds(setDoc(doc(db, 'published_data', ok.id), withTs(ok.data)));
    await assertFails(setDoc(doc(db, 'published_data', no.id), withTs(no.data)));
  });

  it('operador de directorio es rechazado en vehiculos', async () => {
    const db = ctx(DIR_OP);
    const v = vehiculoADoc({ plate: 'P-456DEF', department: 'Ministerio de Prueba', year: 2020 }, [sampleInst.data]);
    await assertFails(setDoc(doc(db, v.collection, v.id), withTs(v.data)));
    await assertFails(getDocs(query(collection(db, 'pia_vehiculos'), limit(10))));
  });

  it('un operador inactivo es rechazado', async () => {
    const db = ctx(INACTIVE);
    const d = registroDirectorioADocs({ id: 903, nombre_institucion: 'Otra', sector: 'Ministerios' })[0];
    await assertFails(setDoc(doc(db, d.collection, d.id), withTs(d.data)));
    await assertFails(getDocs(query(collection(db, 'pia_users_roles'), limit(10))));
  });

  it('nadie crea roles desde el navegador (las cuentas las crea el servidor); el admin lista, un operador no', async () => {
    const r = usuarioADoc('uid_nuevo', { email: 'nuevo@pia-dev.test', displayName: 'Nuevo', role: 'data_operator', modules: ['riesgo'], status: 'active', operatorIndex: 4 });
    await assertFails(setDoc(doc(ctx(ADMIN), r.collection, r.id), withTs(r.data)));
    await assertFails(setDoc(doc(ctx(DIR_OP), r.collection, 'uid_otro'), withTs({ ...r.data, docId: 'uid_otro' })));
    await assertSucceeds(getDocs(query(collection(ctx(ADMIN), 'pia_users_roles'), limit(50))));
    await assertFails(getDocs(query(collection(ctx(DIR_OP), 'pia_users_roles'), limit(50))));
  });

  it('un operador no puede ascenderse a sí mismo', async () => {
    const db = ctx(DIR_OP);
    const r = usuarioADoc(DIR_OP.uid, { email: DIR_OP.email, displayName: 'Yo', role: 'admin', modules: [], status: 'active', operatorIndex: 2 });
    await assertFails(setDoc(doc(db, r.collection, r.id), withTs(r.data)));
  });

  it('admin no puede desactivarse, degradarse ni borrarse a sí mismo', async () => {
    const db = ctx(ADMIN);
    const base = usuarioADoc(ADMIN.uid, { email: ADMIN.email, displayName: 'Admin', role: 'admin', modules: [], status: 'active', operatorIndex: 1 });
    await assertSucceeds(setDoc(doc(db, base.collection, base.id), withTs({ ...base.data, display_name: 'Admin renombrado' })));
    await assertFails(setDoc(doc(db, base.collection, base.id), withTs({ ...base.data, status: 'inactive' })));
    await assertFails(setDoc(doc(db, base.collection, base.id), withTs({ ...base.data, role: 'data_operator' })));
    await assertFails(deleteDoc(doc(db, base.collection, base.id)));
  });

  it('cada usuario lee solo su propio documento de roles', async () => {
    await assertSucceeds(getDoc(doc(ctx(DIR_OP), 'pia_users_roles', DIR_OP.uid)));
    await assertFails(getDoc(doc(ctx(DIR_OP), 'pia_users_roles', ADMIN.uid)));
    await assertSucceeds(getDoc(doc(ctx(NOROLE), 'pia_users_roles', NOROLE.uid)));
    await assertSucceeds(getDoc(doc(ctx(ADMIN), 'pia_users_roles', DIR_OP.uid)));
  });
});

describe('Bitácora de auditoría', () => {
  it('crear exige que user_email y user_oid sean los del usuario autenticado', async () => {
    const db = ctx(DIR_OP);
    const ok = bitacoraADoc({ uid: DIR_OP.uid, email: DIR_OP.email, role: 'data_operator_2', action: 'EXPORTACIÓN', module: 'directorio', logId: 'log_ok' });
    await assertSucceeds(setDoc(doc(db, ok.collection, ok.id), withTs(ok.data)));
    const otroCorreo = bitacoraADoc({ uid: DIR_OP.uid, email: ADMIN.email, role: 'admin', action: 'EDITAR', module: 'directorio', logId: 'log_falso1' });
    await assertFails(setDoc(doc(db, otroCorreo.collection, otroCorreo.id), withTs(otroCorreo.data)));
    const otroUid = bitacoraADoc({ uid: ADMIN.uid, email: DIR_OP.email, role: 'admin', action: 'EDITAR', module: 'directorio', logId: 'log_falso2' });
    await assertFails(setDoc(doc(db, otroUid.collection, otroUid.id), withTs(otroUid.data)));
  });

  it('un registro no se puede modificar ni borrar (ni por admin)', async () => {
    const op = bitacoraADoc({ uid: ADMIN.uid, email: ADMIN.email, role: 'admin', action: 'EXPORTACIÓN', module: 'usuarios', logId: 'log_inmutable' });
    const db = ctx(ADMIN);
    await assertSucceeds(setDoc(doc(db, op.collection, op.id), withTs(op.data)));
    await assertFails(updateDoc(doc(db, op.collection, op.id), { details: 'cambiado', updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(doc(db, op.collection, op.id)));
  });

  it('un usuario sin rol no puede registrar en la bitácora', async () => {
    const e = bitacoraADoc({ uid: NOROLE.uid, email: NOROLE.email, role: 'x', action: 'X', module: 'x', logId: 'log_norole' });
    await assertFails(setDoc(doc(ctx(NOROLE), e.collection, e.id), withTs(e.data)));
  });
});

describe('Validación de vehículos', () => {
  it('admin escribe un vehículo válido con ID veh_{PLACA}', async () => {
    const v = vehiculoADoc({ plate: 'P 456 def', department: 'Ministerio de Prueba', year: 0, vehicleType: 'Pick-up', unidadEjecutora: 'UE 101' }, [sampleInst.data]);
    if (v.id !== 'veh_P-456DEF') throw new Error(`ID inesperado ${v.id}`);
    await assertSucceeds(setDoc(doc(ctx(ADMIN), v.collection, v.id), withTs(v.data)));
  });

  it('rechaza un campo prohibido (multas)', async () => {
    await assertFails(setDoc(doc(ctx(ADMIN), sampleVehicle.collection, sampleVehicle.id), withTs({ ...sampleVehicle.data, multas: 2 })));
  });

  it('rechaza un ID que no corresponde a la placa', async () => {
    await assertFails(setDoc(doc(ctx(ADMIN), 'pia_vehiculos', 'veh_O-999ZZZ'), withTs({ ...sampleVehicle.data, docId: 'veh_O-999ZZZ' })));
  });

  it('rechaza un año fuera de rango y una institución inexistente', async () => {
    await assertFails(setDoc(doc(ctx(ADMIN), sampleVehicle.collection, sampleVehicle.id), withTs({ ...sampleVehicle.data, year: 1850 })));
    await assertFails(setDoc(doc(ctx(ADMIN), sampleVehicle.collection, sampleVehicle.id), withTs({ ...sampleVehicle.data, fk_institucion_doc_id: 'vinst_no_existe' })));
  });

  it('rechaza updatedAt que no sea la hora del servidor', async () => {
    await assertFails(setDoc(doc(ctx(ADMIN), sampleVehicle.collection, sampleVehicle.id), { ...sampleVehicle.data, updatedAt: new Date(0) }));
  });
});
