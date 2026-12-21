// Auditoría de visitas (Realtime Database): cada compilación admite en connect-src exactamente el
// origen de la base de visitas de su entorno, y solo bases de Firebase por https. Sin base
// configurada (un entorno de muestra sin databaseURL) no se agrega nada y el sitio no registra visitas.
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { politicaCsp as cspPublico } from '../../apps/publico/scripts/csp.mjs';
import { politicaCsp as cspAdmin } from '../../apps/admin/scripts/csp.mjs';
import { resolverEntorno as entornoPublico, validarBaseVisitas } from '../../apps/publico/scripts/entorno.mjs';
import { resolverEntorno as entornoAdmin } from '../../apps/admin/scripts/entorno.mjs';

const connectSrc = (csp) => /connect-src ([^;]+)/.exec(csp)?.[1];

test('emulador: la base de visitas local con su espacio de nombres, en las dos aplicaciones', async () => {
  for (const resolver of [entornoPublico, entornoAdmin]) {
    const e = await resolver('emulador');
    assert.deepEqual(e.baseVisitas, { url: 'http://127.0.0.1:9000', ns: 'demo-pia-default-rtdb' });
  }
  assert.equal(connectSrc(cspPublico({ hashes: [], emulador: true, baseVisitas: 'http://127.0.0.1:9000' })), "'self' http://127.0.0.1:8085 http://127.0.0.1:9000");
  assert.ok(connectSrc(cspAdmin({ hashes: [], emulador: true, baseVisitas: 'http://127.0.0.1:9000' })).endsWith(' http://127.0.0.1:9000'));
});

test('producción: solo el origen exacto de la base (sin ruta ni comodines)', () => {
  const base = 'https://pia-prod-default-rtdb.firebaseio.com/';
  const c = connectSrc(cspPublico({ hashes: [], emulador: false, baseVisitas: base }));
  assert.equal(c, "'self' https://firestore.googleapis.com https://pia-prod-default-rtdb.firebaseio.com");
  assert.ok(!c.includes('*'));
});

const CONFIG_MUESTRA = {
  apiKey: 'AIza-muestra', authDomain: 'muestra.firebaseapp.com', projectId: 'muestra', storageBucket: 'muestra.appspot.com',
  messagingSenderId: '1', appId: '1:1:web:1'
};

test('sin base de visitas: la CSP no cambia y el entorno lo indica con null', async () => {
  assert.equal(connectSrc(cspPublico({ hashes: [], emulador: false })), "'self' https://firestore.googleapis.com");
  assert.equal((await entornoPublico('')).baseVisitas, null);
  // Entorno de muestra sin databaseURL, en una carpeta temporal (no toca scripts/firebase/entornos).
  const dir = await mkdtemp(path.join(tmpdir(), 'pia-entornos-'));
  try {
    await writeFile(path.join(dir, 'muestra.config.js'), `export const firebaseConfig = ${JSON.stringify(CONFIG_MUESTRA)};\n`);
    for (const resolver of [entornoPublico, entornoAdmin]) assert.equal((await resolver('muestra', dir)).baseVisitas, null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('dev: la base de visitas del proyecto de desarrollo entra en la CSP de las dos aplicaciones', async () => {
  for (const resolver of [entornoPublico, entornoAdmin]) {
    const e = await resolver('dev');
    assert.deepEqual(e.baseVisitas, { url: 'https://pia-dev-6ffaa-default-rtdb.firebaseio.com', ns: '' });
  }
  const base = (await entornoPublico('dev')).baseVisitas.url;
  assert.equal(connectSrc(cspPublico({ hashes: [], emulador: false, baseVisitas: base })), `'self' https://firestore.googleapis.com ${base}`);
  assert.ok(connectSrc(cspAdmin({ hashes: [], emulador: false, baseVisitas: base })).endsWith(` ${base}`));
});

test('solo se aceptan bases de Firebase por https', () => {
  assert.equal(validarBaseVisitas('https://x-default-rtdb.firebaseio.com', 'prueba').url, 'https://x-default-rtdb.firebaseio.com');
  assert.equal(validarBaseVisitas('https://x-default-rtdb.europe-west1.firebasedatabase.app', 'prueba').url, 'https://x-default-rtdb.europe-west1.firebasedatabase.app');
  assert.equal(validarBaseVisitas(undefined, 'prueba'), null);
  for (const malo of ['http://x.firebaseio.com', 'https://evil.com', 'https://x.firebaseio.com.evil.com', 'https://x.firebaseio.com/ruta', 'javascript:alert(1)']) {
    assert.throws(() => validarBaseVisitas(malo, 'prueba'), undefined, malo);
  }
});
