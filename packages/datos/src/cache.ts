// Caché y reglas comunes de acceso a datos, independientes del motor (Firebase o REST).
//
// - Paquetes: memoria + sessionStorage con «stale-while-revalidate». La copia en caché se entrega de
//   inmediato; si tiene más de la ventana de frescura (60 s) se vuelve a leer EN SEGUNDO PLANO y, si el
//   contenido cambió, se avisa a los suscriptores (useBundle vuelve a pintar). Así una edición del panel
//   se ve en una pestaña abierta en ~1 minuto (al navegar o al volver a la pestaña) sin recargar.
//   Prefijo de sessionStorage heredado del sitio anterior (js/pia-data.js).
// - Lecturas: como máximo una lectura en curso por clave y una revalidación por clave por ventana de
//   frescura. La revalidación solo ocurre cuando la página usa el paquete (getBundle) o al volver a la
//   pestaña (revalidate, solo claves con suscriptores): no hay temporizadores.
// - Copias de más de 24 h se descartan (sessionStorage dura lo que la pestaña, pero por si acaso).
// - Vehículos: solo en memoria (nunca en sessionStorage); repetir una placa no vuelve a leer.
// - Placas inválidas: no generan ninguna consulta.
// - Tiempo máximo de espera por consulta: 12 s.

import { normalizePlate } from './placa';
import type { GetBundleOptions, GetVehicleOptions, PortalBackend, PortalData } from './portal-data';
import type { ClavePublica, MapaPublico, Vehiculo } from './tipos';
import { esClavePublica } from './tipos';
import { coerceBundle, coerceVehiculo } from './validacion';

/** Ventana de frescura: pasada, la copia se sigue usando pero se revalida en segundo plano. */
export const DEFAULT_FRESH_MS = 60 * 1000;
/** Edad máxima de una copia antes de descartarla. */
export const DEFAULT_MAX_STALE_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_TIMEOUT_MS = 12_000;
export const STORAGE_PREFIX = 'pia_data_v1:';

/** Subconjunto de Storage que se usa (permite pruebas sin navegador). */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  /** Opcional: para invalidate() (sessionStorage lo tiene). */
  readonly length?: number;
  key?(index: number): string | null;
}

export interface CacheOptions {
  /** Ventana de frescura (ms). */
  freshMs?: number;
  /** Edad máxima de una copia (ms). */
  maxStaleMs?: number;
  timeoutMs?: number;
  /** sessionStorage del navegador; null para no persistir (pruebas, render del servidor). */
  storage?: StorageLike | null;
  now?: () => number;
}

/** t = momento de la lectura; h = huella del contenido crudo (para saber si cambió). */
interface Entry { t: number; v: unknown; h: string }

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

function huellaCruda(raw: unknown): string {
  try {
    return JSON.stringify(raw ?? null);
  } catch {
    return String(Math.random());
  }
}

