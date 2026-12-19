'use client';
// Diálogo modal accesible sobre <dialog> nativo: el navegador atrapa el foco, cierra con Esc,
// vuelve inerte el resto de la página y devuelve el foco al elemento que lo abrió.
import { useEffect, useRef, type ReactNode } from 'react';

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  /** id del encabezado que da nombre al diálogo. */
  tituloId: string;
  className?: string;
  children: ReactNode;
}

export function Dialogo({ abierto, onCerrar, tituloId, className, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- clic en el fondo para cerrar; con teclado se cierra con Esc (onCancel)
    <dialog
      ref={ref}
      className={`dialogo${className ? ` ${className}` : ''}`}
      aria-labelledby={tituloId}
      onClose={onCerrar}
      onCancel={(e) => { e.preventDefault(); onCerrar(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }}
    >
      {abierto ? children : null}
    </dialog>
  );
}
