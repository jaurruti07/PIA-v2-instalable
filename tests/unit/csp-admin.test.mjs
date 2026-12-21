// CSP y entornos del panel (apps/admin/scripts): sin 'unsafe-inline'/'unsafe-eval', sin WebAssembly,
// solo los servicios de Google que usa el panel, y los emuladores solo con `--entorno emulador`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { politicaCsp } from '../../apps/admin/scripts/csp.mjs';
import { resolverEntorno } from '../../apps/admin/scripts/entorno.mjs';

const directiva = (csp, nombre) => new RegExp(`${nombre} ([^;]+)`).exec(csp)?.[1];

test('producción: Firestore + Identity Toolkit + Secure Token, sin emuladores', async () => {
  const e = await resolverEntorno('');
  assert.equal(e.emulador, false);
  const csp = politicaCsp({ hashes: ['abc'], emulador: false });
  assert.equal(directiva(csp, 'connect-src'),
    "'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com");
  assert.equal(directiva(csp, 'script-src'), "'self' 'sha256-abc'");
  for (const prohibido of ["'unsafe-inline'", "'unsafe-eval'", "'wasm-unsafe-eval'", '127.0.0.1', 'https:;', 'blob:']) {
    assert.ok(!csp.includes(prohibido), `la CSP no debe incluir ${prohibido}`);
  }
  assert.equal(directiva(csp, 'object-src'), "'none'");
  assert.equal(directiva(csp, 'base-uri'), "'none'");
  assert.equal(directiva(csp, 'frame-src'), "'none'");
});

test('--entorno emulador: solo los emuladores locales de Firestore y Auth', async () => {
  const e = await resolverEntorno('emulador');
  assert.equal(e.emulador, true);
  assert.equal(directiva(politicaCsp({ hashes: [], emulador: true }), 'connect-src'), "'self' http://127.0.0.1:8085 http://127.0.0.1:9099");
});

test('un nombre de entorno con caracteres no permitidos se rechaza', async () => {
  await assert.rejects(() => resolverEntorno('../x'), /no válido/);
});

test('alta de usuarios: la CSP abre exactamente el origen de la función del entorno (y nada sin ella)', async () => {
  const dev = await resolverEntorno('dev');
  assert.deepEqual(dev.funciones, { region: 'us-east1', origen: 'https://us-east1-pia-dev-6ffaa.cloudfunctions.net' });
  const csp = politicaCsp({ hashes: [], emulador: false, origenFunciones: dev.funciones.origen });
  assert.equal(directiva(csp, 'connect-src'),
    "'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://us-east1-pia-dev-6ffaa.cloudfunctions.net");
  assert.ok(!/cloudfunctions\.net/.test(politicaCsp({ hashes: [], emulador: false })), 'sin función, ningún origen de funciones');
  assert.ok(!/\*/.test(csp), 'sin comodines');
  const emu = await resolverEntorno('emulador');
  assert.equal(emu.funciones.origen, 'http://127.0.0.1:5001');
  assert.equal((await resolverEntorno('')).funciones, null);
});
