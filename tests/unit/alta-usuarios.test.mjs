// Registro cerrado (OWASP A02-07) y alta de usuarios con el Admin SDK, sin emuladores:
// argumentos y destino de los scripts, llamadas a la API de configuración de Identity Toolkit (con un
// fetch simulado) y una guardia de que ni el panel ni @pia/datos vuelven a crear cuentas desde el
// navegador (eso exigiría reabrir el registro público).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { leerArgumentos, resolverDestino } from '../../scripts/firebase/destino.mjs';
import { entradaDesdeArgumentos } from '../../scripts/firebase/crear-usuario.mjs';
import { destinoApi, fijarRegistroCerrado, leerConfiguracion, registroCerrado } from '../../scripts/firebase/configurar-auth.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const EMU = { FIRESTORE_EMULATOR_HOST: '127.0.0.1:8085', FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099', GCLOUD_PROJECT: 'demo-pia' };

test('argumentos: opciones con valor y banderas; un valor suelto es un error', () => {
  const a = leerArgumentos(['--correo', 'a@b.gt', '--produccion', '--rol', 'admin', '--verificar']);
  assert.deepEqual(a.opciones, { correo: 'a@b.gt', rol: 'admin' });
  assert.deepEqual([...a.banderas].sort(), ['produccion', 'verificar']);
  assert.throws(() => leerArgumentos(['suelto']), /inesperado/);
});

