// R5-B1 (Luis): un cambio real NUNCA se lee igual antes y después, sea cual sea el carácter. No depende
// de reconocer parecidos (una lista nunca está completa): se prueba la propiedad directamente sobre el
// texto que se lee en pantalla (celdaCambio → textoCelda) y en el CSV (cambiosEnTexto).
import { describe, expect, it } from 'vitest';
import { calcularCambios, cambiosEnTexto, celdaCambio, notasDiferencia, textoCelda } from '../../src/admin/auditoria';
import { detalleBitacoraMarcado, filaBitacora, registroBitacoraMarcado } from '../../src/admin/bitacora';

// Alfabeto de prueba: ASCII que se confunde (l I 1 | O 0 rn m), parecidos fuera de toda lista
// (꞉ ʼ ’ ‑ − ⁄), cirílicas y griegas, ancho completo, invisibles, espacios especiales, combinadas.
const ALFABETO = [
  'a', 'l', 'I', '1', '|', 'O', '0', 'o', 'r', 'n', 'm', ' ', ':', '-', "'", '.',
  '\uA789', '\u02BC', '\u2019', '\u2011', '\u2212', '\u2044', '\u0430', '\u043E', '\u03BF', '\u0399',
  '\uFF4F', '\u200B', '\u2060', '\u00A0', '\u202F', '\u0301', 'é', 'e', 'ñ', '🙂'
];

