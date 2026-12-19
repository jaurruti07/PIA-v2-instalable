'use client';
// Botón "?" con un texto de ayuda (equivale a .kpi-tip-btn / .filter-tooltip del sitio heredado).
// Se muestra al pasar el puntero, al enfocar con teclado o al pulsar; Esc lo cierra. El texto queda
// asociado al botón con aria-describedby mientras está visible.
// La burbuja usa position: fixed para no quedar recortada por contenedores con overflow (cinta de
// indicadores, carruseles); la posición se fija por CSSOM (permitido por la CSP, a diferencia de
// un atributo style= en el HTML).
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import './listados.css';

export function AyudaEmergente({ etiqueta, texto }: { etiqueta: string; texto: string }) {
  const id = useId();
  const [abierta, setAbierta] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const burbuja = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!abierta) return;
    const cerrar = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierta(false); };
    const ocultar = () => setAbierta(false);
    document.addEventListener('keydown', cerrar);
    window.addEventListener('scroll', ocultar, { passive: true, capture: true });
    return () => {
      document.removeEventListener('keydown', cerrar);
      window.removeEventListener('scroll', ocultar, { capture: true });
    };
  }, [abierta]);

  useLayoutEffect(() => {
    const b = boton.current;
    const t = burbuja.current;
    if (!abierta || !b || !t) return;
    const r = b.getBoundingClientRect();
    const ancho = t.offsetWidth;
    const alto = t.offsetHeight;
    const izquierda = Math.min(Math.max(8, r.left + r.width / 2 - ancho / 2), window.innerWidth - ancho - 8);
    const arriba = r.top - alto - 8 >= 8 ? r.top - alto - 8 : r.bottom + 8;
    t.style.left = `${izquierda}px`;
    t.style.top = `${arriba}px`;
  }, [abierta]);

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- mostrar al pasar el ratón; con teclado la ayuda la abre el botón interior
    <span className="ayuda-emergente" onMouseEnter={() => setAbierta(true)} onMouseLeave={() => setAbierta(false)}>
      <button
        ref={boton}
        type="button"
        className="ayuda-emergente-boton"
        aria-label={etiqueta}
        aria-expanded={abierta}
        aria-describedby={abierta ? id : undefined}
        onClick={() => setAbierta(true)}
        onFocus={() => setAbierta(true)}
        onBlur={() => setAbierta(false)}
      >
        <i className="fas fa-question" aria-hidden="true" />
      </button>
      {abierta ? <span ref={burbuja} id={id} role="tooltip" className="ayuda-emergente-texto">{texto}</span> : null}
    </span>
  );
}
