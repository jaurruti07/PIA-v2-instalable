'use client';
// Menú desplegable sobre <details>/<summary> (teclado y lectores de pantalla nativos): «Más acciones»
// de las pantallas y «Mi cuenta» de la barra superior. Se cierra con Esc (el foco vuelve al botón),
// al hacer clic fuera y al elegir una opción.
import { useEffect, useRef, type ReactNode } from 'react';

interface Props {
  /** Contenido del botón (summary). */
  etiqueta: ReactNode;
  className?: string;
  /** Clase del botón (summary). */
  claseBoton?: string;
  children: ReactNode;
}

export function Desplegable({ etiqueta, className, claseBoton = 'boton secundario', children }: Props) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const fuera = (e: PointerEvent) => { if (d.open && e.target instanceof Node && !d.contains(e.target)) d.open = false; };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && d.open) {
        e.stopPropagation();
        d.open = false;
        d.querySelector('summary')?.focus();
      }
    };
    // Elegir una opción (botón o enlace) cierra el menú.
    const elegir = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest('.desplegable-opciones a, .desplegable-opciones button')) d.open = false;
    };
    document.addEventListener('pointerdown', fuera);
    d.addEventListener('keydown', tecla);
    d.addEventListener('click', elegir);
    return () => {
      document.removeEventListener('pointerdown', fuera);
      d.removeEventListener('keydown', tecla);
      d.removeEventListener('click', elegir);
    };
  }, []);

  return (
    <details ref={ref} className={`desplegable${className ? ` ${className}` : ''}`}>
      <summary className={claseBoton}>{etiqueta}</summary>
      <div className="desplegable-opciones">{children}</div>
    </details>
  );
}
