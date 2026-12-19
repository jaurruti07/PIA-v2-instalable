'use client';
// Lectura de un paquete público desde un componente.
//
// Un pequeño almacén por clave (fuera de React) comparte el estado entre todos los componentes que
// leen el mismo paquete y garantiza una sola lectura por TTL. Con useSyncExternalStore, el HTML
// estático y la hidratación ven "cargando" (no hay datos al compilar) y justo después se muestra la
// copia en caché de la sesión, sin parpadeo al navegar entre páginas.
import { useSyncExternalStore } from 'react';
import type { BundleKey, BundleMap } from '@pia/datos';
import { datos } from './datos';

export type EstadoBundle<K extends BundleKey> =
  | { estado: 'cargando'; datos: undefined }
  | { estado: 'listo'; datos: BundleMap[K] | null }
  | { estado: 'error'; datos: undefined; error: Error };

type Cualquiera = EstadoBundle<BundleKey>;

const CARGANDO: Cualquiera = { estado: 'cargando', datos: undefined };
const estados = new Map<BundleKey, Cualquiera>();
const oyentes = new Map<BundleKey, Set<() => void>>();

function publicar(clave: BundleKey, estado: Cualquiera) {
  estados.set(clave, estado);
  oyentes.get(clave)?.forEach((f) => f());
}

function cargar(clave: BundleKey) {
  if (estados.has(clave)) return;
  const enCache = datos().peekBundle(clave);
  if (enCache !== undefined) {
    estados.set(clave, { estado: 'listo', datos: enCache });
    return;
  }
  estados.set(clave, CARGANDO);
  datos()
    .getBundle(clave)
    .then((v) => publicar(clave, { estado: 'listo', datos: v }))
    .catch((e: unknown) => publicar(clave, { estado: 'error', datos: undefined, error: e instanceof Error ? e : new Error(String(e)) }));
}

function suscribir(clave: BundleKey, f: () => void) {
  let set = oyentes.get(clave);
  if (!set) { set = new Set(); oyentes.set(clave, set); }
  set.add(f);
  return () => { set.delete(f); };
}

/**
 * `activo = false` no lee nada y devuelve "cargando": sirve para pedir un paquete solo cuando hace
 * falta (p. ej. `multilingual` solo fuera del español, o al abrir un módulo plegado) sin romper el
 * orden de los hooks.
 */
export function useBundle<K extends BundleKey>(clave: K, activo = true): EstadoBundle<K> {
  return useSyncExternalStore(
    (f) => (activo ? suscribir(clave, f) : () => undefined),
    () => {
      if (!activo) return CARGANDO as EstadoBundle<K>;
      cargar(clave);
      return (estados.get(clave) ?? CARGANDO) as EstadoBundle<K>;
    },
    () => CARGANDO as EstadoBundle<K>
  );
}
