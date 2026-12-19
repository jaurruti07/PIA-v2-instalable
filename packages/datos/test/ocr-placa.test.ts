import { describe, expect, it } from 'vitest';
import {
  PUNTAJE_ACIERTO_FUERTE, corregirComoDigito, corregirComoLetra, evaluarCandidatoPlaca,
  extraerCandidatosPlaca, nombreTipoPlaca
} from '../src/ocr-placa';
import { normalizePlate } from '../src/placa';

const primera = (t: Parameters<typeof extraerCandidatosPlaca>[0]) => extraerCandidatosPlaca(t)[0]?.plate;

describe('evaluarCandidatoPlaca', () => {
  it('reconoce la placa estándar exacta con prefijo conocido', () => {
    const [c] = evaluarCandidatoPlaca('O123ABC');
    expect(c).toMatchObject({ plate: 'O-123ABC', prefix: 'O', diffs: 0, score: 92 + 8 + 16 });
  });

  it('corrige O/0 e I/1 según la posición', () => {
    const [c] = evaluarCandidatoPlaca('01Z3A8C');
    // 0→O (letra), 1→1, Z→2 (dígito), 3→3, A, 8→B (letra), C
    expect(c?.plate).toBe('O-123ABC');
    expect(c?.diffs).toBe(3);
    expect(evaluarCandidatoPlaca('PI23ABC')[0]?.plate).toBe('P-123ABC');
    expect(corregirComoLetra('0')).toBe('O');
    expect(corregirComoDigito('I')).toBe('1');
  });

  it('descarta con más de 3 correcciones', () => {
    expect(evaluarCandidatoPlaca('0IZEABC')).toEqual([]);
  });

  it('prefijos de dos y tres letras', () => {
    expect(evaluarCandidatoPlaca('TC901STU').map((c) => c.plate)).toContain('TC-901STU');
    expect(evaluarCandidatoPlaca('DIS123ABC')[0]?.plate).toBe('DIS-123ABC');
  });

  it('formato numérico antiguo', () => {
    expect(evaluarCandidatoPlaca('M123')[0]).toMatchObject({ plate: 'M-123', score: 62 });
    expect(evaluarCandidatoPlaca('TC1234')[0]?.plate).toBe('TC-1234');
    expect(evaluarCandidatoPlaca('CD5O1')[0]).toMatchObject({ plate: 'CD-501', diffs: 1, score: 54 });
    // Limitación heredada (se conserva igual): con 5–6 caracteres la expresión toma siempre dos
    // caracteres de prefijo, así que un tipo de una letra (M8029) no se reconoce.
    expect(evaluarCandidatoPlaca('M8029')).toEqual([]);
    // Igual que el sitio heredado: 7 caracteres solo se leen como formato estándar.
    expect(evaluarCandidatoPlaca('P260327').map((c) => c.plate)).toEqual(['P-260EZT']);
  });

  it('ignora palabras de ruido y basura', () => {
    expect(evaluarCandidatoPlaca('GUATEMALA')).toEqual([]);
    expect(evaluarCandidatoPlaca('ISUZU')).toEqual([]);
    expect(evaluarCandidatoPlaca('ABC')).toEqual([]);
    expect(evaluarCandidatoPlaca(null)).toEqual([]);
    expect(evaluarCandidatoPlaca('XXXXXXXXXXXXXXX')).toEqual([]);
  });

  it('toda placa devuelta es canónica', () => {
    for (const t of ['O123ABC', 'TC901STU', 'DIS123ABC', 'M8029', 'XO123ABCQ', 'O0648BCB']) {
      for (const c of evaluarCandidatoPlaca(t)) expect(normalizePlate(c.plate)).toBe(c.plate);
    }
  });
});

describe('extraerCandidatosPlaca', () => {
  it('quita GUATEMALA / CENTRO AMÉRICA del texto de la placa', () => {
    expect(primera('GUATEMALA\nO 123ABC\nCENTRO AMERICA')).toBe('O-123ABC');
  });

  it('une el prefijo corto de una placa de moto con la línea siguiente', () => {
    expect(primera('M\n789GHI')).toBe('M-789GHI');
  });

  it('suma 12 por cada repetición entre lecturas y usa el peso de la pasada', () => {
    const una = extraerCandidatosPlaca([{ text: 'O-123ABC', weight: 8 }]);
    const dos = extraerCandidatosPlaca([{ text: 'O-123ABC', weight: 8 }, { text: 'O 123 ABC', weight: 8 }]);
    expect(una[0]?.score).toBe(116 + 8);
    expect(dos[0]?.score).toBeGreaterThan(una[0]?.score ?? 0);
    expect(dos[0]?.hits).toBeGreaterThan(1);
    expect(una[0]?.score).toBeGreaterThanOrEqual(PUNTAJE_ACIERTO_FUERTE);
  });

  it('ordena el candidato más plausible primero', () => {
    const lista = extraerCandidatosPlaca(['TOYOTA HILUX', 'P 456 DEF', 'X 456DEF']);
    expect(lista[0]?.plate).toBe('P-456DEF');
    for (let i = 1; i < lista.length; i++) expect(lista[i - 1]!.score).toBeGreaterThanOrEqual(lista[i]!.score);
  });

  it('sin texto útil no hay candidatos', () => {
    expect(extraerCandidatosPlaca('')).toEqual([]);
    expect(extraerCandidatosPlaca(['GUATEMALA', 'CENTRO AMERICA 2024'])).toEqual([]);
    expect(extraerCandidatosPlaca([{ text: '!!! ---' }])).toEqual([]);
  });

  it('nombreTipoPlaca', () => {
    expect(nombreTipoPlaca('O-123ABC')).toBe('Oficial');
    expect(nombreTipoPlaca('ZZ-123')).toBeNull();
  });
});
