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
import { normalizePlate as normalizeModel, plateCandidates as candidatesModel } from '../../js/firebase/model.js';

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

const piaData = loadPiaData();
const normalizeCopy = piaData.normalizePlate;
const candidatesCopy = piaData.plateCandidates;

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
  // Forma de SAT: tipo seguido de un cero (O0, P0, M0, C0...); el cero se quita.
  ['O0-648BCB', 'O-648BCB'],
  ['O0648BCB', 'O-648BCB'],
  ['o0 648 bcb', 'O-648BCB'],
  ['P0-123ABC', 'P-123ABC'],
  ['M0-358FBQ', 'M-358FBQ'],
  ['C0-145BJN', 'C-145BJN'],
  ['MI0-001XYZ', 'MI-001XYZ'],
  ['O1-648BCB', ''],
  ['O00-648BCB', ''],
  // El formato antiguo con cero no se reinterpreta como SAT.
  ['M0-80296', 'M-080296'],
  ['O0123', 'O-0123'],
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

// [entrada, candidatas esperadas]
const CANDIDATAS = [
  ['O-123ABC', ['O-123ABC']],
  ['O0-648BCB', ['O-648BCB']],
  ['M-358FBQ', ['M-358FBQ', 'MO-358FBQ']],
  ['M0-358FBQ', ['M-358FBQ', 'MO-358FBQ']],
  ['MO-471JHC', ['MO-471JHC', 'M-471JHC']],
  ['mo 471 jhc', ['MO-471JHC', 'M-471JHC']],
  ['M-137808', ['M-137808', 'MO-137808']],
  ['MO-51351', ['MO-51351', 'M-51351']],
  ['MI-001XYZ', ['MI-001XYZ']],
  ['P-260327', ['P-260327']],
  ['', []],
  ['<script>', []],
  [null, []],
  [undefined, []]
];

describe('plateCandidates: copia de js/pia-data.js igual a js/firebase/model.js', () => {
  for (const [entrada, esperado] of CANDIDATAS) {
    it(`${JSON.stringify(entrada) ?? 'undefined'} -> ${JSON.stringify(esperado)}`, () => {
      const modelo = candidatesModel(entrada);
      // La copia corre en otro contexto de vm: se compara su JSON para no depender del prototipo de Array.
      const copia = JSON.parse(JSON.stringify(candidatesCopy(entrada)));
      assert.deepEqual(copia, modelo, 'las dos implementaciones difieren');
      assert.deepEqual(modelo, esperado);
      assert.ok(modelo.length <= 2);
      if (modelo.length) assert.equal(modelo[0], normalizeModel(entrada), 'la primera candidata es la placa normalizada');
    });
  }

  it('todas las entradas de la tabla de normalizePlate dan las mismas candidatas en ambas copias', () => {
    for (const [entrada] of CASOS) {
      assert.deepEqual(JSON.parse(JSON.stringify(candidatesCopy(entrada))), candidatesModel(entrada), JSON.stringify(entrada));
    }
  });
});