/** Generador determinista (mulberry32): la prueba da siempre el mismo resultado. */
function azar(semilla: number): () => number {
  let t = semilla >>> 0;
  return () => {
    t = (t + 0x6D2B79F5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function texto(rnd: () => number, max: number): string {
  const n = 1 + Math.floor(rnd() * max);
  let t = '';
  for (let i = 0; i < n; i += 1) t += ALFABETO[Math.floor(rnd() * ALFABETO.length)] ?? 'a';
  return t;
}

/** Variación pequeña de `t`: cambia, agrega o quita un carácter (lo más difícil de ver). */
function variar(rnd: () => number, t: string): string {
  const c = [...t];
  const i = Math.floor(rnd() * (c.length + 1));
  const ch = ALFABETO[Math.floor(rnd() * ALFABETO.length)] ?? 'a';
  const op = rnd();
  if (op < 0.5 && i < c.length) c[i] = ch;
  else if (op < 0.8) c.splice(i, 0, ch);
  else c.splice(Math.min(i, c.length - 1), 1);
  return c.join('');
}

function leidos(a: string, b: string): { pantalla: [string, string]; csv: [string, string] } {
  const cambios = calcularCambios([{ ruta: 'pia_directorio_acceso/d', antes: { direccion: a }, despues: { direccion: b } }]);
  const [antes, despues] = cambios.direccion ?? [null, null];
  const pantalla: [string, string] = [
    textoCelda(celdaCambio(antes, despues, 'antes', 'direccion')),
    textoCelda(celdaCambio(despues, antes, 'despues', 'direccion'))
  ];
  const [izq = '', der = ''] = cambiosEnTexto(cambios).replace(/^[^:]+: /, '').split(' → ');
  return { pantalla, csv: [izq, der] };
}

describe('antes y después de un texto que cambió nunca se leen igual (R5-B1)', () => {
  it('los casos de Luis: ꞉ ʼ ‑ − ⁄ y AIcaldía, con posición y código en pantalla y en el CSV', () => {
    const casos: [string, string, string][] = [
      ['8:00', '8\uA78900', 'U+A789'],
      ['Q’eqchi’', 'Q\u02BCeqchi\u02BC', 'U+02BC'],
      ['1-2', '1\u20112', 'U+2011'],
      ['1-2', '1\u22122', 'U+2212'],
      ['1/2', '1\u20442', 'U+2044'],
      ['Alcaldía', 'AIcaldía', 'U+0049 i mayúscula']
    ];
    for (const [a, b, codigo] of casos) {
      const { pantalla, csv } = leidos(a, b);
      expect(pantalla[0]).not.toBe(pantalla[1]);
      expect(csv[0]).not.toBe(csv[1]);
      expect(pantalla[1]).toContain(codigo);
      expect(csv[1]).toContain(codigo);
      expect(pantalla[1]).toMatch(/⟦posición \d+: .* · \d+ (carácter cambiado|caracteres cambiados)⟧/);
    }
    // Lo distinto va entre corchetes; lo igual queda fuera.
    expect(leidos('Alcaldía', 'AIcaldía').pantalla).toEqual([
      'A[l]caldía ⟦posición 2: «l» U+006C ele minúscula⟧',
      'A[I]caldía ⟦posición 2: «I» U+0049 i mayúscula · 1 carácter cambiado⟧'
    ]);
  });

  it('propiedad: 3 000 pares distintos al azar (cortos, variaciones de un carácter y largos)', () => {
    const rnd = azar(20261220);
    for (let k = 0; k < 3000; k += 1) {
      const a = texto(rnd, k % 10 === 0 ? 400 : 12);
      const b = k % 3 === 0 ? texto(rnd, 12) : variar(rnd, a);
      if (a === b || !b) continue;
      const { pantalla, csv } = leidos(a, b);
      expect(pantalla[0], JSON.stringify([a, b])).not.toBe(pantalla[1]);
      expect(csv[0], JSON.stringify([a, b])).not.toBe(csv[1]);
    }
  });
});

describe('6.ª ronda (Luis): marcas enteras, vacío legible', () => {
  const pantalla = (a: string, b: string) => {
    const c = calcularCambios([{ ruta: 'pia_canales_integridad/c1', antes: { direccion: a }, despues: { direccion: b } }]);
    const [antes, despues] = c.direccion ?? [null, null];
    return [textoCelda(celdaCambio(antes, despues, 'antes', 'direccion')), textoCelda(celdaCambio(despues, antes, 'despues', 'direccion'))];
  };

  it('dos marcas que difieren en un dígito no se anidan: se resalta la marca entera', () => {
    const [a, b] = pantalla('zona\u20091', 'zona\u2002 1');
    expect(a).not.toMatch(/\[U\+200\[/);
    expect(b).not.toMatch(/\[U\+200\[/);
    expect(a).toContain('[[U+2009 espacio especial]]');
    expect(b).toContain('[[U+2002 espacio especial] ]');
  });

  it('un valor vacío con aviso de apariencia se lee «(vacío)» en pantalla y en el CSV', () => {
    const c = calcularCambios([{ ruta: 'pia_canales_integridad/c1', antes: { otro: ' ' }, despues: { otro: '' } }]);
    const [antes, despues] = c.otro ?? [null, null];
    expect(textoCelda(celdaCambio(despues, antes, 'despues', 'otro'))).toMatch(/^\(vacío\)/);
    expect(cambiosEnTexto(c)).toMatch(/→ \(vacío\)/);
  });
});

describe('7.ª ronda (Luis): caracteres fuera del teclado en el nombre, el detalle y las notas', () => {
  const nombre = 'LUIS-Tab R7 Q\u02BCeqchi\u02BC 8\uA78900';

  it('el nombre del registro y el detalle nombran «ʼ» U+02BC y «꞉» U+A789; el español normal queda igual', () => {
    const r = registroBitacoraMarcado({ target: nombre, recordId: '1' });
    expect(r).toContain('U+02BC');
    expect(r).toContain('U+A789');
    expect(registroBitacoraMarcado({ target: 'Ministerio de Educación — Guatemala, N.º 5 «MINEDUC»', recordId: '1' })).toBe('Ministerio de Educación — Guatemala, N.º 5 «MINEDUC»');
    expect(detalleBitacoraMarcado(`Registro «${nombre}» actualizado`)).toContain('U+A789');
  });

  it('la exportación lleva el nombre y el detalle marcados', () => {
    const fila = filaBitacora({
      id: 'x', userOid: 'u', user: 'a@b.gt', userRole: 'admin', action: 'ACTUALIZACIÓN', module: 'tableros', target: nombre,
      recordId: '1', details: `Tablero «${nombre}»`, timestamp: '2026-12-21T08:00:00.000Z', cambios: {}, cambiosDeclarados: {}, valores: null, rutas: []
    });
    expect(fila[6]).toContain('U+02BC');
    expect(fila[8]).toContain('U+A789');
  });

  it('un tramo largo nombra todos sus caracteres fuera de lo común, no solo el primero', () => {
    const [, despues] = notasDiferencia('LUIS-Tab R7 Queqchi 8:00', nombre);
    expect(despues).toContain('U+02BC');
    expect(despues).toContain('U+A789');
    expect(despues).not.toContain('el primero');
    const [, sinRaros] = notasDiferencia('abcdefghijklmnop', 'zyxwvutsrqponmlk');
    expect(sinRaros).toContain('el primero');
    const muchos = [...'αβγδεζηθ'].join('');
    expect(notasDiferencia('abcdefghij', muchos)[1]).toMatch(/y 2 más/);
  });
});

describe('8.ª ronda (Luis): marcas en todo valor guardado que muestra la bitácora', () => {
  const nombre = 'LUIS-Tab R8 Q\u02BCeqchi\u02BC 8\uA78900';

  it('alta: «(no existía) → …» marca U+02BC y U+A789 en la celda y en el CSV', () => {
    const cambios = calcularCambios([{ ruta: 'pia_tableros_gobierno/tab_83', antes: null, despues: { nombre_institucion: nombre, dependencia: 'zona\u202f1' } }]);
    const texto = cambiosEnTexto(cambios);
    expect(texto).toContain('U+02BC');
    expect(texto).toContain('U+A789');
    expect(texto).toContain('U+202F');
    const c = cambios.nombre_institucion;
    const celda = celdaCambio(c?.[1] ?? null, c?.[0] ?? null, 'despues', 'nombre_institucion');
    expect(textoCelda(celda)).toContain('U+A789');
  });

  it('baja: el valor que deja de existir también va marcado', () => {
    const cambios = calcularCambios([{ ruta: 'pia_tableros_gobierno/tab_83', antes: { nombre_institucion: nombre }, despues: null }]);
    expect(cambiosEnTexto(cambios)).toContain('U+02BC');
  });

  it('nombre del registro con U+202F guardado: el nombre de la entrada usa lo escrito y se marca', async () => {
    const { conValoresGuardados } = await import('../../src/admin/firebase/auditoria');
    const e = conValoresGuardados({ action: 'ACTUALIZACIÓN', module: 'tableros', target: `${nombre} · zona 1-sur`, details: 'Tablero «zona 1-sur»' },
      [{ dependencia: 'zona\u202f1-sur', nombre_institucion: nombre }]);
    expect(e.target).toBe(`${nombre} · zona\u202f1-sur`);
    expect(e.details).toBe('Tablero «zona\u202f1-sur»');
    expect(registroBitacoraMarcado({ target: e.target ?? '', recordId: 'tab_83' })).toContain('[U+202F');
  });
});