/** Envuelve un motor con caché, validación y tiempos de espera: el PortalData que usan las páginas. */
export function createPortalData(backend: PortalBackend, options: CacheOptions = {}): PortalData {
  const freshMs = options.freshMs ?? DEFAULT_FRESH_MS;
  const maxStale = options.maxStaleMs ?? DEFAULT_MAX_STALE_MS;
  const timeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  // Se lee Date.now en cada llamada (no se guarda la función): así un reloj simulado en pruebas e2e también vale.
  const now = options.now ?? (() => Date.now());
  const storage = options.storage === undefined ? defaultStorage() : options.storage;

  const memBundles = new Map<ClavePublica, Entry>();
  const inflight = new Map<ClavePublica, Promise<unknown>>();
  const listeners = new Map<ClavePublica, Set<(v: unknown) => void>>();
  const memVehicles = new Map<string, Vehiculo | null>();

  function readSession(key: ClavePublica): Entry | undefined {
    if (!storage) return undefined;
    try {
      const raw = storage.getItem(STORAGE_PREFIX + key);
      if (!raw) return undefined;
      const entry = JSON.parse(raw) as Partial<Entry> | null;
      if (!entry || typeof entry.t !== 'number' || entry.t > now() + 60_000 || now() - entry.t > maxStale) {
        storage.removeItem(STORAGE_PREFIX + key);
        return undefined;
      }
      // Lo guardado en sessionStorage se vuelve a validar: no se confía en el almacenamiento.
      return { t: entry.t, v: coerceBundle(key, entry.v), h: huellaCruda(entry.v ?? null) };
    } catch {
      return undefined;
    }
  }

  function writeSession(key: ClavePublica, t: number, raw: unknown): void {
    if (!storage) return;
    try {
      // Va el payload crudo (la misma forma que guardaba el sitio heredado con este prefijo) y se valida al
      // leerlo: las coerciones no tienen que ser idempotentes.
      storage.setItem(STORAGE_PREFIX + key, JSON.stringify({ t, v: raw ?? null }));
    } catch {
      // Cuota llena o almacenamiento deshabilitado: basta la memoria.
    }
  }

  function cached(key: ClavePublica): Entry | undefined {
    const m = memBundles.get(key);
    if (m && now() - m.t <= maxStale) return m;
    const s = readSession(key);
    if (s) memBundles.set(key, s);
    else memBundles.delete(key);
    return s;
  }

  function peekBundle<K extends ClavePublica>(key: K): MapaPublico[K] | null | undefined {
    if (!esClavePublica(key)) return undefined;
    const e = cached(key);
    return e ? (clone(e.v) as MapaPublico[K] | null) : undefined;
  }

  /** Lee de la red (una sola lectura en curso por clave), guarda y avisa si cambió. */
  function fetchAndStore(key: ClavePublica): Promise<unknown> {
    const pending = inflight.get(key);
    if (pending) return pending;
    const previous = memBundles.get(key);
    const p = withTimeout(backend.fetchBundle(key), timeout)
      .then((raw) => {
        const value = coerceBundle(key, raw);
        const t = now();
        const h = huellaCruda(raw ?? null);
        memBundles.set(key, { t, v: value, h });
        writeSession(key, t, raw);
        if (previous && previous.h !== h) {
          for (const f of listeners.get(key) ?? []) {
            try { f(clone(value)); } catch { /* un suscriptor no debe romper a los demás */ }
          }
        }
        return value;
      })
      .finally(() => { inflight.delete(key); });
    inflight.set(key, p);
    return p;
  }

  function revalidateIfStale(key: ClavePublica, e: Entry): void {
    if (now() - e.t <= freshMs || inflight.has(key)) return;
    // En segundo plano: si falla (sin conexión), se sigue usando la copia.
    fetchAndStore(key).catch(() => undefined);
  }

  async function getBundle<K extends ClavePublica>(key: K, opts: GetBundleOptions = {}): Promise<MapaPublico[K] | null> {
    if (!esClavePublica(key)) return null;
    if (!opts.fresh) {
      const e = cached(key);
      if (e) {
        revalidateIfStale(key, e);
        return clone(e.v) as MapaPublico[K] | null;
      }
    }
    return clone(await fetchAndStore(key)) as MapaPublico[K] | null;
  }

  function subscribe<K extends ClavePublica>(key: K, listener: (value: MapaPublico[K] | null) => void): () => void {
    if (!esClavePublica(key)) return () => undefined;
    let set = listeners.get(key);
    if (!set) { set = new Set(); listeners.set(key, set); }
    const f = listener as (v: unknown) => void;
    set.add(f);
    return () => { set.delete(f); };
  }

  function revalidate(): void {
    for (const [key, set] of listeners) {
      if (!set.size) continue;
      const e = cached(key);
      if (e) revalidateIfStale(key, e);
    }
  }

  function invalidate(): void {
    memBundles.clear();
    if (!storage) return;
    try {
      const keys: string[] = [];
      const n = storage.length ?? 0;
      for (let i = 0; i < n; i++) {
        const k = storage.key?.(i);
        if (k?.startsWith(STORAGE_PREFIX)) keys.push(k);
      }
      for (const k of keys) storage.removeItem(k);
    } catch {
      // Almacenamiento deshabilitado: la memoria ya se vació.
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

  return { backend: backend.name, getBundle, peekBundle, subscribe, revalidate, invalidate, getVehicleByPlate };
}