test('destino: emulador por defecto; un proyecto real solo con --project y --produccion, sin variables de emulador', () => {
  assert.deepEqual(resolverDestino({}, EMU), { modo: 'emulador', projectId: 'demo-pia' });
  assert.throws(() => resolverDestino({}, {}), /FIREBASE_AUTH_EMULATOR_HOST/);
  assert.throws(() => resolverDestino({}, { FIREBASE_AUTH_EMULATOR_HOST: EMU.FIREBASE_AUTH_EMULATOR_HOST }), /FIRESTORE_EMULATOR_HOST/);
  assert.equal(resolverDestino({}, { FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099' }, { necesitaFirestore: false }).modo, 'emulador');
  assert.throws(() => resolverDestino({ produccion: true }, {}), /--project/);
  assert.throws(() => resolverDestino({ produccion: true, project: 'pia-dev-6ffaa' }, EMU), /no se puede combinar/);
  assert.throws(() => resolverDestino({ produccion: true, project: '../x' }, {}), /inválido/);
  assert.deepEqual(resolverDestino({ produccion: true, project: 'pia-cnc-prod' }, {}), { modo: 'produccion', projectId: 'pia-cnc-prod' });
});

test('alta: data_operator exige --modulos explícitos («todos» = todos); admin no lleva módulos', () => {
  const op = (o) => entradaDesdeArgumentos({ opciones: { correo: 'op@cnc.gob.gt', nombre: 'Unidad', rol: 'data_operator', ...o } });
  assert.throws(() => op({}), /--modulos/);
  assert.deepEqual(op({ modulos: 'todos' }).entrada.modulos, []);
  assert.equal(op({ modulos: 'todos' }).entrada.todosLosModulos, true);
  assert.equal(op({ modulos: 'vehiculos' }).entrada.todosLosModulos, false);
  assert.throws(() => op({ modulos: ' , ' }), /vacío/);
  assert.equal(op({ modulos: 'todos' }).cuentaExistente, false);
  assert.equal(entradaDesdeArgumentos({ opciones: { rol: 'admin' }, banderas: new Set(['cuenta-existente']) }).cuentaExistente, true);
  assert.deepEqual(op({ modulos: 'vehiculos, audit' }).entrada.modulos, ['vehiculos', 'audit']);
  assert.throws(() => entradaDesdeArgumentos({ opciones: { rol: 'admin', modulos: 'vehiculos' } }), /no aplica al rol admin/);
  assert.equal(entradaDesdeArgumentos({ opciones: { rol: 'admin' } }).continuar, null);
});

test('alta: --continuar solo https (http solo en localhost) y --responsable debe ser un correo', () => {
  const con = (continuar) => entradaDesdeArgumentos({ opciones: { rol: 'admin', continuar } }).continuar;
  assert.equal(con('https://panel.cnc.gob.gt/ingresar/'), 'https://panel.cnc.gob.gt/ingresar/');
  assert.equal(con('http://127.0.0.1:3400/'), 'http://127.0.0.1:3400/');
  assert.throws(() => con('http://panel.cnc.gob.gt/'), /https/);
  assert.throws(() => con('javascript:alert(1)'), /https/);
  assert.throws(() => con('no es url'), /URL válida/);
  assert.throws(() => entradaDesdeArgumentos({ opciones: { rol: 'admin', responsable: 'x' } }), /responsable/);
});

test('API de configuración: URL real con /admin/v2 y proyecto de cuota; el emulador sin /admin', () => {
  const real = destinoApi({ modo: 'produccion', projectId: 'pia-cnc-prod' }, {});
  assert.equal(real.url, 'https://identitytoolkit.googleapis.com/admin/v2/projects/pia-cnc-prod/config');
  assert.equal(real.proyectoCuota, 'pia-cnc-prod');
  const emu = destinoApi({ modo: 'emulador', projectId: 'demo-pia' }, EMU);
  assert.equal(emu.url, 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v2/projects/demo-pia/config');
});

/** fetch simulado que guarda la configuración y registra las llamadas. */
function apiSimulada(inicial, { ignorarPatch = false } = {}) {
  let config = structuredClone(inicial);
  const llamadas = [];
  const fetchFn = async (url, init) => {
    llamadas.push({ url, ...init });
    if (init.method === 'PATCH' && !ignorarPatch) config = { ...config, ...JSON.parse(init.body) };
    return { ok: true, status: 200, text: async () => JSON.stringify(config) };
  };
  const api = { url: 'https://identitytoolkit.googleapis.com/admin/v2/projects/p/config', token: async () => 'tok', proyectoCuota: 'p' };
  return { fetchFn, api, llamadas };
}

test('cerrar el registro: PATCH solo de client.permissions.disabledUserSignup y relectura que lo confirma', async () => {
  const { fetchFn, api, llamadas } = apiSimulada({ signIn: { email: { enabled: true } } });
  assert.equal(registroCerrado(await leerConfiguracion(fetchFn, api)), false);
  assert.deepEqual(await fijarRegistroCerrado(fetchFn, api, true), { antes: false, despues: true });
  const patch = llamadas.find((l) => l.method === 'PATCH');
  assert.equal(patch.url, `${api.url}?updateMask=client.permissions.disabledUserSignup`);
  assert.deepEqual(JSON.parse(patch.body), { client: { permissions: { disabledUserSignup: true } } });
  assert.equal(patch.headers.Authorization, 'Bearer tok');
  assert.equal(patch.headers['x-goog-user-project'], 'p');
});

test('cerrar el registro: si la relectura no lo confirma, falla en lugar de informar éxito', async () => {
  const { fetchFn, api } = apiSimulada({}, { ignorarPatch: true });
  await assert.rejects(() => fijarRegistroCerrado(fetchFn, api, true), /sigue con client\.permissions\.disabledUserSignup = false/);
});

test('cerrar el registro: un error HTTP de la API se informa con su código', async () => {
  const fetchFn = async () => ({ ok: false, status: 403, text: async () => '{"error":{"status":"PERMISSION_DENIED"}}' });
  await assert.rejects(() => leerConfiguracion(fetchFn, { url: 'u', token: async () => 't', proyectoCuota: null }), /403.*PERMISSION_DENIED/);
});

test('guardia: ni el panel ni @pia/datos crean cuentas con el SDK de cliente (exigiría registro abierto)', () => {
  const encontrados = [];
  const recorrer = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const ruta = path.join(dir, e.name);
      if (e.isDirectory()) recorrer(ruta);
      else if (/\.(ts|tsx|mjs|js)$/.test(e.name) && /createUserWithEmailAndPassword|accounts:signUp/.test(fs.readFileSync(ruta, 'utf8'))) {
        encontrados.push(path.relative(RAIZ, ruta));
      }
    }
  };
  for (const dir of ['apps/admin/src', 'apps/publico/src', 'packages/datos/src']) recorrer(path.join(RAIZ, dir));
  assert.deepEqual(encontrados, []);
});
