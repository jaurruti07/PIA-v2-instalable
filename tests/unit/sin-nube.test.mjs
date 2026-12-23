// Versión autoalojada: las dos aplicaciones hablan solo con su propio servidor. Ningún archivo de las
// apps menciona Firebase ni sus servicios (tampoco los textos que lee la persona), @pia/datos no los
// importa, y el sitio público no contiene nada de la API ni de las operaciones del panel.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

async function archivos(...carpetas) {
  const lista = [];
  for (const c of carpetas) {
    for (const e of await readdir(path.join(RAIZ, c), { recursive: true, withFileTypes: true })) {
      if (e.isFile() && /\.(ts|tsx|mjs|js|json|css)$/.test(e.name)) lista.push(path.join(e.parentPath, e.name));
    }
  }
  return lista;
}

/** Archivos que contienen el patrón, con la primera línea donde aparece. */
async function conPatron(lista, patron) {
  const halladas = [];
  for (const f of lista) {
    const linea = (await readFile(f, 'utf8')).split('\n').findIndex((l) => patron.test(l));
    if (linea >= 0) halladas.push(`${path.relative(RAIZ, f)}:${linea + 1}`);
  }
  return halladas;
}

const NUBE = /firebase|firestore|googleapis|cloudfunctions|google cloud|realtime database|admin sdk|\bblaze\b/i;

test('las apps no mencionan Firebase ni sus servicios (código y textos)', async () => {
  const fuentes = await archivos('apps/publico/src', 'apps/publico/messages', 'apps/admin/src');
  assert.ok(fuentes.length > 100);
  assert.deepEqual(await conPatron(fuentes, NUBE), []);
});

test('el manual de usuario no menciona Firebase ni sus servicios', async () => {
  assert.ok(!NUBE.test(await readFile(path.join(RAIZ, 'docs/manual-de-usuario.md'), 'utf8')));
});

test('@pia/datos no importa Firebase ni lleva direcciones de sus servicios', async () => {
  const fuentes = await archivos('packages/datos/src');
  assert.deepEqual(await conPatron(fuentes, /from '(?:firebase|firebase-admin|@firebase)|import\('firebase|googleapis\.com|firebaseio\.com|cloudfunctions\.net/), []);
});

test('ninguna dependencia de Firebase en las apps', async () => {
  for (const app of ['publico', 'admin']) {
    const pkg = JSON.parse(await readFile(path.join(RAIZ, 'apps', app, 'package.json'), 'utf8'));
    const nombres = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    assert.deepEqual(nombres.filter((n) => /firebase/.test(n)), [], app);
  }
});

test('el sitio público no contiene la API del panel ni sus operaciones', async () => {
  const fuentes = await archivos('apps/publico/src');
  assert.deepEqual(await conPatron(fuentes, /\/api\/admin|@pia\/datos\/admin|crearUsuario|crearAdminDataRest|crearSesionRest/), []);
});
