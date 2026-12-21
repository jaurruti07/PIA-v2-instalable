// Función `crearUsuario` en el EMULADOR DE FUNCIONES (functions/dist), contra los emuladores de Auth y
// Firestore: lo que hace el panel en «Usuarios > Nuevo usuario», por HTTP como el SDK (protocolo
// callable: POST {data}, Authorization: Bearer <token>; https://firebase.google.com/docs/functions/callable-reference).
//
// Necesita el emulador de funciones (npm run build:funciones; firebase emulators:start --only functions)
// y PIA_FUNCIONES_EMULADOR=http://127.0.0.1:5001. Sin esa variable, las pruebas se omiten.
// Deja el emulador como estaba: borra cuentas, roles, entradas y sellos que crea.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, test } from 'node:test';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const URL_FUNCIONES = process.env.PIA_FUNCIONES_EMULADOR ?? '';
const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const omitir = !URL_FUNCIONES && 'sin PIA_FUNCIONES_EMULADOR (emulador de funciones no iniciado)';
if (!omitir && (!AUTH_HOST || !process.env.FIRESTORE_EMULATOR_HOST)) throw new Error('Estas pruebas solo corren contra los emuladores.');

const PROYECTO = 'demo-pia';
const FUNCION = `${URL_FUNCIONES}/${PROYECTO}/us-east1/crearUsuario`;
const sufijo = Date.now().toString(36);
const correo = (n) => `alta-fn-${n}-${sufijo}@pruebas.invalid`;
const CLAVE = 'Clave-Prueba-Funcion-2026';

const app = initializeApp({ projectId: PROYECTO }, `pruebas-alta-funcion-${sufijo}`);
const auth = getAuth(app);
const db = getFirestore(app);
const cuentas = new Set();
let indiceCuenta = 0;
let contadorPrevio = null;
/** Marca de alta en curso de un correo (la misma ruta que rutaAltaEnCurso de @pia/datos). */
const rutaMarca = (email) => `pia_altas_en_curso/${createHash('sha256').update(email).digest('hex')}`;

/** Cuenta del panel con rol, y su token recién emitido (auth_time = ahora). */
async function cuentaConRol(n, rol, estado = 'active') {
  const email = correo(n);
  const u = await auth.createUser({ email, password: CLAVE });
  cuentas.add(email);
  await db.doc(`pia_users_roles/${u.uid}`).set({
    docId: u.uid, email, display_name: `Prueba ${n}`, role: rol, modules: [], status: estado, operator_index: 960 + (indiceCuenta++), updatedAt: new Date()
  });
  const r = await fetch(`http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=clave-falsa`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: CLAVE, returnSecureToken: true })
  });
  const cuerpo = await r.json();
  return { uid: u.uid, email, token: cuerpo.idToken };
}

/** El emulador de Auth emite tokens sin firma: se puede fabricar uno con auth_time viejo. */
function tokenConAuthTime(token, segundosAtras) {
  const [cab, carga] = token.split('.');
  const datos = JSON.parse(Buffer.from(carga, 'base64url').toString());
  datos.auth_time = Math.floor(Date.now() / 1000) - segundosAtras;
  return `${cab}.${Buffer.from(JSON.stringify(datos)).toString('base64url')}.`;
}

async function llamar(data, token, origen = 'http://127.0.0.1:3400') {
  const r = await fetch(FUNCION, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origen, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ data })
  });
  return { status: r.status, cors: r.headers.get('access-control-allow-origin'), cuerpo: await r.json().catch(() => null) };
}

const nueva = (n, extra = {}) => ({ email: correo(n), nombre: `Unidad ${n}`, rol: 'data_operator', modulos: ['directorio'], ...extra });

let admin;
before(async () => {
  if (omitir) return;
  contadorPrevio = (await db.doc('pia_contadores/usuarios').get()).data() ?? null;
  admin = await cuentaConRol('admin', 'admin');
});

after(async () => {
  if (!omitir) {
    for (const email of cuentas) {
      const u = await auth.getUserByEmail(email).catch(() => null);
      if (u) {
        await auth.deleteUser(u.uid);
        await db.doc(`pia_users_roles/${u.uid}`).delete();
        await db.doc(`pia_audit_sellos/${u.uid}`).delete();
        await db.doc(`pia_contadores/altas_${u.uid}`).delete();
      }
      for (const d of (await db.collection('pia_audit_logs').where('target', '==', email).get()).docs) await d.ref.delete();
      await db.doc(rutaMarca(email)).delete();
    }
    // Los contadores quedan como estaban (o sin crear).
    if (contadorPrevio) await db.doc('pia_contadores/usuarios').set(contadorPrevio);
    else await db.doc('pia_contadores/usuarios').delete();
    // Turnos de alta: cada alta suelta el suyo; si quedara alguno, vence solo (90 s).
  }
  await deleteApp(app);
});

