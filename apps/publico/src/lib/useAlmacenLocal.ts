'use client';
// Valor de texto guardado en localStorage, compartido entre componentes y pestañas, compatible con
// el prerenderizado (en el servidor y durante la hidratación vale `porDefecto`). Si localStorage
// no está disponible (modo privado estricto), el valor vive solo en memoria durante la visita.
import { useCallback, useSyncExternalStore } from 'react';

const memoria = new Map<string, string>();
const oyentes = new Set<() => void>();

function leer(clave: string): string | null {
  try {
    const v = window.localStorage.getItem(clave);
    if (v !== null) return v;
  } catch { /* sin acceso a localStorage */ }
  return memoria.get(clave) ?? null;
}

function suscribir(f: () => void): () => void {
  oyentes.add(f);
  window.addEventListener('storage', f);
  return () => { oyentes.delete(f); window.removeEventListener('storage', f); };
}

export function useAlmacenLocal(clave: string, porDefecto: string): [string, (valor: string) => void] {
  const valor = useSyncExternalStore(suscribir, () => leer(clave) ?? porDefecto, () => porDefecto);
  const guardar = useCallback((nuevo: string) => {
    memoria.set(clave, nuevo);
    try { window.localStorage.setItem(clave, nuevo); } catch { /* solo en memoria */ }
    oyentes.forEach((f) => f());
  }, [clave]);
  return [valor, guardar];
}
