import { describe, expect, it, vi } from 'vitest';
import { createPortalData, STORAGE_PREFIX, TimeoutError, type StorageLike } from '../src/cache';
import type { PortalBackend } from '../src/portal-data';

function memoryStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v); },
    removeItem: (k) => { map.delete(k); }
  };
}

const VEHICULO = {
  plate: 'O-001BBH', plateType: 'O', department: 'Ministerio de Educación', tipoInst: 'Ministerio',
  sector: 'Ministerios', brand: 'ISUZU', model: 'NPR', color: 'BLANCO', year: 2008,
  authorizedUse: '', vehicleType: 'CAMIÓN', unidadEjecutora: 'DIGEF', lastUpdate: '2026-12-18T20:33:39+00:00'
};

function fakeBackend(overrides: Partial<PortalBackend> = {}) {
  const fetchBundle = vi.fn(async () => ({ pages: { vehiculos: true }, updatedAt: '', updatedBy: '' }));
  const fetchVehicle = vi.fn(async (plate: string) => (plate === 'O-001BBH' ? VEHICULO : null) as unknown);
  const backend: PortalBackend = { name: 'prueba', fetchBundle, fetchVehicle, ...overrides };
  return { backend, fetchBundle, fetchVehicle };
}

describe('createPortalData: paquetes', () => {
  it('lee una sola vez por TTL y comparte la consulta en curso', async () => {
    const { backend, fetchBundle } = fakeBackend();
    const data = createPortalData(backend, { storage: null });
    const [a, b] = await Promise.all([data.getBundle('pages_visibility'), data.getBundle('pages_visibility')]);
    await data.getBundle('pages_visibility');
    expect(fetchBundle).toHaveBeenCalledTimes(1);
    expect(a).toEqual(b);
    expect(a?.pages.vehiculos).toBe(true);
  });

  it('vence la caché pasado el TTL y fresh la ignora', async () => {
    let t = 1000;
    const { backend, fetchBundle } = fakeBackend();
    const data = createPortalData(backend, { storage: null, ttlMs: 100, now: () => t });
    await data.getBundle('pages_visibility');
    t += 50;
    await data.getBundle('pages_visibility');
    expect(fetchBundle).toHaveBeenCalledTimes(1);
    t += 100;
    await data.getBundle('pages_visibility');
    expect(fetchBundle).toHaveBeenCalledTimes(2);
    await data.getBundle('pages_visibility', { fresh: true });
    expect(fetchBundle).toHaveBeenCalledTimes(3);
  });

  it('guarda en sessionStorage y otra instancia la reutiliza sin red (peekBundle)', async () => {
    const storage = memoryStorage();
    const first = fakeBackend();
    await createPortalData(first.backend, { storage }).getBundle('pages_visibility');
    expect(storage.map.has(`${STORAGE_PREFIX}pages_visibility`)).toBe(true);
    const second = fakeBackend();
    const data = createPortalData(second.backend, { storage });
    expect(data.peekBundle('pages_visibility')?.pages.vehiculos).toBe(true);
    await data.getBundle('pages_visibility');
    expect(second.fetchBundle).not.toHaveBeenCalled();
  });

  it('valida el contenido guardado en sessionStorage', () => {
    const storage = memoryStorage();
    storage.setItem(`${STORAGE_PREFIX}pages_visibility`, JSON.stringify({ t: Date.now(), v: { pages: { vehiculos: 'sí', directorio: false, __proto__: { x: 1 } } } }));
    const data = createPortalData(fakeBackend().backend, { storage });
    expect(data.peekBundle('pages_visibility')).toEqual({ pages: { directorio: false }, updatedAt: '', updatedBy: '' });
  });

  it('las copias devueltas no alteran la caché', async () => {
    const data = createPortalData(fakeBackend().backend, { storage: null });
    const v = await data.getBundle('pages_visibility');
    if (v) v.pages.vehiculos = false;
    expect((await data.getBundle('pages_visibility'))?.pages.vehiculos).toBe(true);
  });

  it('rechaza claves desconocidas sin tocar la red', async () => {
    const { backend, fetchBundle } = fakeBackend();
    const data = createPortalData(backend, { storage: null });
    // @ts-expect-error: clave que no existe a propósito.
    expect(await data.getBundle('pia_users_roles')).toBeNull();
    expect(fetchBundle).not.toHaveBeenCalled();
  });

  it('agota el tiempo de espera', async () => {
    const { backend } = fakeBackend({ fetchBundle: () => new Promise(() => undefined) });
    const data = createPortalData(backend, { storage: null, timeoutMs: 20 });
    await expect(data.getBundle('ui_config')).rejects.toBeInstanceOf(TimeoutError);
  });
});

describe('createPortalData: vehículos', () => {
  it('una placa inválida no genera consulta', async () => {
    const { backend, fetchVehicle } = fakeBackend();
    const data = createPortalData(backend, { storage: null });
    expect(await data.getVehicleByPlate('<script>')).toBeNull();
    expect(await data.getVehicleByPlate('O-12')).toBeNull();
    expect(fetchVehicle).not.toHaveBeenCalled();
  });

  it('normaliza (forma SAT) y memoriza aciertos y fallos', async () => {
    const { backend, fetchVehicle } = fakeBackend();
    const data = createPortalData(backend, { storage: null });
    expect((await data.getVehicleByPlate('o0-001bbh'))?.brand).toBe('ISUZU');
    expect(await data.getVehicleByPlate('O-001BBH')).not.toBeNull();
    expect(await data.getVehicleByPlate('O-999ZZZ')).toBeNull();
    expect(await data.getVehicleByPlate('O-999ZZZ')).toBeNull();
    expect(fetchVehicle).toHaveBeenCalledTimes(2);
    expect(fetchVehicle.mock.calls[0]?.[0]).toBe('O-001BBH');
  });

  it('memoriza también la placa registrada cuando se resolvió con M/MO', async () => {
    const fetchVehicle = vi.fn(async () => ({ ...VEHICULO, plate: 'MO-001JWG', plateType: 'MO' }));
    const { backend } = fakeBackend({ fetchVehicle });
    const data = createPortalData(backend, { storage: null });
    expect((await data.getVehicleByPlate('M-001JWG'))?.plate).toBe('MO-001JWG');
    await data.getVehicleByPlate('MO-001JWG');
    expect(fetchVehicle).toHaveBeenCalledTimes(1);
  });

  it('descarta respuestas sin placa válida', async () => {
    const { backend } = fakeBackend({ fetchVehicle: async () => ({ plate: 'javascript:alert(1)' }) });
    expect(await createPortalData(backend, { storage: null }).getVehicleByPlate('O-001BBH')).toBeNull();
  });
});
