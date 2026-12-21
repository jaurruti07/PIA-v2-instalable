// Google Analytics 4 (docs/google-analytics.md): la CSP del sitio público abre EXACTAMENTE los orígenes
// que Google publica para GA4 sin funciones publicitarias, y solo si la compilación tiene ID de medición.
// El panel nunca los lleva. El ID sale de firebaseConfig.measurementId del entorno.
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { ORIGENES_ANALITICA, politicaCsp as cspPublico } from '../../apps/publico/scripts/csp.mjs';
import { politicaCsp as cspAdmin } from '../../apps/admin/scripts/csp.mjs';
import { resolverEntorno, validarIdMedicion } from '../../apps/publico/scripts/entorno.mjs';
import { resolverEntorno as entornoAdmin } from '../../apps/admin/scripts/entorno.mjs';

const directiva = (csp, nombre) => new RegExp(`(?:^|; )${nombre} ([^;]+)`).exec(csp)?.[1];
const GOOGLE = /google/;

test('con ID: script-src y connect-src llevan exactamente los orígenes de Google; img-src no cambia', () => {
  assert.deepEqual(ORIGENES_ANALITICA, {
    script: ['https://www.googletagmanager.com'],
    connect: ['https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.google.com']
  });
  const sin = cspPublico({ hashes: ['abc'], emulador: false, baseVisitas: 'https://x-default-rtdb.firebaseio.com' });
  const con = cspPublico({ hashes: ['abc'], emulador: false, baseVisitas: 'https://x-default-rtdb.firebaseio.com', analitica: true });
  assert.equal(directiva(con, 'script-src'), "'self' 'wasm-unsafe-eval' https://www.googletagmanager.com 'sha256-abc'");
  assert.equal(directiva(con, 'connect-src'),
    "'self' https://firestore.googleapis.com https://x-default-rtdb.firebaseio.com https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com");
  assert.equal(directiva(con, 'img-src'), directiva(sin, 'img-src'));
  // Todo lo demás, idéntico.
  for (const d of ['default-src', 'style-src', 'font-src', 'worker-src', 'frame-src', 'object-src', 'base-uri', 'form-action']) {
    assert.equal(directiva(con, d), directiva(sin, d), d);
  }
  assert.ok(!con.includes('unsafe-inline') && !con.includes("'unsafe-eval'"));
});

test('sin ID: ningún origen de Google más allá de Firestore', () => {
  const csp = cspPublico({ hashes: [], emulador: false });
  assert.ok(!/googletagmanager|google-analytics|\*\.google\.com/.test(csp));
  assert.equal(directiva(csp, 'script-src'), "'self' 'wasm-unsafe-eval'");
});

test('el panel nunca lleva Google Analytics', async () => {
  const csp = cspAdmin({ hashes: [], emulador: false, baseVisitas: 'https://x-default-rtdb.firebaseio.com' });
  assert.ok(!/googletagmanager|google-analytics/.test(csp));
  const dev = await entornoAdmin('dev');
  assert.ok(!('measurementId' in dev.firebaseConfig), 'el panel no recibe measurementId');
});

const CONFIG_MUESTRA = {
  apiKey: 'AIza-muestra', authDomain: 'muestra.firebaseapp.com', projectId: 'muestra', storageBucket: 'muestra.appspot.com',
  messagingSenderId: '1', appId: '1:1:web:1'
};

async function conEntornos(archivos, f) {
  const dir = await mkdtemp(path.join(tmpdir(), 'pia-entornos-ga-'));
  try {
    for (const [nombre, cfg] of Object.entries(archivos)) {
      await writeFile(path.join(dir, `${nombre}.config.js`), `export const firebaseConfig = ${JSON.stringify(cfg)};\n`);
    }
    await f(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('measurementId por entorno: dev tiene el suyo; sin él, vacío; el de ejemplo o uno inválido detienen la compilación', async () => {
  assert.equal((await resolverEntorno('dev')).idMedicion, 'G-FN8KXVPJLK');
  assert.equal((await resolverEntorno('')).idMedicion, '');
  assert.equal((await resolverEntorno('emulador')).idMedicion, '');
  await conEntornos({
    sinid: CONFIG_MUESTRA,
    conid: { ...CONFIG_MUESTRA, measurementId: 'G-ABC123XYZ' },
    ejemplo: { ...CONFIG_MUESTRA, measurementId: 'G-XXXXXXXXXX' },
    malo: { ...CONFIG_MUESTRA, measurementId: 'G-abc"><script>' }
  }, async (dir) => {
    assert.equal((await resolverEntorno('sinid', dir)).idMedicion, '');
    assert.equal((await resolverEntorno('conid', dir)).idMedicion, 'G-ABC123XYZ');
    assert.ok(!('measurementId' in (await resolverEntorno('conid', dir)).firebaseConfig), 'el ID no viaja en firebaseConfig');
    await assert.rejects(resolverEntorno('ejemplo', dir), /valor de ejemplo/);
    await assert.rejects(resolverEntorno('malo', dir), /G-XXXXXXXXXX/);
  });
  assert.equal(validarIdMedicion(undefined, 'x'), '');
});

test('PIA_GA_PRUEBA (ID de prueba de las e2e): solo con el emulador', async () => {
  const antes = process.env.PIA_GA_PRUEBA;
  process.env.PIA_GA_PRUEBA = 'G-PRUEBAE2E0';
  try {
    assert.equal((await resolverEntorno('emulador')).idMedicion, 'G-PRUEBAE2E0');
    await assert.rejects(resolverEntorno('dev'), /solo se admite con --entorno emulador/);
    await assert.rejects(resolverEntorno(''), /solo se admite con --entorno emulador/);
  } finally {
    if (antes === undefined) delete process.env.PIA_GA_PRUEBA; else process.env.PIA_GA_PRUEBA = antes;
  }
});

test('las e2e compilan con el ID de prueba (package.json → test:e2e)', async () => {
  const { readFile } = await import('node:fs/promises');
  const pkg = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8'));
  assert.match(pkg.scripts['test:e2e'], /PIA_GA_PRUEBA=G-PRUEBAE2E0 npm run build:publico -- --entorno emulador/);
  assert.ok(!GOOGLE.test(pkg.scripts.emulators), '`npm run emulators` (desarrollo local) se compila sin Google Analytics');
});
