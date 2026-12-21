// «Verificar publicación» (N1 de la segunda ronda): compara lo publicado con lo recalculado.
import { describe, expect, it } from 'vitest';
import { compararPaquete } from '../../src/admin/verificacion';
import { paqueteADoc } from '../../src/admin/modelo';

const canales = [{ id: 1, institucion: 'MAGA', correo: 'info@maga.gob.gt' }, { id: 2, institucion: 'MSPAS', correo: 'x@mspas.gob.gt' }];

describe('compararPaquete', () => {
  it('igual aunque las claves vengan en otro orden', () => {
    const pub = paqueteADoc('canales', canales.map((c) => ({ correo: c.correo, institucion: c.institucion, id: c.id }))).data;
    const nuevo = paqueteADoc('canales', canales).data;
    expect(compararPaquete('canales', pub, nuevo)).toMatchObject({ estado: 'igual', publicados: 2, recalculados: 2, detalle: '' });
  });

  it('un correo forjado en el paquete (lo que hizo el probador) sale como distinto', () => {
    const forjado = paqueteADoc('canales', [{ ...canales[0], correo: 'falso@forjado.test' }, canales[1]]).data;
    const r = compararPaquete('canales', forjado, paqueteADoc('canales', canales).data);
    expect(r.estado).toBe('distinto');
    // m1: nombra el elemento y el campo, con lo publicado y lo que dan los datos del panel.
    expect(r.detalle).toBe('1 diferencia: 1 campo distinto.');
    expect(r.diferencias?.map((d) => d.replace(/ ⟦[^⟧]*⟧/g, ''))).toEqual(['«MAGA» (#1) › Correo: publicado «falso@forjado.test», datos del panel «info@maga.gob.gt»']);
  });

  it('todas las diferencias, primero los registros que están solo de un lado; conteos por clase', () => {
    const muchos = Array.from({ length: 9 }, (_, i) => ({ id: i + 1, institucion: `Inst ${i}`, correo: `c${i}@x.gt` }));
    const pub = paqueteADoc('canales', [...muchos.map((c) => ({ ...c, correo: `otro${c.id}@x.gt` })), { id: 99, institucion: 'Vieja', correo: '' }]).data;
    const r = compararPaquete('canales', pub, paqueteADoc('canales', [...muchos, { id: 50, institucion: 'Nueva', correo: '' }]).data);
    expect(r.detalle).toBe('11 diferencias: 1 registro solo publicado (no está en los datos del panel), 1 registro solo en los datos del panel (sin publicar), 9 campos distintos.');
    expect(r.conteos).toEqual({ soloPublicados: 1, soloPanel: 1, campos: 9 });
    expect(r.diferencias).toHaveLength(11);
    // El registro forjado (solo publicado) va primero aunque esté al final del paquete.
    expect(r.diferencias[0]).toBe('«Vieja» (#99): está publicado y no en los datos del panel');
    expect(r.diferencias[1]).toBe('«Nueva» (#50): está en los datos del panel y no en lo publicado');
    const sinTope = compararPaquete('canales', paqueteADoc('canales', [{ id: 99, institucion: 'Vieja', correo: '' }]).data, paqueteADoc('canales', [{ id: 50, institucion: 'Nueva', correo: '' }]).data);
    expect(sinTope.diferencias).toEqual(['«Vieja» (#99): está publicado y no en los datos del panel', '«Nueva» (#50): está en los datos del panel y no en lo publicado']);
  });

  it('sin publicar y sin recalcular', () => {
    expect(compararPaquete('canales', null, paqueteADoc('canales', canales).data).estado).toBe('sin-publicar');
    expect(compararPaquete('canales', paqueteADoc('canales', canales).data, null).estado).toBe('error');
  });

  it('en un objeto dice qué campos difieren', () => {
    const a = paqueteADoc('ui_config', { kpis: [1, 2], fondos: { a: 1 } }).data;
    const b = paqueteADoc('ui_config', { kpis: [1, 3], fondos: { a: 1 } }).data;
    expect(compararPaquete('ui_config', a, b).diferencias).toEqual(['kpis: publicado «[1,2]», datos del panel «[1,3]»']);
  });
});

describe('íconos con el prefijo largo de Font Awesome 6 (2.ª ronda)', () => {
  it('«fa-solid fa-car» se acepta y se guarda como «fas fa-car»', async () => {
    const { iconoMetricaValido, validarMetrica } = await import('../../src/admin/metricas');
    const { iconoValido } = await import('../../src/admin/ui-config');
    expect(iconoMetricaValido('fa-solid fa-car')).toBe(true);
    expect(iconoValido('fa-brands fa-whatsapp')).toBe(true);
    expect(validarMetrica({ titulo: 'Prueba', valor: '8', icono: 'fa-solid fa-car', activo: true }).icono).toBe('fas fa-car');
  });
});
