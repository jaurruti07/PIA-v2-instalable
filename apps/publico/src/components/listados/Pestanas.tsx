'use client';
// Pestañas accesibles (patrón WAI-ARIA): flechas izquierda/derecha, Inicio y Fin mueven el foco y
// activan la pestaña; solo la activa está en el orden de tabulación. Se usan en las fichas
// (diálogos) del directorio y de canales con las clases del sitio heredado (.modal-tab/.modal-panel).
import { useId, type ReactNode } from 'react';

interface Pestana<K extends string> { clave: K; titulo: string; icono: string; contenido: ReactNode }

interface Props<K extends string> {
  pestanas: readonly Pestana<K>[];
  activa: K;
  onCambiar: (k: K) => void;
  etiqueta: string;
}

export function Pestanas<K extends string>({ pestanas, activa, onCambiar, etiqueta }: Props<K>) {
  const base = useId();
  const idTab = (k: K) => `${base}-tab-${k}`;
  const idPanel = (k: K) => `${base}-panel-${k}`;

  const tecla = (e: React.KeyboardEvent, i: number) => {
    let destino = -1;
    if (e.key === 'ArrowRight') destino = (i + 1) % pestanas.length;
    else if (e.key === 'ArrowLeft') destino = (i - 1 + pestanas.length) % pestanas.length;
    else if (e.key === 'Home') destino = 0;
    else if (e.key === 'End') destino = pestanas.length - 1;
    if (destino < 0) return;
    e.preventDefault();
    const p = pestanas[destino];
    if (!p) return;
    onCambiar(p.clave);
    document.getElementById(idTab(p.clave))?.focus();
  };

  const actual = pestanas.find((p) => p.clave === activa) ?? pestanas[0];

  return (
    <>
      <div className="modal-tabs" role="tablist" aria-label={etiqueta}>
        {pestanas.map((p, i) => (
          <button
            key={p.clave}
            id={idTab(p.clave)}
            type="button"
            role="tab"
            className={`modal-tab${p.clave === activa ? ' active' : ''}`}
            aria-selected={p.clave === activa}
            aria-controls={idPanel(p.clave)}
            tabIndex={p.clave === activa ? 0 : -1}
            onClick={() => onCambiar(p.clave)}
            onKeyDown={(e) => tecla(e, i)}
          >
            <i className={`fas ${p.icono}`} aria-hidden="true" /> {p.titulo}
          </button>
        ))}
      </div>
      {actual ? (
        <div className="modal-body">
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- tabpanel enfocable, como indica el patrón de pestañas WAI-ARIA */}
          <div className="modal-panel active" role="tabpanel" id={idPanel(actual.clave)} aria-labelledby={idTab(actual.clave)} tabIndex={0}>
            {actual.contenido}
          </div>
        </div>
      ) : null}
    </>
  );
}
