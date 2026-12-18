// tests/unit/placa.test.mjs
// El sitio público tiene una COPIA síncrona de normalizePlate dentro de js/pia-data.js (script
// clásico) además de la original en js/firebase/model.js (módulo). Esta prueba verifica que ambas
// den el mismo resultado para una tabla de entradas, y que ese resultado sea el esperado.
//
// Uso: npm run test:unit

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { normalizePlate as normalizeModel } from '../../js/firebase/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Ejecuta js/pia-data.js en un contexto aislado con un window mínimo y devuelve window.PIA_DATA. */
function loadPiaData() {
  const store = new Map();
  const sessionStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); }
  };
  const window = { sessionStorage };
  const context = vm.createContext({ window, setTimeout, clearTimeout, Promise, Map, JSON, Date, String, Object, Error });
  const code = fs.readFileSync(path.join(ROOT, 'js', 'pia-data.js'), 'utf8');
  vm.runInContext(code, context, { filename: 'js/pia-data.js' });
  assert.ok(window.PIA_DATA, 'js/pia-data.js no definió window.PIA_DATA');
  return window.PIA_DATA;
}

const normalizeCopy = loadPiaData().normalizePlate;

// [entrada, resultado esperado]
const CASOS = [
  // Formato vigente: tipo + 3 dígitos + 3 letras.
  ['O-123ABC', 'O-123ABC'],
  ['P-648BCB', 'P-648BCB'],
  ['O123ABC', 'O-123ABC'],
  ['MI-001XYZ', 'MI-001XYZ'],
  ['CD-123ABC', 'CD-123ABC'],
  // Minúsculas, espacios y guiones.
  ['o-123abc', 'O-123ABC'],
  ['  o 123 abc  ', 'O-123ABC'],
  ['O--123-ABC', 'O-123ABC'],
  ['o_123.abc', 'O-123ABC'],
  ['\tP 648 bcb\n', 'P-648BCB'],
  // Formato numérico heredado: tipo + 3 a 6 dígitos.
  ['O-12345', 'O-12345'],
  ['o 123456', 'O-123456'],
  ['P-123', 'P-123'],
  ['O-1234567', ''],
  ['O-12', ''],
  // Basura.
  ['123ABC', ''],
  ['ABCD-123ABC', ''],
  ['O-123AB', ''],
  ['O-123ABCD', ''],
  ['Ñ-123ABC', ''],
  ['<script>', ''],
  ['O-123ABC; DROP', ''],
  // Vacíos y valores que no son texto.
  ['', ''],
  ['   ', ''],
  ['---', ''],
  [null, ''],
  [undefined, ''],
  [123456, '']
];

describe('normalizePlate: copia de js/pia-data.js igual a js/firebase/model.js', () => {
  for (const [entrada, esperado] of CASOS) {
    it(`${JSON.stringify(entrada) ?? 'undefined'} -> ${JSON.stringify(esperado)}`, () => {
      const modelo = normalizeModel(entrada);
      const copia = normalizeCopy(entrada);
      assert.equal(copia, modelo, 'las dos implementaciones difieren');
      assert.equal(modelo, esperado);
    });
  }
});
