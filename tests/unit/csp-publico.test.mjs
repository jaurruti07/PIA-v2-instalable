// CSP y entornos del sitio público (apps/publico/scripts): una compilación solo admite el emulador
// local de Firestore si se pidió `--entorno emulador`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { politicaCsp } from '../../apps/publico/scripts/csp.mjs';
import { resolverEntorno } from '../../apps/publico/scripts/entorno.mjs';

const connectSrc = (csp) => /connect-src ([^;]+)/.exec(csp)?.[1];

test('sin entorno: demo-pia, sin emulador y CSP de producción', async () => {
  const e = await resolverEntorno('');
  assert.equal(e.emulador, false);
  assert.equal(e.firebaseConfig.projectId, 'demo-pia');
  const csp = politicaCsp({ hashes: ['abc'], emulador: e.emulador });
  assert.equal(connectSrc(csp), "'self' https://firestore.googleapis.com");
  assert.ok(!csp.includes('127.0.0.1'), 'la CSP de producción no debe incluir el emulador');
  assert.ok(!csp.includes('unsafe-inline') && !csp.includes("'unsafe-eval'"));
  assert.ok(csp.includes("'sha256-abc'"));
});

test('--entorno emulador: solo el emulador local en connect-src', async () => {
  const e = await resolverEntorno('emulador');
  assert.equal(e.emulador, true);
  assert.equal(connectSrc(politicaCsp({ hashes: [], emulador: true })), "'self' http://127.0.0.1:8085");
});

test('--entorno dev: proyecto propio, sin emulador', async () => {
  const e = await resolverEntorno('dev');
  assert.equal(e.emulador, false);
  assert.equal(e.firebaseConfig.projectId, 'pia-dev-6ffaa');
  assert.ok(!politicaCsp({ hashes: [], emulador: e.emulador }).includes('127.0.0.1'));
});

test('nombres de entorno inválidos o inexistentes fallan', async () => {
  await assert.rejects(() => resolverEntorno('../x'), /no válido/);
  await assert.rejects(() => resolverEntorno('no-existe'), /No existe/);
});
