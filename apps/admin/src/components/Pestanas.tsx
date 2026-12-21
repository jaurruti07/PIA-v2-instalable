'use client';
// Barra de pestañas accesible (patrón WAI-ARIA «Tabs» con activación manual por clic y automática por
// flechas): role="tablist"/"tab", aria-selected, aria-controls, foco itinerante (solo la pestaña activa
// está en el orden de tabulación) y flechas ←/→, Inicio y Fin. Quien la usa decide qué hacer al cambiar
// (preguntar por cambios sin guardar, actualizar la URL…). Solo el panel activo existe en el DOM, así
// que aria-controls va solo en la pestaña activa (un IDREF a un elemento inexistente es inválido).
import type { KeyboardEvent } from 'react';
import { Icono, type NombreIcono } from './Icono';

export interface Pestana<T extends string> {
  id: T;
  nombre: string;
  icono?: NombreIcono | undefined;
}

interface Props<T extends string> {
  pestanas: readonly Pestana<T>[];
  activa: T;
  onCambiar: (id: T) => void;
  /** Nombre accesible de la barra. */
  etiqueta: string;
  /** Prefijo de los id (pestaña `${prefijo}-pestana-${id}`, panel `${prefijo}-panel-${id}`). */
  prefijo: string;
  className?: string | undefined;
}

export const idPestana = (prefijo: string, id: string) => `${prefijo}-pestana-${id}`;
export const idPanel = (prefijo: string, id: string) => `${prefijo}-panel-${id}`;

export function Pestanas<T extends string>({ pestanas, activa, onCambiar, etiqueta, prefijo, className }: Props<T>) {
  const alTeclado = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = pestanas.findIndex((p) => p.id === activa);
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % pestanas.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + pestanas.length) % pestanas.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = pestanas.length - 1;
    const destino = pestanas[j];
    if (!destino) return;
    e.preventDefault();
    onCambiar(destino.id);
    // El foco sigue a la pestaña elegida (si el cambio se canceló, vuelve a la activa al re-renderizar).
    document.getElementById(idPestana(prefijo, destino.id))?.focus();
  };
  return (
    // eslint-disable-next-line jsx-a11y/interactive-supports-focus -- el foco lo llevan las pestañas (foco itinerante WAI-ARIA)
    <div className={`pestanas${className ? ` ${className}` : ''}`} role="tablist" aria-label={etiqueta} onKeyDown={alTeclado}>
      {pestanas.map((p) => (
        <button key={p.id} type="button" role="tab" id={idPestana(prefijo, p.id)} aria-selected={p.id === activa}
          aria-controls={p.id === activa ? idPanel(prefijo, p.id) : undefined} tabIndex={p.id === activa ? 0 : -1}
          onClick={() => { if (p.id !== activa) onCambiar(p.id); }}>
          {p.icono ? <Icono nombre={p.icono} /> : null}{p.nombre}
        </button>
      ))}
    </div>
  );
}
