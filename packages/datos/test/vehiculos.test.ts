import { describe, expect, it } from 'vitest';
import type { InstitucionVehicular } from '../src/tipos';
import {
  CRITERIOS_VEHICULARES, FILTROS_VACIOS, calcularSemaforo, estadoCriterio, filasCatalogo, filtrarCatalogo,
  ordenarCatalogo, paginar, resumenCriterios, sectoresDelCatalogo
} from '../src/vehiculos';

function inst(nombre: string, cumplidos: number, extra: Partial<InstitucionVehicular> = {}): InstitucionVehicular {
  const criterios: InstitucionVehicular['criterios'] = {};
  CRITERIOS_VEHICULARES.forEach((k, i) => {
    criterios[k] = { label: k, cumple: i < cumplidos, docUrl: null, docNombre: '' };
  });
  return { id: nombre, nombre, siglas: nombre.slice(0, 3).toUpperCase(), sector: 'Ministerios', criterios, documentosPublicos: [], ...extra };
}

describe('criterios y semáforo', () => {
  it('estadoCriterio: ausente = no cumple; proceso y parcial = en proceso', () => {
    expect(estadoCriterio(undefined)).toBe('nocumple');
    expect(estadoCriterio({ label: '', cumple: false, estado: 'parcial', docUrl: null, docNombre: '' })).toBe('proceso');
    expect(estadoCriterio({ label: '', cumple: false, estado: 'cumple', docUrl: null, docNombre: '' })).toBe('cumple');
  });

  it('resumenCriterios clasifica 7/7, 1–6 y 0', () => {
    expect(resumenCriterios(inst('a', 7))).toMatchObject({ cumplidos: 7, pendientes: 0, porcentaje: 100, nivel: 'cumple' });
    expect(resumenCriterios(inst('b', 3))).toMatchObject({ cumplidos: 3, porcentaje: 42.86, nivel: 'proceso' });
    expect(resumenCriterios(inst('c', 0)).nivel).toBe('nocumple');
    expect(resumenCriterios({ criterios: {} }).nivel).toBe('nocumple');
  });

  it('calcularSemaforo cuenta niveles y el porcentaje general', () => {
    const s = calcularSemaforo([inst('a', 7), inst('b', 3), inst('c', 0), inst('d', 0)]);
    expect(s).toMatchObject({ cumple: 1, proceso: 1, nocumple: 2, total: 4, porcentajeGeneral: 35.71 });
    expect(s.proporcion.nocumple).toBe(50);
    expect(calcularSemaforo([]).porcentajeGeneral).toBe(0);
  });
});

describe('catálogo', () => {
  const lista = [
    inst('Ministerio de Educación', 7, { totalVehiculos: 120, documentosPublicos: [{ tipo: 'x', titulo: 'y', url: 'https://a' }] }),
    inst('Secretaría de Bienestar', 2, { sector: 'Secretarías', totalVehiculos: 0 }),
    inst('Gobernación de Petén', 0, { sector: 'Gobernaciones', totalVehiculos: 5 })
  ];
  const filas = filasCatalogo(lista);

  it('filtra por texto sin tildes, sector, nivel, registro, documentos y criterio', () => {
    expect(filtrarCatalogo(filas, { ...FILTROS_VACIOS, texto: 'educacion' }).map((f) => f.nombre)).toEqual(['Ministerio de Educación']);
    expect(filtrarCatalogo(filas, { ...FILTROS_VACIOS, sector: 'Secretarías' })).toHaveLength(1);
    expect(filtrarCatalogo(filas, { ...FILTROS_VACIOS, nivel: 'nocumple' })[0]?.nombre).toBe('Gobernación de Petén');
    expect(filtrarCatalogo(filas, { ...FILTROS_VACIOS, registro: 'pendiente' }).map((f) => f.nombre)).toEqual(['Secretaría de Bienestar']);
    expect(filtrarCatalogo(filas, { ...FILTROS_VACIOS, documentos: 'con_docs' })).toHaveLength(1);
    expect(filtrarCatalogo(filas, { ...FILTROS_VACIOS, criterio: 'registro_interno' })).toHaveLength(2);
  });

  it('ordena números como números (incluido el cero) y texto en español', () => {
    expect(ordenarCatalogo(filas, { columna: 'total', direccion: 'asc' }).map((f) => f.total)).toEqual([0, 5, 120]);
    expect(ordenarCatalogo(filas, { columna: 'nombre', direccion: 'desc' })[0]?.nombre).toBe('Secretaría de Bienestar');
  });

  it('pagina y corrige páginas fuera de rango', () => {
    const p = paginar([1, 2, 3, 4, 5], 9, 2);
    expect(p).toEqual({ filas: [5], pagina: 3, totalPaginas: 3 });
    expect(paginar([], 1, 10)).toEqual({ filas: [], pagina: 1, totalPaginas: 1 });
  });

  it('lista los sectores presentes', () => {
    expect(sectoresDelCatalogo(lista)).toEqual(['Gobernaciones', 'Ministerios', 'Secretarías']);
  });
});

describe('coerceInstitucion', () => {
  it('lee la marca antigua de "en proceso" y descarta claves peligrosas', async () => {
    const { coerceInstitucion } = await import('../src/validacion');
    const raw = JSON.parse('{"nombre":"X","criterios":{"registro_interno":{"cumple":false,"en_proceso":true},"__proto__":{"cumple":true}}}') as unknown;
    const inst = coerceInstitucion(raw);
    expect(inst && estadoCriterio(inst.criterios.registro_interno)).toBe('proceso');
    expect(Object.keys(inst?.criterios ?? {})).toEqual(['registro_interno']);
  });
});
