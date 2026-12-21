// Ciclo vigente de Riesgo en el tablero y hora de inicio de la sesión (para cerrarla por antigüedad).
import { describe, expect, it } from 'vitest';
import { resumenCicloRiesgo } from '../../src/admin';
import { momentoInicioSesion } from '../../src/admin/firebase';

const inst = (id: number) => ({ id, siglas: 'X', nombre: `Institución ${id}`, sector: 'Ministerios', estado: 'cumple', nivel: 'Bajo' });

describe('resumenCicloRiesgo', () => {
  it('cuenta las instituciones del año más reciente con datos, no un año fijo', () => {
    const payload = {
      years: {
        '2025': { instituciones: [inst(1), inst(2), inst(3)] },
        '2026': { instituciones: [inst(1)] },
        '2027': { estadoRecoleccion: 'en_proceso', instituciones: [] }
      }
    };
    expect(resumenCicloRiesgo(payload, 99)).toEqual({ total: 1, ciclo: '2026' });
  });

  it('sin paquete o sin instituciones: ciclo null y el total del paquete', () => {
    expect(resumenCicloRiesgo(null, 7)).toEqual({ total: 7, ciclo: null });
    expect(resumenCicloRiesgo({ years: { '2025': { instituciones: [] } } }, 0)).toEqual({ total: 0, ciclo: null });
    expect(resumenCicloRiesgo('basura', null)).toEqual({ total: null, ciclo: null });
  });
});

describe('momentoInicioSesion', () => {
  it('devuelve authTime del token como fecha', async () => {
    const usuario = { getIdTokenResult: () => Promise.resolve({ authTime: 'Sun, 20 Dec 2026 08:00:00 GMT' }) };
    expect((await momentoInicioSesion(usuario))?.toISOString()).toBe('2026-12-20T08:00:00.000Z');
  });

  it('null sin usuario, con fecha inválida o si el token falla (nunca lanza)', async () => {
    expect(await momentoInicioSesion(null)).toBeNull();
    expect(await momentoInicioSesion({ getIdTokenResult: () => Promise.resolve({ authTime: 'no es fecha' }) })).toBeNull();
    expect(await momentoInicioSesion({ getIdTokenResult: () => Promise.reject(new Error('red')) })).toBeNull();
  });
});