test('administración con contraseña reciente: crea la cuenta, el rol, la entrada (autor = quien llama) y el sello; devuelve el enlace', { skip: omitir }, async () => {
  const datos = nueva('operador');
  cuentas.add(datos.email);
  const r = await llamar(datos, admin.token);
  assert.equal(r.status, 200, JSON.stringify(r.cuerpo));
  assert.equal(r.cors, 'http://127.0.0.1:3400');
  const { uid, email, enlace } = r.cuerpo.result;
  assert.equal(email, datos.email);
  assert.match(enlace, /mode=resetPassword/);
  assert.equal(new URL(enlace).searchParams.get('lang'), 'es');
  const rol = (await db.doc(`pia_users_roles/${uid}`).get()).data();
  assert.deepEqual([rol.role, rol.status, rol.modules], ['data_operator', 'active', ['directorio']]);
  const logs = await db.collection('pia_audit_logs').where('target', '==', email).get();
  assert.equal(logs.size, 1);
  const log = logs.docs[0].data();
  assert.deepEqual([log.action, log.module, log.user_oid, log.user_email, log.record_id], ['CREACIÓN DE USUARIO', 'usuarios', admin.uid, admin.email, uid]);
  assert.equal(log.valores.despues.email, email);
  assert.ok(!JSON.stringify(log).includes('oobCode'), 'el enlace no se anota');
  assert.equal((await db.doc(`pia_audit_sellos/${admin.uid}`).get()).get('bitacora_doc_id'), logs.docs[0].id);
  // Con el enlace la persona define su contraseña.
  const oobCode = new URL(enlace).searchParams.get('oobCode');
  const fijar = await fetch(`http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=clave-falsa`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ oobCode, newPassword: 'Clave-Elegida-2026' })
  });
  assert.equal(fijar.status, 200);
});

test('matriz de autorización: anónimo, operador, administración inactiva, contraseña vieja', { skip: omitir }, async () => {
  const op = await cuentaConRol('op', 'data_operator');
  const inactiva = await cuentaConRol('inactiva', 'admin', 'inactive');
  const casos = [
    [null, 'UNAUTHENTICATED'],
    [op.token, 'PERMISSION_DENIED'],
    [inactiva.token, 'PERMISSION_DENIED'],
    [tokenConAuthTime(admin.token, 600), 'FAILED_PRECONDITION']
  ];
  for (const [token, estado] of casos) {
    const datos = nueva(`no-${estado.toLowerCase()}`);
    const r = await llamar(datos, token);
    assert.equal(r.cuerpo?.error?.status, estado, JSON.stringify(r.cuerpo));
    await assert.rejects(() => auth.getUserByEmail(datos.email), (e) => e.code === 'auth/user-not-found');
  }
});

test('validación (correo con «е» cirílica) y duplicado: errores claros, nada creado', { skip: omitir }, async () => {
  const mala = await llamar(nueva('mala', { email: `nu\u0435va-${sufijo}@pruebas.invalid` }), admin.token);
  assert.equal(mala.cuerpo.error.status, 'INVALID_ARGUMENT');
  assert.ok(mala.cuerpo.error.details.campos.email);
  const dup = await llamar({ ...nueva('dup'), email: admin.email }, admin.token);
  assert.equal(dup.cuerpo.error.status, 'ALREADY_EXISTS');
  assert.match(dup.cuerpo.error.details.campos.email, /ya es usuario del panel/);
});

// CORS no se prueba aquí: el emulador de funciones activa `enableCors` (firebase-tools,
// functionsEmulator.js) y firebase-functions entonces permite CUALQUIER origen. La lista por proyecto se
// prueba en tests/unit/funciones.test.mjs y, tras desplegar, con el curl de docs/alta-de-usuarios.md.
test('el emulador responde al panel local (CORS local)', { skip: omitir }, async () => {
  const r = await fetch(FUNCION, { method: 'OPTIONS', headers: { Origin: 'http://127.0.0.1:3400', 'Access-Control-Request-Method': 'POST' } });
  assert.equal(r.headers.get('access-control-allow-origin'), 'http://127.0.0.1:3400');
});

