// CSP y entornos del sitio público (apps/publico/scripts): se conecta solo a su propio servidor.
// Google Analytics se prueba en csp-analitica.test.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { politicaCsp } from '../../apps/publico/scripts/csp.mjs';
import { resolverEntorno } from '../../apps/publico/scripts/entorno.mjs';

const directiva = (csp, nombre) => new RegExp(`(?:^|; )${nombre} ([^;]+)`).exec(csp)?.[1];

test('CSP del sitio público: conexiones solo a su propio origen, sin código en línea', () => {
  const csp = politicaCsp({ hashes: ['abc'] });
  assert.equal(directiva(csp, 'connect-src'), "'self'");
  assert.equal(directiva(csp, 'script-src'), "'self' 'wasm-unsafe-eval' 'sha256-abc'");
  assert.ok(!csp.includes('unsafe-inline') && !csp.includes("'unsafe-eval'"));
  assert.ok(!/https?:\/\//.test(csp), 'ningún origen externo con nombre');
});

test('--entorno local: sitio en esta máquina', () => {
  assert.deepEqual(resolverEntorno('local', {}), { nombre: 'local', urlSitioPublico: 'http://127.0.0.1:8080', idMedicion: '' });
});

test('instalación real: por variables, y las que no son válidas detienen la compilación', () => {
  assert.deepEqual(resolverEntorno('', {}), { nombre: '', urlSitioPublico: '', idMedicion: '' });
  assert.deepEqual(resolverEntorno('', { PIA_ENTORNO: 'produccion', PIA_URL_PUBLICA: 'https://pia.ejemplo.gob.gt' }),
    { nombre: 'produccion', urlSitioPublico: 'https://pia.ejemplo.gob.gt', idMedicion: '' });
  assert.throws(() => resolverEntorno('', { PIA_ENTORNO: '../x' }), /minúsculas/);
  assert.throws(() => resolverEntorno('', { PIA_ENTORNO: 'local' }), /--entorno local/);
  assert.throws(() => resolverEntorno('', { PIA_URL_PUBLICA: 'http://pia.ejemplo.gob.gt' }), /PIA_URL_PUBLICA/);
  assert.throws(() => resolverEntorno('dev', {}), /solo admite "local"/);
});
