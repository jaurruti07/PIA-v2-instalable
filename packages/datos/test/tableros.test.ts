import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  cambiarFiltroTableros, coerceTableros, contarTableros, enlaceTablero, filtrarTableros, FILTROS_TABLEROS_VACIOS,
  normalizarTipoTablero, opcionesInstitucion, opcionesUnidad, valoresKpiTableros
} from '../src/tableros';

const semilla = JSON.parse(readFileSync(new URL('../../../scripts/firebase/datos-iniciales/tableros.json', import.meta.url), 'utf8')) as unknown;

describe('normalizarTipoTablero', () => {
  it.each([
    ['Ministerios', 'Ministerios'], ['ministerio', 'Ministerios'], ['Secretaria', 'Secretarías'], ['SECRETARÍAS', 'Secretarías'],
    ['Gobernación Departamental', 'Gobernaciones Departamentales'], ['', 'Otras dependencias'], [null, 'Otras dependencias'],
    ['Ministerio de Salud', 'Otras dependencias']
  ])('%j -> %j', (entrada, esperado) => {
    expect(normalizarTipoTablero(entrada)).toBe(esperado);
  });
});

describe('coerceTableros', () => {
  it('descarta lo que no es objeto o no tiene nombre, normaliza y ordena', () => {
    const out = coerceTableros([
      null, 'x', { nombre_institucion: '' },
      { id: '7', nombre_institucion: 'Zeta', tipo_dependencia: 'secretaria', link_tablero: 'javascript:alert(1)' },
      { id: 2, nombre_institucion: 'Alfa', estado: '', __proto__: { malo: true } }
    ]);
    expect(out.map((t) => t.nombre_institucion)).toEqual(['Alfa', 'Zeta']);
    expect(out[1]).toMatchObject({ id: 7, tipo_dependencia: 'Secretarías' });
    expect(out[0]?.estado).toBe('Disponible');
    expect(coerceTableros({ no: 'lista' })).toEqual([]);
  });

  it('enlaceTablero solo acepta http(s) absoluto', () => {
    expect(enlaceTablero({ link_tablero: 'https://www.maga.gob.gt/tablero/' })).toBe('https://www.maga.gob.gt/tablero/');
    expect(enlaceTablero({ link_tablero: 'javascript:alert(1)' })).toBe('');
    expect(enlaceTablero({ link_tablero: '/relativa/' })).toBe('');
    expect(enlaceTablero({ link_tablero: 'https://a.gt/"><script>' })).toBe('');
  });
});

describe('con la semilla de desarrollo (82 tableros)', () => {
  const lista = coerceTableros(semilla);

  it('contadores globales iguales al sitio heredado', () => {
    expect(lista).toHaveLength(82);
    const c = contarTableros(lista);
    expect(c).toMatchObject({ total: 82, tableros: 82, ministerios: 28, secretarias: 14, otras: 40 });
    expect(c.instituciones).toBeLessThan(82);
    expect(valoresKpiTableros(lista)).toEqual({
      totalInstituciones: c.instituciones, totalTableros: 82, totalMinisterios: 28, totalSecretarias: 14, totalOtras: 40
    });
  });

  it('búsqueda sin tildes ni mayúsculas en nombre, unidad, siglas, tipo y descripción', () => {
    expect(filtrarTableros(lista, { ...FILTROS_TABLEROS_VACIOS, texto: 'AERONAUTICA' }).map((t) => t.siglas)).toEqual(['MICIVI']);
    expect(filtrarTableros(lista, { ...FILTROS_TABLEROS_VACIOS, texto: 'zzzz' })).toEqual([]);
  });

  it('filtros en cascada: tipo -> institución -> unidad ejecutora', () => {
    const instMin = opcionesInstitucion(lista, 'Ministerios');
    expect(instMin.length).toBeGreaterThan(5);
    const micivi = 'Ministerio de Comunicaciones, Infraestructura y Vivienda';
    expect(instMin).toContain(micivi);
    const unidades = opcionesUnidad(lista, 'Ministerios', micivi);
    expect(unidades.length).toBeGreaterThan(1);

    let f = cambiarFiltroTableros(lista, FILTROS_TABLEROS_VACIOS, 'tipo', 'Ministerios');
    f = cambiarFiltroTableros(lista, f, 'institucion', micivi);
    f = cambiarFiltroTableros(lista, f, 'dependencia', unidades[0] ?? '');
    expect(filtrarTableros(lista, f)).toHaveLength(1);
    // Cambiar el tipo a uno donde la institución no existe limpia institución y unidad.
    f = cambiarFiltroTableros(lista, f, 'tipo', 'Secretarías');
    expect(f).toEqual({ tipo: 'Secretarías', institucion: '', dependencia: '', texto: '' });
  });
});