test('R6-B1: 20 altas simultáneas de una administración con 4 ya hechas en la hora → a lo sumo 6 pasan, N.º únicos, sin cuentas huérfanas, una entrada por alta', { skip: omitir, timeout: 120_000 }, async () => {
  const jefa = await cuentaConRol('paralela', 'admin');
  const ahora = Date.now();
  await db.doc(`pia_contadores/altas_${jefa.uid}`).set({ docId: `altas_${jefa.uid}`, marcas: [1, 2, 3, 4].map((k) => ahora - k * 60_000) });
  const correos = Array.from({ length: 20 }, (_, k) => correo(`par${k}`));
  for (const c of correos) cuentas.add(c);
  const respuestas = await Promise.all(correos.map((email) => llamar({ email, nombre: 'Unidad paralela', rol: 'data_operator', modulos: ['directorio'] }, jefa.token)));
  const bien = respuestas.filter((r) => r.status === 200);
  // 7.ª ronda: a la vez caben 5 altas en todo el panel; las demás reciben «ocupado» (503) sin crear nada.
  assert.ok(bien.length >= 1 && bien.length <= 6, JSON.stringify(respuestas.map((r) => r.cuerpo?.error?.status ?? r.status)));
  for (const r of respuestas) if (r.status !== 200) assert.ok(['RESOURCE_EXHAUSTED', 'UNAVAILABLE'].includes(r.cuerpo?.error?.status), JSON.stringify(r.cuerpo));
  const indices = bien.map((r) => r.cuerpo.result.indice);
  assert.equal(new Set(indices).size, bien.length, `números repetidos: ${indices}`);
  // En toda la colección, ningún número repetido entre las cuentas que creó esta prueba y las demás.
  const todos = (await db.collection('pia_users_roles').select('operator_index').get()).docs.map((d) => d.get('operator_index'));
  for (const n of indices) assert.equal(todos.filter((x) => x === n).length, 1, `N.º ${n} repetido en pia_users_roles`);
  // Sin cuentas huérfanas: cada correo tiene cuenta de acceso si y solo si tiene rol.
  for (const email of correos) {
    const conCuenta = await auth.getUserByEmail(email).then(() => true, () => false);
    const conRol = !(await db.collection('pia_users_roles').where('email', '==', email).get()).empty;
    assert.equal(conCuenta, conRol, `${email}: cuenta ${conCuenta}, rol ${conRol}`);
  }
  const entradas = (await db.collection('pia_audit_logs').where('user_oid', '==', jefa.uid).where('action', '==', 'CREACIÓN DE USUARIO').get()).size;
  assert.equal(entradas, bien.length);
  assert.equal((await db.doc(`pia_contadores/altas_${jefa.uid}`).get()).get('marcas').length, 4 + bien.length);
  for (const d of (await db.collection('pia_audit_logs').where('user_oid', '==', jefa.uid).get()).docs) await d.ref.delete();
});

/** Cuentas de acceso de `correos` sin documento de rol, con su estado y si tienen marca de alta en curso. */
async function sinRol(correos) {
  const out = [];
  for (const email of correos) {
    const u = await auth.getUserByEmail(email).catch(() => null);
    if (!u) continue;
    if ((await db.doc(`pia_users_roles/${u.uid}`).get()).exists) continue;
    const marca = (await db.doc(rutaMarca(email)).get()).data();
    out.push({ email, deshabilitada: u.disabled, marcada: marca?.uid === u.uid });
  }
  return out;
}

