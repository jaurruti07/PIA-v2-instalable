// CSP y entornos del panel (apps/admin/scripts): sin 'unsafe-inline'/'unsafe-eval', sin WebAssembly y con
// conexiones solo a su propio servidor.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { politicaCsp } from '../../apps/admin/scripts/csp.mjs';
import { resolverEntorno } from '../../apps/admin/scripts/entorno.mjs';

const directiva = (csp, nombre) => new RegExp(`(?:^|; )${nombre} ([^;]+)`).exec(csp)?.[1];

test('CSP del panel: solo su propio origen', () => {
  const csp = politicaCsp({ hashes: ['abc'] });
  assert.equal(directiva(csp, 'connect-src'), "'self'");
  assert.equal(directiva(csp, 'script-src'), "'self' 'sha256-abc'");
  assert.ok(!/https?:/.test(csp), 'ningún origen externo');
  for (const prohibido of ["'unsafe-inline'", "'unsafe-eval'", "'wasm-unsafe-eval'", 'blob:', '*']) {
    assert.ok(!csp.includes(prohibido), `la CSP no debe incluir ${prohibido}`);
  }
  for (const d of ['object-src', 'base-uri', 'frame-src', 'worker-src']) assert.equal(directiva(csp, d), "'none'", d);
});

test('--entorno local: sitio público en esta máquina', () => {
  assert.deepEqual(resolverEntorno('local', {}), { nombre: 'local', urlSitioPublico: 'http://127.0.0.1:8080' });
  assert.equal(resolverEntorno('local', { PIA_URL_PUBLICA: 'http://127.0.0.1:9080' }).urlSitioPublico, 'http://127.0.0.1:9080');
});

test('instalación real: por variables; nada obligatorio, nada inválido', () => {
  assert.deepEqual(resolverEntorno('', {}), { nombre: '', urlSitioPublico: '' });
  assert.deepEqual(resolverEntorno('', { PIA_ENTORNO: 'produccion', PIA_URL_PUBLICA: 'https://pia.ejemplo.gob.gt/' }),
    { nombre: 'produccion', urlSitioPublico: 'https://pia.ejemplo.gob.gt' });
  assert.throws(() => resolverEntorno('', { PIA_ENTORNO: '../x' }), /minúsculas/);
  assert.throws(() => resolverEntorno('', { PIA_ENTORNO: 'local' }), /--entorno local/);
  assert.throws(() => resolverEntorno('dev', {}), /solo admite "local"/);
  for (const url of ['http://pia.ejemplo.gob.gt', 'https://pia.ejemplo.gob.gt/es/', 'https://a:b@pia.ejemplo.gob.gt', 'javascript:alert(1)', 'x']) {
    assert.throws(() => resolverEntorno('', { PIA_URL_PUBLICA: url }), /PIA_URL_PUBLICA/, url);
  }
});
