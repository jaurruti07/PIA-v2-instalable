'use client';
// Punto de acceso a la accesibilidad en TODAS las páginas (botón del encabezado): alto contraste,
// tamaño de texto (HerramientasAccesibilidad) y lectura en voz alta del contenido principal
// (<main id="contenido">). El sitio heredado solo tenía estas herramientas en la portada.
//
// Es un panel desplegable (botón con aria-expanded), no un diálogo modal: Esc o un clic fuera lo
// cierran y el foco vuelve al botón.
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { BotonLeerEnVoz } from './BotonLeerEnVoz';
import { HerramientasAccesibilidad } from './HerramientasAccesibilidad';

function textoPrincipal(): string {
  const main = document.getElementById('contenido');
  return main ? main.innerText.replace(/\s+\n/g, '\n').trim() : '';
}

export function PanelAccesibilidad() {
  const t = useTranslations('comun.accesibilidad');
  const [abierto, setAbierto] = useState(false);
  const id = useId();
  const contenedor = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const alTeclado = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setAbierto(false); boton.current?.focus(); }
    };
    const alPulsar = (e: PointerEvent) => {
      if (contenedor.current && !contenedor.current.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('keydown', alTeclado);
    document.addEventListener('pointerdown', alPulsar);
    return () => {
      document.removeEventListener('keydown', alTeclado);
      document.removeEventListener('pointerdown', alPulsar);
    };
  }, [abierto]);

  return (
    <div className="panel-accesibilidad" ref={contenedor}>
      <button
        ref={boton}
        type="button"
        className="panel-accesibilidad-boton"
        aria-expanded={abierto}
        aria-controls={id}
        aria-label={t('abrir')}
        title={t('abrir')}
        onClick={() => setAbierto((v) => !v)}
      >
        <i className="fas fa-universal-access" aria-hidden="true" />
      </button>
      <div id={id} className="panel-accesibilidad-contenido" role="region" aria-label={t('panel')} hidden={!abierto}>
        <HerramientasAccesibilidad />
        <BotonLeerEnVoz className="a11y-btn-opt" obtenerTexto={textoPrincipal} etiqueta={t('leerPagina')} />
      </div>
    </div>
  );
}
