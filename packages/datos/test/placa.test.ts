// Reglas de placas: packages/datos/src/placa.ts es la única implementación. Las tablas fijan el
// resultado esperado; además se compara con el modelo heredado (js/firebase/model.js, ya borrado) por
// medio de sus resultados congelados (./oraculo-heredado.ts). La copia síncrona de js/pia-data.js daba
// lo mismo que model.js en toda la tabla (comprobado hasta su borrado, el 2026-12-18).

import { describe, expect, it } from 'vitest';
import { formatPlateInput, lecturaSat, normalizePlate, plateCandidates, vehicleDocId } from '../src/placa';
import { heredado } from './oraculo-heredado';

// [entrada, resultado esperado]
const CASOS: [unknown, string][] = [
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
  it.each(CASOS)('%j -> %j (igual que el modelo heredado)', (entrada, esperado) => {
    expect(normalizePlate(entrada)).toBe(esperado);
    expect(heredado('normalizePlate', entrada)).toBe(esperado);
  });
});

const CANDIDATAS: [unknown, string[]][] = [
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
  it.each(CANDIDATAS)('%j -> %j (igual que el modelo heredado)', (entrada, esperado) => {
    expect(plateCandidates(entrada)).toEqual(esperado);
    expect(heredado('plateCandidates', entrada)).toEqual(esperado);
  });

  it('coincide en toda la tabla de normalizePlate', () => {
    for (const [entrada] of CASOS) {
      const nuevo = plateCandidates(entrada);
      expect(nuevo).toEqual(heredado('plateCandidates', entrada));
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

describe('lecturaSat (forma de SAT en el panel)', () => {
  it('una sola lectura para O0, P0, MO0… (se anuncia, no se pregunta)', () => {
    expect(lecturaSat('O0-948QXW')).toEqual({ tipoSat: 'O0', placas: ['O-948QXW'] });
    expect(lecturaSat(' p0 648 bcb ')).toEqual({ tipoSat: 'P0', placas: ['P-648BCB'] });
    expect(lecturaSat('MO0-777QXW')).toEqual({ tipoSat: 'MO0', placas: ['MO-777QXW'] });
  });
  it('M0 tiene dos lecturas, M y MO, en cualquier forma de escribirlo', () => {
    for (const escrita of ['M0-777QXW', 'm0777qxw', 'M0 777 QXW', 'M-0777QXW']) {
      expect(lecturaSat(escrita)).toEqual({ tipoSat: 'M0', placas: ['M-777QXW', 'MO-777QXW'] });
    }
  });
  it('null si no es la forma de SAT (estándar, antiguo, inválido)', () => {
    for (const escrita of ['O-948QXW', 'MO-777QXW', 'M-777QXW', 'M0-80296', '0-001BBH', '', 'xx']) {
      expect(lecturaSat(escrita)).toBeNull();
    }
  });
  it('normalizePlate y plateCandidates no cambian (la búsqueda pública prueba M y MO)', () => {
    expect(normalizePlate('M0-777QXW')).toBe('M-777QXW');
    expect(plateCandidates('M0-777QXW')).toEqual(['M-777QXW', 'MO-777QXW']);
  });
});