test('R7-B1: ráfagas de 50 (+5 de otra administración) y luego 30: solo 200/409/429/503, ≤ 10 por administración, ninguna cuenta sin rol que no sea un alta inconclusa marcada, y el correo se puede crear después', { skip: omitir, timeout: 300_000 }, async () => {
  const [a, b, c, d] = [await cuentaConRol('rafaga-a', 'admin'), await cuentaConRol('rafaga-b', 'admin'), await cuentaConRol('rafaga-c', 'admin'), await cuentaConRol('rafaga-d', 'admin')];
  const lote = (pref, n) => Array.from({ length: n }, (_, k) => correo(`${pref}${k}`));
  const [ca, cb, cc] = [lote('ra', 50), lote('rb', 5), lote('rc', 30)];
  for (const x of [...ca, ...cb, ...cc]) cuentas.add(x);
  const pedir = (email, quien) => { const t0 = Date.now(); return llamar({ email, nombre: 'Unidad ráfaga', rol: 'data_operator', modulos: ['directorio'] }, quien.token).then((r) => ({ ...r, ms: Date.now() - t0 })); };
  const r1 = await Promise.all([...ca.map((e) => pedir(e, a)), ...cb.map((e) => pedir(e, b))]);
  const r2 = await Promise.all(cc.map((e) => pedir(e, c)));
  const todas = [...r1, ...r2];
  const resumen = todas.reduce((m, r) => ({ ...m, [r.status]: (m[r.status] ?? 0) + 1 }), {});
  for (const r of todas) assert.ok([200, 409, 429, 503].includes(r.status), `respuesta ${r.status}: ${JSON.stringify(r.cuerpo)} (resumen ${JSON.stringify(resumen)})`);
  const lento = Math.max(...todas.map((r) => r.ms));
  assert.ok(lento < 30_000, `la respuesta más lenta tardó ${lento} ms`);
  const exitos = (rs) => rs.filter((r) => r.status === 200).length;
  for (const [quien, n] of [['a', exitos(r1.slice(0, 50))], ['b', exitos(r1.slice(50))], ['c', exitos(r2)]]) assert.ok(n <= 10, `${quien}: ${n} altas`);
  assert.ok(exitos(todas) >= 1, JSON.stringify(resumen));
  // Ninguna cuenta sin rol salvo altas inconclusas marcadas (con la ráfaga ya terminada, ninguna).
  const huerfanas = await sinRol([...ca, ...cb, ...cc]);
  assert.deepEqual(huerfanas.filter((h) => !h.marcada), [], JSON.stringify(huerfanas));
  assert.deepEqual(huerfanas, [], 'sin ejecuciones cortadas no queda ni una inconclusa');
  // Cada alta confirmada tiene su entrada y su N.º único.
  const indices = todas.filter((r) => r.status === 200).map((r) => r.cuerpo.result.indice);
  assert.equal(new Set(indices).size, indices.length);
  // Un correo rechazado en la ráfaga se puede crear después (otra administración, cupo libre).
  const rechazado = ca.find((_, k) => r1[k].status !== 200);
  const despues = await pedir(rechazado, d);
  assert.equal(despues.status, 200, JSON.stringify(despues.cuerpo));
  // Ningún turno tomado ni marca de alta en curso: todo se soltó.
  for (let k = 0; k < 5; k++) assert.equal((await db.doc(`pia_contadores/turno_alta_${k}`).get()).exists, false, `turno ${k} sin soltar`);
  for (const email of [...ca, ...cb, ...cc]) assert.equal((await db.doc(rutaMarca(email)).get()).exists, false, `marca de ${email}`);
  // Confirmada pero sin ver el enlace: la cuenta está habilitada y «Restablecer contraseña» (lo que hace
  // el panel: sendPasswordResetEmail → accounts:sendOobCode) le envía uno nuevo.
  const confirmada = todas.find((r) => r.status === 200).cuerpo.result;
  assert.equal((await auth.getUser(confirmada.uid)).disabled, false);
  const restablecer = await fetch(`http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=clave-falsa`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestType: 'PASSWORD_RESET', email: confirmada.email })
  });
  assert.equal(restablecer.status, 200, await restablecer.text());
  console.log(`# ráfagas: ${JSON.stringify(resumen)}; más lenta ${lento} ms`);
  for (const q of [a, b, c, d]) for (const x of (await db.collection('pia_audit_logs').where('user_oid', '==', q.uid).get()).docs) await x.ref.delete();
});

