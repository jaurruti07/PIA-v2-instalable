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

  it('stale-while-revalidate: entrega la copia y revalida en segundo plano pasada la frescura', async () => {
    let t = 1000;
    let version = 1;
    const fetchBundle = vi.fn(async () => ({ pages: { vehiculos: version === 1 }, updatedAt: String(version), updatedBy: '' }));
    const { backend } = fakeBackend({ fetchBundle });
    const data = createPortalData(backend, { storage: null, freshMs: 100, now: () => t });
    const avisos: unknown[] = [];
    data.subscribe('pages_visibility', (v) => avisos.push(v));
    await data.getBundle('pages_visibility');
    t += 50;
    await data.getBundle('pages_visibility');
    expect(fetchBundle).toHaveBeenCalledTimes(1);
    // Pasada la frescura: devuelve la copia vieja SIN esperar y lee en segundo plano.
    t += 100;
    version = 2;
    const viejo = await data.getBundle('pages_visibility');
    expect(viejo?.pages.vehiculos).toBe(true);
    expect(fetchBundle).toHaveBeenCalledTimes(2);
    await vi.waitFor(() => expect(avisos).toHaveLength(1));
    expect((avisos[0] as { pages: { vehiculos?: boolean } }).pages.vehiculos).toBe(false);
    expect((await data.getBundle('pages_visibility'))?.updatedAt).toBe('2');
    // Sin cambios: revalidar no avisa.
    t += 200;
    await data.getBundle('pages_visibility');
    await vi.waitFor(() => expect(fetchBundle).toHaveBeenCalledTimes(3));
    await new Promise((r) => setTimeout(r, 5));
    expect(avisos).toHaveLength(1);
    // fresh: lee y espera.
    await data.getBundle('pages_visibility', { fresh: true });
    expect(fetchBundle).toHaveBeenCalledTimes(4);
  });

  it('una sola revalidación en curso por clave aunque se pida muchas veces', async () => {
    let t = 0;
    let soltar: (v: unknown) => void = () => undefined;
    const fetchBundle = vi.fn()
      .mockResolvedValueOnce({ pages: {}, updatedAt: '1', updatedBy: '' })
      .mockImplementation(() => new Promise((r) => { soltar = r; }));
    const { backend } = fakeBackend({ fetchBundle });
    const data = createPortalData(backend, { storage: null, freshMs: 10, now: () => t });
    await data.getBundle('pages_visibility');
    t = 100;
    for (let i = 0; i < 20; i++) await data.getBundle('pages_visibility');
    data.subscribe('pages_visibility', () => undefined);
    data.revalidate();
    expect(fetchBundle).toHaveBeenCalledTimes(2);
    soltar({ pages: {}, updatedAt: '2', updatedBy: '' });
  });

  it('revalidate solo lee claves con suscriptores y vencidas; si falla la red conserva la copia', async () => {
    let t = 0;
    const fetchBundle = vi.fn(async () => ({ pages: { vehiculos: true }, updatedAt: '', updatedBy: '' }));
    const { backend } = fakeBackend({ fetchBundle });
    const data = createPortalData(backend, { storage: null, freshMs: 10, now: () => t });
    await data.getBundle('pages_visibility');
    await data.getBundle('ui_config');
    const dejar = data.subscribe('pages_visibility', () => undefined);
    data.revalidate();
    expect(fetchBundle).toHaveBeenCalledTimes(2); // nada vencido todavía
    t = 100;
    fetchBundle.mockRejectedValueOnce(new Error('sin red'));
    data.revalidate();
    expect(fetchBundle).toHaveBeenCalledTimes(3); // solo pages_visibility (ui_config sin suscriptores)
    await new Promise((r) => setTimeout(r, 5));
    expect((await data.getBundle('pages_visibility', {}))?.pages.vehiculos).toBe(true);
    dejar();
  });

  it('invalidate olvida memoria y sessionStorage: la siguiente lectura va a la red', async () => {
    const storage = memoryStorage();
    const conLista = Object.defineProperties(storage, {
      length: { get: () => storage.map.size },
      key: { value: (i: number) => [...storage.map.keys()][i] ?? null }
    }) as typeof storage & { length: number; key(i: number): string | null };
    storage.map.set('otra_app', 'x');
    const { backend, fetchBundle } = fakeBackend();
    const data = createPortalData(backend, { storage: conLista });
    await data.getBundle('pages_visibility');
    data.invalidate();
    expect(storage.map.has(`${STORAGE_PREFIX}pages_visibility`)).toBe(false);
    expect(storage.map.get('otra_app')).toBe('x');
    expect(data.peekBundle('pages_visibility')).toBeUndefined();
    await data.getBundle('pages_visibility');
    expect(fetchBundle).toHaveBeenCalledTimes(2);
  });

  it('descarta copias de sessionStorage de más de 24 h o con fecha futura', () => {
    const storage = memoryStorage();
    const t = 10 * 24 * 3600_000;
    storage.setItem(`${STORAGE_PREFIX}pages_visibility`, JSON.stringify({ t: t - 25 * 3600_000, v: { pages: {} } }));
    storage.setItem(`${STORAGE_PREFIX}ui_config`, JSON.stringify({ t: t + 3600_000, v: {} }));
    const data = createPortalData(fakeBackend().backend, { storage, now: () => t });
    expect(data.peekBundle('pages_visibility')).toBeUndefined();
    expect(data.peekBundle('ui_config')).toBeUndefined();
  });

  it('los paquetes de textos (i18n_*) se validan: solo texto plano con claves válidas', async () => {
    const { backend } = fakeBackend({
      fetchBundle: async () => ({
        textos: {
          comun: { 'sitio.nombre': 'Nombre', '__proto__.x': 'no', 'a.<b>': 'no', 'menu.abrir': '<img src=x onerror=alert(1)>', 'menu.cerrar': 5 },
          inventado: { a: 'no' }
        },
        resumen: { total: 10, traducidos: 4, borradores: 3, faltantes: 6 }
      })
    });
    const v = await createPortalData(backend, { storage: null }).getBundle('i18n_quc');
    expect(v?.textos).toEqual({ comun: { 'sitio.nombre': 'Nombre' } });
    expect(v?.resumen).toEqual({ total: 10, traducidos: 4, borradores: 3, faltantes: 6 });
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
