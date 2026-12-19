// Caché y reglas comunes de acceso a datos, independientes del motor (Firebase o REST).
//
// - Paquetes: memoria + sessionStorage por TTL (5 min). Navegar entre páginas no repite lecturas.
//   Prefijo de sessionStorage compartido con js/pia-data.js, así las páginas heredadas y las nuevas
//   reutilizan la misma copia durante la migración.
// - Vehículos: solo en memoria (nunca en sessionStorage); repetir una placa no vuelve a leer.
// - Placas inválidas: no generan ninguna consulta.
// - Tiempo máximo de espera por consulta: 12 s.

import { normalizePlate } from './placa';
import type { GetBundleOptions, GetVehicleOptions, PortalBackend, PortalData } from './portal-data';
import type { BundleKey, BundleMap, Vehiculo } from './tipos';
import { isBundleKey } from './tipos';
import { coerceBundle, coerceVehiculo } from './validacion';

export const DEFAULT_TTL_MS = 5 * 60 * 1000;
export const DEFAULT_TIMEOUT_MS = 12_000;
export const STORAGE_PREFIX = 'pia_data_v1:';

/** Subconjunto de Storage que se usa (permite pruebas sin navegador). */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface CacheOptions {
  ttlMs?: number;
  timeoutMs?: number;
  /** sessionStorage del navegador; null para no persistir (pruebas, render del servidor). */
  storage?: StorageLike | null;
  now?: () => number;
}

interface Entry { t: number; v: unknown }

export class TimeoutError extends Error {
  constructor() {
    super('Tiempo de espera agotado al consultar los datos.');
    this.name = 'TimeoutError';
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TimeoutError()), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e: unknown) => { clearTimeout(timer); reject(e instanceof Error ? e : new Error(String(e))); }
    );
  });
}

/** Copia profunda: quien recibe un valor no puede alterar la caché. */
function clone<T>(v: T): T {
  return v === null || v === undefined ? v : (structuredClone(v));
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

/** Envuelve un motor con caché, validación y tiempos de espera: el PortalData que usan las páginas. */
export function createPortalData(backend: PortalBackend, options: CacheOptions = {}): PortalData {
  const ttl = options.ttlMs ?? DEFAULT_TTL_MS;
  const timeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const now = options.now ?? Date.now;
  const storage = options.storage === undefined ? defaultStorage() : options.storage;

  const memBundles = new Map<BundleKey, Entry>();
  const inflight = new Map<BundleKey, Promise<unknown>>();
  const memVehicles = new Map<string, Vehiculo | null>();

  function readSession(key: BundleKey): Entry | undefined {
    if (!storage) return undefined;
    try {
      const raw = storage.getItem(STORAGE_PREFIX + key);
      if (!raw) return undefined;
      const entry = JSON.parse(raw) as Partial<Entry> | null;
      if (!entry || typeof entry.t !== 'number' || now() - entry.t > ttl) {
        storage.removeItem(STORAGE_PREFIX + key);
        return undefined;
      }
      // Lo guardado en sessionStorage se vuelve a validar: no se confía en el almacenamiento.
      return { t: entry.t, v: coerceBundle(key, entry.v) };
    } catch {
      return undefined;
    }
  }

  function writeSession(key: BundleKey, entry: Entry): void {
    if (!storage) return;
    try {
      storage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry));
    } catch {
      // Cuota llena o almacenamiento deshabilitado: basta la memoria.
    }
  }

  function peekBundle<K extends BundleKey>(key: K): BundleMap[K] | null | undefined {
    if (!isBundleKey(key)) return undefined;
    const m = memBundles.get(key);
    if (m && now() - m.t <= ttl) return clone(m.v) as BundleMap[K] | null;
    const s = readSession(key);
    if (s) {
      memBundles.set(key, s);
      return clone(s.v) as BundleMap[K] | null;
    }
    return undefined;
  }

  async function getBundle<K extends BundleKey>(key: K, opts: GetBundleOptions = {}): Promise<BundleMap[K] | null> {
    if (!isBundleKey(key)) return null;
    if (!opts.fresh) {
      const cached = peekBundle(key);
      if (cached !== undefined) return cached;
      const pending = inflight.get(key);
      if (pending) return clone(await pending) as BundleMap[K] | null;
    }
    const p = withTimeout(backend.fetchBundle(key), timeout).then((raw) => {
      const value = coerceBundle(key, raw);
      const t = now();
      memBundles.set(key, { t, v: value });
      // En sessionStorage va el payload crudo (la misma forma que guarda js/pia-data.js con este
      // prefijo) y se valida al leerlo: las coerciones no tienen que ser idempotentes.
      writeSession(key, { t, v: raw ?? null });
      return value;
    });
    inflight.set(key, p);
    try {
      return clone(await p);
    } finally {
      inflight.delete(key);
    }
  }

  async function getVehicleByPlate(raw: string, opts: GetVehicleOptions = {}): Promise<Vehiculo | null> {
    const plate = normalizePlate(raw);
    if (!plate) return null;
    if (memVehicles.has(plate)) return clone(memVehicles.get(plate) ?? null);
    const result = await withTimeout(backend.fetchVehicle(plate, opts), timeout);
    const value = coerceVehiculo(result);
    memVehicles.set(plate, value);
    // Resuelto con el otro tipo (M/MO): buscar después la placa registrada también es acierto.
    if (value && value.plate !== plate) memVehicles.set(value.plate, value);
    return clone(value);
  }

  return { backend: backend.name, getBundle, peekBundle, getVehicleByPlate };
}
