'use client';
// Carga asíncrona para una pantalla: ejecuta `cargar` (debe ser estable, con useCallback) al montar
// y cada vez que cambia o se llama a recargar(). Ignora respuestas de cargas anteriores (si el
// filtro cambia rápido, gana la última).
import { useCallback, useEffect, useState } from 'react';
import { mensajeError } from './errores';

export interface Carga<T> {
  valor: T | undefined;
  error: string;
  cargando: boolean;
  recargar: () => void;
  /** Reemplaza el valor (p. ej. con lo que devolvió una escritura) sin volver a leer. */
  fijar: (valor: T) => void;
}

export function useCarga<T>(cargar: () => Promise<T>): Carga<T> {
  const [estado, setEstado] = useState<{ valor: T | undefined; error: string; de: unknown }>({ valor: undefined, error: '', de: null });
  const [vuelta, setVuelta] = useState(0);
  const clave = `${vuelta}`;

  useEffect(() => {
    let vigente = true;
    const de = {};
    cargar().then(
      (valor) => { if (vigente) setEstado({ valor, error: '', de }); },
      (e: unknown) => { if (vigente) setEstado((s) => ({ valor: s.valor, error: mensajeError(e), de })); }
    );
    return () => { vigente = false; };
  }, [cargar, clave]);

  const recargar = useCallback(() => setVuelta((v) => v + 1), []);
  const fijar = useCallback((valor: T) => setEstado((s) => ({ ...s, valor, error: '' })), []);
  return { valor: estado.valor, error: estado.error, cargando: estado.valor === undefined && !estado.error, recargar, fijar };
}
