// Los paquetes de las páginas (directorio, canales, canales_settings, tableros, riesgo) pasan por
// coerceBundle como los demás: al leerlos de la red y al recuperarlos de sessionStorage.
import { describe, expect, it } from 'vitest';
import { createPortalData, STORAGE_PREFIX, type StorageLike } from '../src/cache';
import type { PortalBackend } from '../src/portal-data';
import type { BundleKey } from '../src/tipos';
import directorio from '../../../scripts/firebase/datos-iniciales/directorio.json';
import canales from '../../../scripts/firebase/datos-iniciales/canales.json';
import canalesSettings from '../../../scripts/firebase/datos-iniciales/canales_settings.json';
import tableros from '../../../scripts/firebase/datos-iniciales/tableros.json';
import riesgo from '../../../scripts/firebase/datos-iniciales/riesgo.json';

const CRUDOS: Partial<Record<BundleKey, unknown>> = {
  directorio, canales, canales_settings: canalesSettings, tableros, riesgo
};

function memoryStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => { map.set(k, v); }, removeItem: (k) => { map.delete(k); } };
}

const backend: PortalBackend = {
  name: 'prueba',
  fetchBundle: async (k) => structuredClone(CRUDOS[k as BundleKey] ?? null),
  fetchVehicle: async () => null
};

describe('paquetes de páginas por coerceBundle', () => {
  for (const clave of Object.keys(CRUDOS) as BundleKey[]) {
    it(`${clave}: validado al leer y al recuperarlo de sessionStorage (guardado crudo)`, async () => {
      const storage = memoryStorage();
      const primera = await createPortalData(backend, { storage }).getBundle(clave);
      expect(primera).not.toBeNull();
      // Lo guardado es el payload crudo, igual que lo guardaba el sitio heredado con el mismo prefijo.
      const guardado = JSON.parse(storage.map.get(STORAGE_PREFIX + clave) ?? 'null') as { v: unknown };
      expect(guardado.v).toEqual(CRUDOS[clave]);
      // Otra instancia (otra página) la toma de sessionStorage y la valida igual.
      const segunda = createPortalData({ ...backend, fetchBundle: async () => { throw new Error('no debe leer'); } }, { storage }).peekBundle(clave);
      expect(segunda).toEqual(primera);
    });
  }

  it('descarta claves peligrosas y tipos inesperados guardados en sessionStorage', () => {
    const storage = memoryStorage();
    storage.setItem(`${STORAGE_PREFIX}directorio`, JSON.stringify({ t: Date.now(), v: [{ id: 1, nombre_institucion: 'X', __proto__: { a: 1 } }, 'basura', null] }));
    const lista = createPortalData(backend, { storage }).peekBundle('directorio');
    expect(Array.isArray(lista)).toBe(true);
    expect(lista?.every((i) => typeof i.nombre === 'string')).toBe(true);
  });
});