test('R7-B1: un alta cortada entre crear la cuenta y confirmar (cuenta deshabilitada, sin rol, con marca) no bloquea el correo', { skip: omitir, timeout: 60_000 }, async () => {
  const jefa = await cuentaConRol('cortada', 'admin');
  const email = correo('cortada-x');
  cuentas.add(email);
  // El estado que deja una ejecución que la plataforma corta (paso 2 de altaDeUsuario): la marca con el
  // uid previsto, la cuenta creada deshabilitada y sin rol.
  const uidCortado = 'cortada' + sufijo.padEnd(21, 'x');
  const inyectar = async (hace) => {
    await db.doc(rutaMarca(email)).set({ docId: rutaMarca(email).split('/')[1], email, uid: uidCortado, autor_uid: jefa.uid, inicio_ms: Date.now() - hace, reserva: 'cortada' });
    await auth.createUser({ uid: uidCortado, email, password: CLAVE, disabled: true }).catch(() => undefined);
  };
  await inyectar(10_000);
  const reciente = await llamar(nueva('cortada-x'), jefa.token);
  assert.equal(reciente.cuerpo?.error?.status, 'ALREADY_EXISTS', JSON.stringify(reciente.cuerpo));
  assert.match(reciente.cuerpo.error.details.campos.email, /alta en curso/);
  assert.equal((await auth.getUser(uidCortado)).disabled, true, 'mientras la marca es reciente no se toca');
  await inyectar(91_000);
  const r = await llamar(nueva('cortada-x'), jefa.token);
  assert.equal(r.status, 200, JSON.stringify(r.cuerpo));
  assert.notEqual(r.cuerpo.result.uid, uidCortado);
  await assert.rejects(() => auth.getUser(uidCortado), (e) => e.code === 'auth/user-not-found');
  assert.equal((await auth.getUser(r.cuerpo.result.uid)).disabled, false);
  assert.equal((await db.doc(rutaMarca(email)).get()).exists, false);
  // Una cuenta sin rol SIN marca (creada por otro camino) mantiene el mensaje «sin rol».
  const otra = correo('consola');
  cuentas.add(otra);
  await auth.createUser({ email: otra, password: CLAVE });
  const sin = await llamar(nueva('consola'), jefa.token);
  assert.match(sin.cuerpo?.error?.details?.campos?.email ?? '', /sin rol/);
  for (const x of (await db.collection('pia_audit_logs').where('user_oid', '==', jefa.uid).get()).docs) await x.ref.delete();
});

test('R8-B1: 10 veces 3 llamadas simultáneas con el mismo correo → exactamente un 200; las demás «en curso» / «ya es usuario» (o 429/503), nunca «sin rol»', { skip: omitir, timeout: 300_000 }, async () => {
  const jefas = [await cuentaConRol('mismo-a', 'admin'), await cuentaConRol('mismo-b', 'admin'), await cuentaConRol('mismo-c', 'admin')];
  const resumen = {};
  for (let vez = 0; vez < 10; vez++) {
    const email = correo(`mismo${vez}`);
    cuentas.add(email);
    const jefa = jefas[vez % jefas.length];
    const r = await Promise.all([0, 1, 2].map(() => llamar({ email, nombre: 'Unidad mismo correo', rol: 'data_operator', modulos: ['directorio'] }, jefa.token)));
    assert.equal(r.filter((x) => x.status === 200).length, 1, JSON.stringify(r.map((x) => [x.status, x.cuerpo?.error?.details?.campos?.email ?? x.cuerpo?.error?.status])));
    for (const x of r) {
      const texto = x.cuerpo?.error?.details?.campos?.email ?? x.cuerpo?.error?.status ?? '200';
      resumen[`${x.status} ${texto.slice(0, 40)}`] = (resumen[`${x.status} ${texto.slice(0, 40)}`] ?? 0) + 1;
      if (x.status === 200 || x.status === 429 || x.status === 503) continue;
      assert.equal(x.status, 409, JSON.stringify(x.cuerpo));
      assert.doesNotMatch(texto, /sin rol/, `«sin rol» en la vez ${vez}`);
      assert.match(texto, /alta en curso|ya es usuario/);
    }
    assert.deepEqual(await sinRol([email]), []);
  }
  console.log('R8-B1', JSON.stringify(resumen));
  for (const j of jefas) for (const d of (await db.collection('pia_audit_logs').where('user_oid', '==', j.uid).get()).docs) await d.ref.delete();
});

test('8.ª ronda: N.º de operador agotado → OUT_OF_RANGE con «avise a TI» (no 500), sin cuenta creada', { skip: omitir, timeout: 60_000 }, async () => {
  const previo = (await db.doc('pia_contadores/usuarios').get()).data() ?? null;
  await db.doc('pia_contadores/usuarios').set({ docId: 'usuarios', siguiente_operador: 1_000_000 });
  try {
    const datos = nueva('agotado');
    cuentas.add(datos.email);
    const r = await llamar(datos, admin.token);
    assert.equal(r.cuerpo?.error?.status, 'OUT_OF_RANGE', JSON.stringify(r.cuerpo));
    assert.match(r.cuerpo.error.message, /avise a TI/i);
    assert.equal(await auth.getUserByEmail(datos.email).then(() => true, () => false), false);
  } finally {
    if (previo) await db.doc('pia_contadores/usuarios').set(previo); else await db.doc('pia_contadores/usuarios').delete();
  }
});
