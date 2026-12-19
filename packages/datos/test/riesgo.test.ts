import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  alternarAnioComparacion, anioMasRecienteConDatos, aniosComparacionIniciales, aniosSelector, coerceRiesgo, datosComparacion,
  distribucionRiesgo, estadoCgc, estadoRecoleccion, filtrarRiesgo, FILTROS_RIESGO_VACIOS, nivelVisibleRiesgo, nombresRiesgo,
  resumenRiesgo, sectoresRiesgo, siglasVisibles, valoresKpiRiesgo, type InstitucionRiesgo
} from '../src/riesgo';

const semilla = coerceRiesgo(JSON.parse(readFileSync(new URL('../../../scripts/firebase/datos-iniciales/riesgo.json', import.meta.url), 'utf8')));

const inst = (p: Partial<InstitucionRiesgo>): InstitucionRiesgo => ({
  id: 1, siglas: 'X', nombre: 'Inst', sector: 'Ministerios', estado: 'no_cumple', nivel: 'Básico',
  checks: { identificacion: false, analisis: false, presentacion: false }, buenasPracticas: false, verificacionCGC: '', fechaActualizacion: '', ...p
});

describe('coerceRiesgo', () => {
  it('descarta años no numéricos, claves peligrosas, instituciones sin nombre y tipos inesperados', () => {
    const raw = JSON.parse('{"years":{"2025":{"instituciones":[{"id":1,"nombre":"A","checks":{"analisis":"si"}},{"nombre":""},5]},"__proto__":{"instituciones":[]},"malo":{}},"riesgosFrecuentes":[{"texto":"R","icono":"x"},{"texto":""},null]}');
    const d = coerceRiesgo(raw);
    expect(Object.keys(d.years)).toEqual(['2025']);
    expect(d.years['2025']?.instituciones).toHaveLength(1);
    expect(d.years['2025']?.instituciones[0]?.checks.analisis).toBe(false);
    expect(d.riesgosFrecuentes).toHaveLength(1);
    expect(coerceRiesgo(null)).toEqual({ years: {}, riesgosFrecuentes: [] });
  });
});

describe('con la semilla de desarrollo', () => {
  it('año por defecto, años del selector y estados de recolección', () => {
    expect(anioMasRecienteConDatos(semilla)).toBe('2025');
    expect(aniosSelector(semilla)).toEqual(['2025', '2026', '2027', '2028']);
    expect(estadoRecoleccion(semilla, '2025')).toBe('completado');
    expect(estadoRecoleccion(semilla, '2026')).toBe('en_proceso');
    expect(estadoRecoleccion(semilla, '2029')).toBe('no_iniciado');
  });

  it('resumen del año 2025 (68 instituciones) igual al heredado', () => {
    const r = resumenRiesgo(semilla.years['2025']?.instituciones ?? []);
    expect(r).toMatchObject({ total: 68, cumple: 14, parcial: 7, enProceso: 47, pctCumple: 21, pctParcial: 10, pctEnProceso: 69 });
    expect(valoresKpiRiesgo(semilla.years['2025']?.instituciones ?? [], '2025')).toMatchObject({ totalInstituciones: 68, pctCumplen: 21, cicloActivo: '2025' });
  });

  it('filtros del catálogo y opciones', () => {
    const insts = semilla.years['2025']?.instituciones ?? [];
    expect(sectoresRiesgo(insts)).toEqual(['Gobernaciones', 'Ministerios', 'Otras dependencias', 'Secretarías']);
    expect(filtrarRiesgo(insts, { ...FILTROS_RIESGO_VACIOS, sector: 'Ministerios' })).toHaveLength(14);
    expect(filtrarRiesgo(insts, { ...FILTROS_RIESGO_VACIOS, estado: 'parcial' })).toHaveLength(7);
    expect(filtrarRiesgo(insts, { ...FILTROS_RIESGO_VACIOS, texto: ' maga ' }).map((i) => i.siglas)).toEqual(['MAGA']);
    expect(filtrarRiesgo(insts, FILTROS_RIESGO_VACIOS, new Set([1, 2]))).toHaveLength(2);
    expect(nombresRiesgo(insts, 'Ministerios')).toHaveLength(14);
  });

  it('gráfica comparativa ordenada por nivel y distribución', () => {
    const d = datosComparacion(semilla, ['2025'], FILTROS_RIESGO_VACIOS);
    expect(d.instituciones).toHaveLength(68);
    const niveles = d.instituciones.map((n) => d.valores.get(n)?.['2025']?.nivel);
    expect(niveles.slice(0, 14).every((n) => n === 'Avanzado')).toBe(true);
    expect(niveles.at(-1)).toBe('Básico');
    expect(d.valores.get(d.instituciones[0] ?? '')?.['2025']?.pct).toBe(100);
    expect(distribucionRiesgo(semilla, '2025', FILTROS_RIESGO_VACIOS)).toEqual({ cumple: 14, parcial: 7, enProceso: 47, total: 68 });
  });
});

describe('reglas de presentación', () => {
  it('nivel visible, CGC y siglas', () => {
    expect(nivelVisibleRiesgo(inst({ estado: 'parcial', nivel: 'Avanzado' }))).toBe('Intermedio');
    expect(nivelVisibleRiesgo(inst({ estado: 'cumple', nivel: 'Avanzado' }))).toBe('Avanzado');
    expect(nivelVisibleRiesgo(inst({ nivel: 'Otro' }))).toBe('Básico');
    expect(estadoCgc('Completado')).toBe('completado');
    expect(estadoCgc('<b>x</b>')).toBe('sin_dato');
    expect(siglasVisibles(inst({ siglas: 'N/A' }))).toBe('');
  });

  it('selección de años: mínimo 1, máximo 3', () => {
    expect(aniosComparacionIniciales(semilla, '2025')).toEqual(['2025']);
    expect(aniosComparacionIniciales(semilla, '2026')).toEqual(['2025', '2026']);
    let s = ['2025'];
    s = alternarAnioComparacion(s, '2025');
    expect(s).toEqual(['2025']);
    s = alternarAnioComparacion(alternarAnioComparacion(alternarAnioComparacion(s, '2027'), '2026'), '2028');
    expect(s).toEqual(['2025', '2026', '2027']);
    expect(alternarAnioComparacion(s, '2026')).toEqual(['2025', '2027']);
  });
});
