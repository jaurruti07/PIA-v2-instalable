'use client';
// Carrusel de tarjetas de institución (vista "Tarjetas" del directorio y de canales). Reemplaza a
// Swiper (CDN) por desplazamiento horizontal con scroll-snap: 1, 2 o 3 tarjetas visibles según el
// ancho, botones anterior/siguiente y deslizamiento táctil. Sin reproducción automática (WCAG 2.2.2).
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import './listados.css';

interface Props {
  /** Nombre accesible del carrusel. */
  etiqueta: string;
  anterior: string;
  siguiente: string;
  children: ReactNode[];
  vacio: ReactNode;
}

export function CarruselTarjetas({ etiqueta, anterior, siguiente, children, vacio }: Props) {
  const pista = useRef<HTMLUListElement>(null);
  const [extremos, setExtremos] = useState({ inicio: true, fin: true });

  const medir = useCallback(() => {
    const el = pista.current;
    if (!el) return;
    setExtremos({ inicio: el.scrollLeft <= 2, fin: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
  }, []);

  useEffect(() => {
    const el = pista.current;
    if (el) el.scrollLeft = 0;
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, [children.length, medir]);

  const mover = (dir: 1 | -1) => {
    const el = pista.current;
    const tarjeta = el?.firstElementChild as HTMLElement | null;
    if (!el || !tarjeta) return;
    const paso = tarjeta.offsetWidth + 20;
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * paso, behavior: reducido ? 'auto' : 'smooth' });
  };

  if (children.length === 0) return <div className="carrusel-vacio">{vacio}</div>;

  return (
    <div className="carrusel-tarjetas" role="region" aria-roledescription="carrusel" aria-label={etiqueta}>
      <button type="button" className="carrusel-boton anterior" onClick={() => mover(-1)} disabled={extremos.inicio} aria-label={anterior}>
        <i className="fas fa-chevron-left" aria-hidden="true" />
      </button>
      {/* La pista se desplaza: enfocable para moverla con el teclado (WCAG 2.1.1). */}
      <ul
        ref={pista}
        className="carrusel-pista"
        onScroll={medir}
        aria-label={etiqueta}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- región desplazable: debe poder enfocarse para desplazarla con el teclado (axe scrollable-region-focusable)
        tabIndex={0}
      >
        {children.map((c, i) => <li key={i} className="carrusel-item">{c}</li>)}
      </ul>
      <button type="button" className="carrusel-boton siguiente" onClick={() => mover(1)} disabled={extremos.fin} aria-label={siguiente}>
        <i className="fas fa-chevron-right" aria-hidden="true" />
      </button>
    </div>
  );
}
