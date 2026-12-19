'use client';
// Preferencia guardada en localStorage (tema claro/oscuro del listado, vista de tarjetas o lista,
// indicadores visibles). Solo valores de una lista permitida: lo guardado se valida al leerlo.
// En el HTML estático y la hidratación se usa el valor por defecto; la preferencia se aplica justo
// después (useSyncExternalStore), sin errores de hidratación.
import { useCallback, useSyncExternalStore } from 'react';

const oyentes = new Map<string, Set<() => void>>();

function leer(clave: string): string | null {
  try { return window.localStorage.getItem(clave); } catch { return null; }
}

export function usePreferencia<T extends string>(clave: string, permitidos: readonly T[], porDefecto: T): [T, (v: T) => void] {
  const valor = useSyncExternalStore(
    (f) => {
      let set = oyentes.get(clave);
      if (!set) { set = new Set(); oyentes.set(clave, set); }
      set.add(f);
      const enOtraPestana = (e: StorageEvent) => { if (e.key === clave) f(); };
      window.addEventListener('storage', enOtraPestana);
      return () => { set.delete(f); window.removeEventListener('storage', enOtraPestana); };
    },
    () => {
      const v = leer(clave);
      return v !== null && (permitidos as readonly string[]).includes(v) ? (v as T) : porDefecto;
    },
    () => porDefecto
  );

  const fijar = useCallback((v: T) => {
    try { window.localStorage.setItem(clave, v); } catch { /* sin almacenamiento: solo esta vista */ }
    oyentes.get(clave)?.forEach((f) => f());
  }, [clave]);

  return [valor, fijar];
}
