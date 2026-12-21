// Búsqueda tolerante de placas del panel y visibilidad publicada (../../src/admin/busqueda-placa.ts).
import { describe, expect, it } from 'vitest';
import { MAX_PLACAS_SIN_TIPO, TIPOS_PLACA, busquedaPlaca, visibilidadDePaquete } from '../../src/admin';

describe('busquedaPlaca', () => {
  it('sin texto: listado normal', () => {
    expect(busquedaPlaca('')).toEqual({ modo: 'todo' });
    expect(busquedaPlaca('   ')).toEqual({ modo: 'todo' });
    expect(busquedaPlaca(undefined)).toEqual({ modo: 'todo' });
  });

  it('número sin tipo: prueba cada tipo del formulario con el mismo número (M y MO incluidos), sin repetir', () => {
    const b = busquedaPlaca('123abc');
    expect(b.modo).toBe('sin-tipo');
    if (b.modo !== 'sin-tipo') return;
    expect(b.placas).toEqual(expect.arrayContaining(['O-123ABC', 'P-123ABC', 'M-123ABC', 'MO-123ABC', 'DIS-123ABC']));
    expect(new Set(b.placas).size).toBe(b.placas.length);
    expect(b.placas).toHaveLength(TIPOS_PLACA.length);
    expect(b.placas.length).toBeLessThanOrEqual(MAX_PLACAS_SIN_TIPO);
    // Con espacios o guion, igual.
    expect(busquedaPlaca(' 123-ABC ')).toEqual(b);
  });

  it('número antiguo sin tipo (3 a 6 dígitos)', () => {
    const b = busquedaPlaca('80296');
    expect(b.modo === 'sin-tipo' && b.placas.includes('M-80296') && b.placas.includes('MO-80296')).toBe(true);
  });

  it('placa completa: prefijo normalizado y M <-> MO como lectura alterna (igual que la consulta pública)', () => {
    expect(busquedaPlaca('o-123abc')).toEqual({ modo: 'prefijo', prefijo: 'O-123ABC', alternas: [] });
    expect(busquedaPlaca('M123ABC')).toEqual({ modo: 'prefijo', prefijo: 'M-123ABC', alternas: ['MO-123ABC'] });
    expect(busquedaPlaca('MO-123ABC')).toEqual({ modo: 'prefijo', prefijo: 'MO-123ABC', alternas: ['M-123ABC'] });
  });

  it('forma de SAT con cero (O0-648BCB = O-648BCB) sigue funcionando', () => {
    expect(busquedaPlaca('O0-648BCB')).toEqual({ modo: 'prefijo', prefijo: 'O-648BCB', alternas: [] });
    expect(busquedaPlaca('M0648BCB')).toEqual({ modo: 'prefijo', prefijo: 'M-648BCB', alternas: ['MO-648BCB'] });
  });

  it('inicio de placa con tipo: prefijo como antes, sin corregir nada', () => {
    expect(busquedaPlaca('o-12')).toEqual({ modo: 'prefijo', prefijo: 'O-12', alternas: [] });
    expect(busquedaPlaca('O')).toEqual({ modo: 'prefijo', prefijo: 'O', alternas: [] });
  });

  it('textos que no son números de placa no se tratan como «sin tipo»', () => {
    expect(busquedaPlaca('12').modo).toBe('prefijo');
    expect(busquedaPlaca('1234567').modo).toBe('prefijo');
    expect(busquedaPlaca('123AB').modo).toBe('prefijo');
  });
});

describe('visibilidadDePaquete', () => {
  it('sin paquete: valores por defecto del catálogo (vehículos oculta)', () => {
    expect(visibilidadDePaquete(null)).toEqual({ directorio: true, vehiculos: false, tableros: true, riesgo: true, canales: true });
  });

  it('usa lo publicado y completa las claves ausentes; ignora valores no booleanos y claves extrañas', () => {
    expect(visibilidadDePaquete({ pages: { vehiculos: true, riesgo: false, canales: 'no', otra: true } }))
      .toEqual({ directorio: true, vehiculos: true, tableros: true, riesgo: false, canales: true });
  });
});
