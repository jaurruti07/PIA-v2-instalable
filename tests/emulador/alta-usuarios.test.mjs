// Alta de usuarios con el Admin SDK (scripts/firebase/crear-usuario.mjs) y cierre del registro
// (scripts/firebase/configurar-auth.mjs) contra los EMULADORES (proyecto demo-pia).
// Lo corre `npm run test:emulador`; deja el emulador como estaba (cuentas @pruebas.invalid borradas,
// su rol y su bitácora también, y el ajuste de registro con su valor anterior).
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { crearUsuario } from '../../scripts/firebase/crear-usuario.mjs';
import { destinoApi, fijarRegistroCerrado, leerConfiguracion, registroCerrado } from '../../scripts/firebase/configurar-auth.mjs';

const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!AUTH_HOST || !process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Estas pruebas solo corren contra los emuladores (npm run test:emulador).');
const PROYECTO = 'demo-pia';
const AUTH_REST = `http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1`;
const sufijo = Date.now().toString(36);
const correo = (n) => `alta-${n}-${sufijo}@pruebas.invalid`;
const RESPONSABLE = `responsable-${sufijo}@pruebas.invalid`;

const app = initializeApp({ projectId: PROYECTO }, `pruebas-alta-${sufijo}`);
const auth = getAuth(app);
const db = getFirestore(app);
const api = destinoApi({ modo: 'emulador', projectId: PROYECTO }, process.env);
const creados = new Set();
let registroAntes = false;

