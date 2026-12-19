// Las reglas de placas tienen tres implementaciones mientras dure la migración:
//   - packages/datos/src/placa.ts       (fuente única del sitio nuevo)
//   - js/firebase/model.js              (panel de administración heredado)
//   - js/pia-data.js                    (páginas heredadas, script clásico)
// Esta prueba verifica que las tres den exactamente el mismo resultado.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { formatPlateInput, normalizePlate, plateCandidates, vehicleDocId } from '../src/placa';
import { normalizePlate as normalizeModel, plateCandidates as candidatesModel } from '../../../js/firebase/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

interface LegacyPiaData {
  normalizePlate(raw: unknown): string;
  plateCandidates(raw: unknown): string[];
}

function loadLegacyPiaData(): LegacyPiaData {
  const window: { sessionStorage: Storage | Record<string, unknown>; PIA_DATA?: LegacyPiaData } = { sessionStorage: {} };
  const context = vm.createContext({ window, setTimeout, clearTimeout, Promise, Map, JSON, Date, String, Object, Error });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'pia-data.js'), 'utf8'), context, { filename: 'js/pia-data.js' });
  if (!window.PIA_DATA) throw new Error('js/pia-data.js no definió window.PIA_DATA');
  return window.PIA_DATA;
}

const legacy = loadLegacyPiaData();
const modelNormalize = normalizeModel as (raw: unknown) => string;
const modelCandidates = candidatesModel as (raw: unknown) => string[];

// [entrada, resultado esperado] (misma tabla que tests/unit/placa.test.mjs)
const CASOS: Array<[unknown, string]> = [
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

describe('normalizePlate', () => {
  it.each(CASOS)('%j -> %j (igual en las tres implementaciones)', (entrada, esperado) => {
    expect(normalizePlate(entrada)).toBe(esperado);
    expect(modelNormalize(entrada)).toBe(esperado);
    expect(legacy.normalizePlate(entrada)).toBe(esperado);
  });
});

const CANDIDATAS: Array<[unknown, string[]]> = [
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

describe('plateCandidates', () => {
  it.each(CANDIDATAS)('%j -> %j (igual en las tres implementaciones)', (entrada, esperado) => {
    expect(plateCandidates(entrada)).toEqual(esperado);
    expect(modelCandidates(entrada)).toEqual(esperado);
    expect(JSON.parse(JSON.stringify(legacy.plateCandidates(entrada)))).toEqual(esperado);
  });

  it('coincide en toda la tabla de normalizePlate', () => {
    for (const [entrada] of CASOS) {
      const nuevo = plateCandidates(entrada);
      expect(nuevo).toEqual(modelCandidates(entrada));
      expect(nuevo.length).toBeLessThanOrEqual(2);
      if (nuevo.length) expect(nuevo[0]).toBe(normalizePlate(entrada));
    }
  });
});

describe('vehicleDocId y formatPlateInput', () => {
  it('arma el ID del documento solo para placas válidas', () => {
    expect(vehicleDocId('o0-648bcb')).toBe('veh_O-648BCB');
    expect(vehicleDocId('<script>')).toBe('');
  });
  it('agrega el guion mientras se escribe', () => {
    expect(formatPlateInput('o123abc')).toBe('O-123ABC');
    expect(formatPlateInput(' tc 901 stu ')).toBe('TC-901STU');
    expect(formatPlateInput('')).toBe('');
  });
});
