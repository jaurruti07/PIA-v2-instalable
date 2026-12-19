'use client';
// Lectura de un paquete público desde un componente.
//
// Un pequeño almacén por clave (fuera de React) comparte el estado entre todos los componentes que
// leen el mismo paquete. La caché de @pia/datos sirve la copia guardada al instante y la revalida en
// segundo plano cuando pasó la ventana de frescura (60 s); si el valor cambió (p. ej. un operador
// editó un texto en el panel), `subscribe` lo avisa y aquí se vuelve a pintar, sin recargar la página.
// Con useSyncExternalStore, el HTML estático y la hidratación ven "cargando" (no hay datos al
// compilar) y justo después se muestra la copia en caché de la sesión, sin parpadeo al navegar.
import { useSyncExternalStore } from 'react';
import type { ClavePublica, MapaPublico } from '@pia/datos';
import { datos } from './datos';

export type EstadoBundle<K extends ClavePublica> =
  | { estado: 'cargando'; datos: undefined }
  | { estado: 'listo'; datos: MapaPublico[K] | null }
  | { estado: 'error'; datos: undefined; error: Error };

type Cualquiera = EstadoBundle<ClavePublica>;

const CARGANDO: Cualquiera = { estado: 'cargando', datos: undefined };
const estados = new Map<ClavePublica, Cualquiera>();
const oyentes = new Map<ClavePublica, Set<() => void>>();
const suscritas = new Set<ClavePublica>();

function publicar(clave: ClavePublica, estado: Cualquiera) {
  estados.set(clave, estado);
  oyentes.get(clave)?.forEach((f) => f());
}

function leer(clave: ClavePublica) {
  datos()
    .getBundle(clave)
    .then((v) => publicar(clave, { estado: 'listo', datos: v }))
    .catch((e: unknown) => {
      // Si ya había datos, un fallo de revalidación no los borra.
      if (estados.get(clave)?.estado === 'listo') return;
      publicar(clave, { estado: 'error', datos: undefined, error: e instanceof Error ? e : new Error(String(e)) });
    });
}

function cargar(clave: ClavePublica) {
  if (!suscritas.has(clave)) {
    suscritas.add(clave);
    datos().subscribe(clave, (v) => publicar(clave, { estado: 'listo', datos: v }));
  }
  if (estados.has(clave)) return;
  const enCache = datos().peekBundle(clave);
  if (enCache !== undefined) {
    estados.set(clave, { estado: 'listo', datos: enCache });
    // getBundle devuelve la copia y, si está vencida, revalida en segundo plano (avisa por subscribe).
    void datos().getBundle(clave).catch(() => undefined);
    return;
  }
  estados.set(clave, CARGANDO);
  leer(clave);
}

function suscribir(clave: ClavePublica, f: () => void) {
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
export function useBundle<K extends ClavePublica>(clave: K, activo = true): EstadoBundle<K> {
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
