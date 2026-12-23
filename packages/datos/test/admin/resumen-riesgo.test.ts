// Ciclo vigente de Riesgo en el tablero.
import { describe, expect, it } from 'vitest';
import { resumenCicloRiesgo } from '../../src/admin';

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
