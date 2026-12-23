// Google Analytics 4 (docs/google-analytics.md): la CSP del sitio público abre EXACTAMENTE los orígenes
// que Google publica para GA4 sin funciones publicitarias, y solo si la compilación tiene ID de medición.
// El panel nunca los lleva.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { ORIGENES_ANALITICA, politicaCsp as cspPublico } from '../../apps/publico/scripts/csp.mjs';
import { politicaCsp as cspAdmin } from '../../apps/admin/scripts/csp.mjs';
import { resolverEntorno, validarIdMedicion } from '../../apps/publico/scripts/entorno.mjs';
import { resolverEntorno as entornoAdmin } from '../../apps/admin/scripts/entorno.mjs';

const directiva = (csp, nombre) => new RegExp(`(?:^|; )${nombre} ([^;]+)`).exec(csp)?.[1];

test('con ID: script-src y connect-src llevan exactamente los orígenes de Google; lo demás no cambia', () => {
  assert.deepEqual(ORIGENES_ANALITICA, {
    script: ['https://www.googletagmanager.com'],
    connect: ['https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.google.com']
  });
  const sin = cspPublico({ hashes: ['abc'] });
  const con = cspPublico({ hashes: ['abc'], analitica: true });
  assert.equal(directiva(con, 'script-src'), "'self' 'wasm-unsafe-eval' https://www.googletagmanager.com 'sha256-abc'");
  assert.equal(directiva(con, 'connect-src'), "'self' https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com");
  for (const d of ['default-src', 'img-src', 'style-src', 'font-src', 'worker-src', 'frame-src', 'object-src', 'base-uri', 'form-action']) {
    assert.equal(directiva(con, d), directiva(sin, d), d);
  }
  assert.ok(!con.includes('unsafe-inline') && !con.includes("'unsafe-eval'"));
});

test('sin ID, y en el panel siempre: ningún origen de Google', () => {
  assert.ok(!/google/.test(cspPublico({ hashes: [] })));
  assert.ok(!/google/.test(cspAdmin({ hashes: [] })));
  assert.ok(!('idMedicion' in entornoAdmin('', { PIA_GA_ID: 'G-ABC123XYZ' })), 'el panel no recibe el ID');
});

test('PIA_GA_ID: opcional; el de ejemplo o uno inválido detienen la compilación', () => {
  assert.equal(resolverEntorno('', {}).idMedicion, '');
  assert.equal(resolverEntorno('', { PIA_GA_ID: 'G-ABC123XYZ' }).idMedicion, 'G-ABC123XYZ');
  assert.throws(() => resolverEntorno('', { PIA_GA_ID: 'G-XXXXXXXXXX' }), /valor de ejemplo/);
  assert.throws(() => resolverEntorno('', { PIA_GA_ID: 'G-abc"><script>' }), /G-XXXXXXXXXX/);
  assert.equal(validarIdMedicion(undefined), '');
});

test('PIA_GA_PRUEBA (ID de prueba de las e2e): solo con --entorno local, donde el ID real no entra', () => {
  assert.equal(resolverEntorno('local', { PIA_GA_PRUEBA: 'G-PRUEBAE2E0' }).idMedicion, 'G-PRUEBAE2E0');
  assert.equal(resolverEntorno('local', { PIA_GA_ID: 'G-ABC123XYZ' }).idMedicion, '');
  assert.throws(() => resolverEntorno('', { PIA_GA_PRUEBA: 'G-PRUEBAE2E0' }), /solo se admite con --entorno local/);
});

test('el ID de prueba solo aparece en los comandos de las e2e (package.json)', async () => {
  const pkg = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8'));
  const conId = Object.entries(pkg.scripts).filter(([, orden]) => orden.includes('PIA_GA_')).map(([nombre]) => nombre);
  assert.deepEqual(conId.filter((n) => !n.startsWith('test:e2e')), []);
});
