// Función `crearUsuario` (functions/): región y CORS por proyecto desde scripts/firebase/entornos, y el
// sitio público nunca la referencia. La lógica de la función se prueba en
// packages/datos/test/admin/alta-usuario-servidor.test.ts (con dobles) y contra los emuladores.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { opcionesDeProyecto } from '../../functions/src/opciones.ts';
import { entornosFunciones } from '../../functions/scripts/compilar.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('entornos: dev tiene la función en us-east1 y solo los orígenes de su panel', async () => {
  const mapa = await entornosFunciones();
  assert.deepEqual(mapa['pia-dev-6ffaa'], {
    region: 'us-east1', origenesPanel: ['https://pia-dev-6ffaa-admin.web.app', 'https://pia-dev-6ffaa-admin.firebaseapp.com']
  });
  assert.ok(!('pia-portal-integridad' in mapa));
});

test('opciones: CORS exacto por proyecto; emulador solo local; un proyecto sin bloque no se despliega', () => {
  const mapa = { 'pia-dev-6ffaa': { region: 'us-east1', origenesPanel: ['https://pia-dev-6ffaa-admin.web.app'] } };
  assert.deepEqual(opcionesDeProyecto('pia-dev-6ffaa', mapa), { region: 'us-east1', cors: ['https://pia-dev-6ffaa-admin.web.app'] });
  const emu = opcionesDeProyecto('demo-pia', mapa);
  const [local] = emu.cors;
  assert.ok(local instanceof RegExp);
  assert.ok(local.test('http://127.0.0.1:3400') && local.test('http://localhost:5050'));
  assert.ok(!local.test('https://evil.example') && !local.test('http://127.0.0.1.evil.example'));
  assert.throws(() => opcionesDeProyecto('otro-proyecto', mapa), /no tiene bloque/);
  assert.throws(() => opcionesDeProyecto(undefined, mapa), /sin GCLOUD_PROJECT/);
});

test('el sitio público nunca referencia la función ni cloudfunctions.net', () => {
  const malos = [];
  const recorrer = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const ruta = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== '.next' && e.name !== 'out') recorrer(ruta); }
      else if (/\.(ts|tsx|mjs|js|json)$/.test(e.name) && /crearUsuario|cloudfunctions\.net|firebase\/functions/.test(fs.readFileSync(ruta, 'utf8'))) malos.push(path.relative(RAIZ, ruta));
    }
  };
  recorrer(path.join(RAIZ, 'apps', 'publico'));
  assert.deepEqual(malos, []);
});
