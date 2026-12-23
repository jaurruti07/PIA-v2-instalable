// Lecturas del sitio público contra su servidor, solas y con createPortalData encima.
import { describe, expect, it } from 'vitest';
import { createPortalData } from '../../src';
import { createRestBackend } from '../../src/autoalojado';
import { json, servidorSimulado } from './servidor-simulado';

describe('createRestBackend', () => {
  it('paquete: valida el ETag con el servidor en cada lectura (no-cache) y no manda cookies', async () => {
    const s = servidorSimulado({ 'GET /api/publico/paquetes/portal': json({ a: 1 }) });
    expect(await createRestBackend({ fetch: s.fetch }).fetchBundle('portal')).toEqual({ a: 1 });
    expect(s.ultimo().init).toMatchObject({ cache: 'no-cache', credentials: 'omit' });
  });

  it('404: no existe (null); otro estado: error', async () => {
    const s = servidorSimulado({ 'GET /api/publico/paquetes/portal': [json(null, 404), json({}, 503)] });
    const b = createRestBackend({ fetch: s.fetch });
    expect(await b.fetchBundle('portal')).toBeNull();
    await expect(b.fetchBundle('portal')).rejects.toThrow('503');
  });

  it('lee la respuesta completa también con 404 y con error: no deja la conexión ocupada', async () => {
    for (const estado of [404, 503]) {
      const r = new Response('{"error":{}}', { status: estado });
      await createRestBackend({ fetch: () => Promise.resolve(r) }).fetchBundle('portal').catch(() => null);
      expect(r.bodyUsed, String(estado)).toBe(true);
    }
  });

  it('una clave que no es pública ni se pide', async () => {
    const s = servidorSimulado({});
    expect(await createRestBackend({ fetch: s.fetch }).fetchBundle('pia_users_roles' as never)).toBeNull();
    expect(s.pedidos).toEqual([]);
  });

  it('vehículo: la placa va codificada y la respuesta no se guarda', async () => {
    const s = servidorSimulado({ 'GET /api/publico/vehiculos/O-123ABC': json({ plate: 'O-123ABC' }), 'GET /api/publico/vehiculos/a%2F..%2Fb': json(null, 404) });
    const b = createRestBackend({ fetch: s.fetch });
    expect(await b.fetchVehicle('O-123ABC', {})).toEqual({ plate: 'O-123ABC' });
    expect(s.ultimo().init.cache).toBe('no-store');
    expect(await b.fetchVehicle('a/../b', {})).toBeNull();
  });

  it('con createPortalData: una placa inválida no llega al servidor', async () => {
    const s = servidorSimulado({ 'GET /api/publico/vehiculos/O-123ABC': json({ plate: 'O-123ABC', brand: 'X' }) });
    const datos = createPortalData(createRestBackend({ fetch: s.fetch }), { storage: null });
    expect((await datos.getVehicleByPlate('O-123ABC'))?.plate).toBe('O-123ABC');
    expect(s.pedidos).toHaveLength(1);
  });
});
