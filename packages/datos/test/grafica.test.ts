import { describe, expect, it } from 'vitest';
import { arcoPastel, envolverTexto, porcionesPastel } from '../src/grafica';

describe('envolverTexto', () => {
  it('parte por palabras sin pasar del máximo', () => {
    expect(envolverTexto('Ministerio de Agricultura Ganadería y Alimentación', 21, 3))
      .toEqual(['Ministerio de', 'Agricultura Ganadería', 'y Alimentación']);
  });
  it('corta con … cuando sobran líneas', () => {
    const l = envolverTexto('Secretaría de Bienestar Social de la Presidencia de la República', 15, 2);
    expect(l).toHaveLength(2);
    expect(l[1]?.endsWith('…')).toBe(true);
    for (const x of l) expect(x.length).toBeLessThanOrEqual(15);
  });
  it('recorta una palabra más larga que el máximo', () => {
    expect(envolverTexto('Supercalifragilístico', 8, 1)).toEqual(['Superca…']);
  });
  it('texto vacío: sin líneas', () => {
    expect(envolverTexto('   ', 10, 2)).toEqual([]);
  });
});

describe('arcoPastel', () => {
  it('un cuarto de vuelta desde arriba hacia la derecha', () => {
    expect(arcoPastel(100, 100, 50, 0, 0.25)).toBe('M 100 100 L 100 50 A 50 50 0 0 1 150 100 Z');
  });
  it('más de media vuelta usa el arco grande', () => {
    expect(arcoPastel(0, 0, 10, 0, 0.75)).toContain(' 0 1 1 ');
  });
  it('vuelta completa: dos semicírculos', () => {
    expect(arcoPastel(10, 10, 5, 0, 1)).toBe('M 10 5 A 5 5 0 1 1 10 15 A 5 5 0 1 1 10 5 Z');
  });
  it('porción vacía: sin trazo', () => {
    expect(arcoPastel(0, 0, 10, 0.3, 0.3)).toBe('');
  });
});

describe('porcionesPastel', () => {
  it('omite ceros y acumula fracciones', () => {
    const p = porcionesPastel([{ valor: 14 }, { valor: 0 }, { valor: 7 }, { valor: 47 }]);
    expect(p).toHaveLength(3);
    expect(p[0]?.desde).toBe(0);
    expect(p.at(-1)?.hasta).toBeCloseTo(1);
    expect(p[1]?.fraccion).toBeCloseTo(7 / 68);
  });
  it('sin total: sin porciones', () => {
    expect(porcionesPastel([{ valor: 0 }])).toEqual([]);
  });
});