async function rest(ruta, cuerpo) {
  const r = await fetch(`${AUTH_REST}/${ruta}?key=clave-falsa`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
  return { status: r.status, cuerpo: await r.json() };
}

// Contador de N.º de operador (pia_contadores/usuarios): las altas lo avanzan; se deja como estaba.
let contadorPrevio;

before(async () => {
  registroAntes = registroCerrado(await leerConfiguracion(fetch, api));
  contadorPrevio = (await db.doc('pia_contadores/usuarios').get()).data();
});

after(async () => {
  for (const email of creados) {
    const u = await auth.getUserByEmail(email).catch(() => null);
    if (u) {
      await auth.deleteUser(u.uid);
      await db.doc(`pia_users_roles/${u.uid}`).delete();
    }
    const logs = await db.collection('pia_audit_logs').where('target', '==', email).get();
    for (const d of logs.docs) await d.ref.delete();
  }
  // Sello del autor «script» que dejan estas altas (no forma parte de la semilla).
  await db.doc('pia_audit_sellos/script-crear-usuario').delete();
  if (contadorPrevio) await db.doc('pia_contadores/usuarios').set(contadorPrevio);
  else await db.doc('pia_contadores/usuarios').delete();
  await fijarRegistroCerrado(fetch, api, registroAntes);
  await deleteApp(app);
});

test('crea la cuenta sin contraseña conocida, el rol como el panel, la bitácora y un enlace que permite definirla', async () => {
  const email = correo('operador');
  creados.add(email);
  const roles = await db.collection('pia_users_roles').get();
  const maximo = Math.max(0, ...roles.docs.map((d) => Number(d.get('operator_index')) || 0));
  // El N.º sale del contador (con huecos permitidos) o, si va atrasado o no existe, del mayor + 1.
  const siguiente = Number((await db.doc('pia_contadores/usuarios').get()).get('siguiente_operador')) || 1;

  const r = await crearUsuario({
    auth, db, responsable: RESPONSABLE, continuar: 'http://127.0.0.1:3400/ingresar/',
    entrada: { email: email.toUpperCase(), nombre: 'Unidad de prueba', rol: 'data_operator', modulos: ['vehiculos', 'audit'] }
  });
  assert.equal(r.email, email);
  assert.equal(r.indice, Math.max(siguiente, maximo + 1));
  assert.equal((await db.doc('pia_contadores/usuarios').get()).get('siguiente_operador'), r.indice + 1);
  assert.equal(r.bitacoraFallida, false);

  const cuenta = await auth.getUser(r.uid);
  assert.equal(cuenta.email, email);
  assert.equal(cuenta.disabled, false);

  const rol = (await db.doc(`pia_users_roles/${r.uid}`).get()).data();
  assert.equal(rol.docId, r.uid);
  assert.equal(rol.email, email);
  assert.equal(rol.display_name, 'Unidad de prueba');
  assert.equal(rol.role, 'data_operator');
  assert.deepEqual(rol.modules, ['vehiculos', 'audit']);
  assert.equal(rol.status, 'active');
  assert.equal(rol.operator_index, r.indice);
  assert.ok(rol.updatedAt, 'updatedAt con la hora del servidor, como lo escribe el panel');

  const logs = await db.collection('pia_audit_logs').where('target', '==', email).get();
  assert.equal(logs.size, 1);
  const log = logs.docs[0].data();
  // Como las del panel: record_id = id del documento escrito, con sus rutas, cambios y valores, y el sello.
  assert.equal(log.record_id, r.uid);
  assert.deepEqual(log.rutas, [`pia_users_roles/${r.uid}`]);
  assert.equal(log.valores.despues.email, email);
  assert.equal((await db.doc('pia_audit_sellos/script-crear-usuario').get()).get('bitacora_doc_id'), logs.docs[0].id);
  assert.equal(log.action, 'CREACIÓN DE USUARIO');
  // Autor: el script de administración (nadie inició sesión); el responsable va en el detalle.
  assert.equal(log.module, 'usuarios');
  assert.equal(log.user_role, 'script');
  assert.equal(log.user_email, 'Script de administración (crear-usuario)');
  assert.equal(log.target, email);
  assert.match(log.details, /rol Operador\(a\) de datos, módulos: Transparencia Vehicular, Bitácora de Auditoría, N\.º de operador \d+\. Responsable: responsable-/);
  assert.equal(log.cambios.role?.[1], 'data_operator');
  assert.ok(log.details.includes(RESPONSABLE));

  // Nadie conoce la contraseña: no se puede ingresar con una vacía ni adivinada.
  assert.equal((await rest('accounts:signInWithPassword', { email, password: 'Clave-E2E-Panel-2026' })).status, 400);

  // El enlace es de restablecimiento; con su código la persona define su contraseña y ya puede ingresar.
  assert.ok(r.enlace, 'debe imprimir el enlace');
  const enlace = new URL(r.enlace);
  assert.equal(enlace.searchParams.get('mode'), 'resetPassword');
  const oobCode = enlace.searchParams.get('oobCode');
  assert.ok(oobCode);
  const fijada = await rest('accounts:resetPassword', { oobCode, newPassword: 'Clave-Elegida-2026' });
  assert.equal(fijada.status, 200, JSON.stringify(fijada.cuerpo));
  const ingreso = await rest('accounts:signInWithPassword', { email, password: 'Clave-Elegida-2026', returnSecureToken: true });
  assert.equal(ingreso.status, 200);
  assert.equal(ingreso.cuerpo.localId, r.uid);
  // El enlace es de un solo uso.
  assert.equal((await rest('accounts:resetPassword', { oobCode, newPassword: 'Otra-Clave-2026' })).status, 400);
});

test('rechaza un correo que ya es usuario del panel o que ya tiene cuenta de acceso sin rol', async () => {
  const email = correo('duplicado');
  creados.add(email);
  await crearUsuario({ auth, db, responsable: RESPONSABLE, entrada: { email, nombre: 'Primera', rol: 'admin', modulos: [] } });
  await assert.rejects(
    () => crearUsuario({ auth, db, entrada: { email, nombre: 'Segunda', rol: 'admin', modulos: [] } }),
    (e) => e.codigo === 'duplicado' && /ya es usuario del panel/.test(e.message)
  );

  const huerfano = correo('sin-rol');
  creados.add(huerfano);
  await auth.createUser({ email: huerfano, password: 'Clave-Huerfana-2026' });
  await assert.rejects(
    () => crearUsuario({ auth, db, entrada: { email: huerfano, nombre: 'Sin rol', rol: 'admin', modulos: [] } }),
    (e) => e.codigo === 'duplicado' && /sin rol en el panel/.test(e.message)
  );
  assert.equal((await db.collection('pia_users_roles').where('email', '==', huerfano).get()).size, 0);
  // Con la cuenta ya tomada por el rol, --cuenta-existente también se rechaza.
  await assert.rejects(
    () => crearUsuario({ auth, db, cuentaExistente: true, entrada: { email, nombre: 'Tercera', rol: 'admin', modulos: [] } }),
    (e) => e.codigo === 'duplicado' && /ya es usuario del panel/.test(e.message)
  );
});

test('--cuenta-existente: da el rol a una cuenta sin rol, invalida su contraseña anterior e imprime un enlace nuevo', async () => {
  const email = correo('vuelve');
  creados.add(email);
  const previa = await auth.createUser({ email, password: 'Clave-Anterior-2026', disabled: true });
  const r = await crearUsuario({
    auth, db, responsable: RESPONSABLE, cuentaExistente: true,
    entrada: { email, nombre: 'Unidad que vuelve', rol: 'data_operator', modulos: ['directorio'] }
  });
  assert.equal(r.uid, previa.uid, 'la misma cuenta, no una nueva');
  assert.equal(r.reutilizada, true);
  assert.equal((await auth.getUser(r.uid)).disabled, false);
  const rol = (await db.doc(`pia_users_roles/${r.uid}`).get()).data();
  assert.equal(rol.role, 'data_operator');
  assert.deepEqual(rol.modules, ['directorio']);
  // La contraseña anterior ya no sirve; el enlace nuevo sí.
  assert.equal((await rest('accounts:signInWithPassword', { email, password: 'Clave-Anterior-2026' })).status, 400);
  const oobCode = new URL(r.enlace).searchParams.get('oobCode');
  assert.equal((await rest('accounts:resetPassword', { oobCode, newPassword: 'Clave-Nueva-2026' })).status, 200);
  assert.equal((await rest('accounts:signInWithPassword', { email, password: 'Clave-Nueva-2026', returnSecureToken: true })).status, 200);
  const log = (await db.collection('pia_audit_logs').where('target', '==', email).get()).docs[0].data();
  assert.match(log.details, /habilitado con su cuenta de acceso existente/);
  // Una segunda vez ya tiene rol: se rechaza.
  await assert.rejects(
    () => crearUsuario({ auth, db, cuentaExistente: true, entrada: { email, nombre: 'Otra vez', rol: 'admin', modulos: [] } }),
    (e) => e.codigo === 'duplicado'
  );
});

test('data_operator sin módulos ni «todos»: error del campo, no da todos los módulos en silencio', async () => {
  const email = correo('sin-modulos');
  creados.add(email);
  await assert.rejects(
    () => crearUsuario({ auth, db, entrada: { email, nombre: 'Unidad', rol: 'data_operator', modulos: [] } }),
    (e) => e.codigo === 'validacion' && /Todos los módulos/.test(e.campos.modulos)
  );
  await assert.rejects(() => auth.getUserByEmail(email), (e) => e.code === 'auth/user-not-found');
});

test('datos inválidos: no crea nada', async () => {
  const email = correo('invalido');
  creados.add(email);
  await assert.rejects(
    () => crearUsuario({ auth, db, entrada: { email, nombre: 'X', rol: 'root', modulos: ['inexistente'] } }),
    (e) => e.codigo === 'validacion' && ['modulos', 'nombre', 'rol'].every((c) => c in e.campos)
  );
  await assert.rejects(() => auth.getUserByEmail(email), (e) => e.code === 'auth/user-not-found');
});

test('configurar-auth: lee y fija disabledUserSignup tocando solo ese campo', async () => {
  const antes = await leerConfiguracion(fetch, api);
  assert.deepEqual(await fijarRegistroCerrado(fetch, api, true), { antes: registroCerrado(antes), despues: true });
  const despues = await leerConfiguracion(fetch, api);
  assert.deepEqual(despues.signIn, antes.signIn, 'el resto de la configuración no cambia');
  assert.equal((await fijarRegistroCerrado(fetch, api, false)).despues, false);
});

// Prueba de ataque: con el registro cerrado, un anónimo no puede crearse una cuenta por la API REST.
// El emulador de Authentication (firebase-tools 15) guarda el ajuste pero NO lo aplica; en ese caso la
// prueba se omite con el motivo, y se activa sola si una versión futura del emulador lo aplica.
test('ataque: registro anónimo por la API REST con el registro cerrado', async (t) => {
  await fijarRegistroCerrado(fetch, api, true);
  const email = correo('atacante');
  creados.add(email);
  const r = await rest('accounts:signUp', { email, password: 'Atacante-12345678', returnSecureToken: true });
  if (r.status === 200) {
    t.skip('el emulador de Auth no aplica client.permissions.disabledUserSignup; verificar en un proyecto real (docs/seguridad/configuracion-firebase.md)');
    return;
  }
  assert.equal(r.status, 400);
  assert.match(r.cuerpo.error.message, /ADMIN_ONLY_OPERATION/);
  await assert.rejects(() => auth.getUserByEmail(email), (e) => e.code === 'auth/user-not-found');
});
