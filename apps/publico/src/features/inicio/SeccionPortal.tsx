'use client';
// "¿Por qué existe?" + módulo plegable de inclusión universal (guía por voz en seis idiomas).
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { safeImageUrl } from '@pia/datos';
import { urlImagen } from '@/lib/imagenes';
import { EnlaceExterno } from '@/components/EnlaceExterno';
import { ENLACES_EXTERNOS } from '@/lib/rutas';
import { useBundle } from '@/lib/useBundle';
import { useTextosFijosInicio, useTextosInicio } from './useTextosInicio';
import { GuiaInclusion } from './GuiaInclusion';

const IMAGEN_POR_DEFECTO = '/img/wallpaperdirectorio.jpg';

function useImagenPorque(): string {
  const ui = useBundle('ui_config');
  if (ui.estado !== 'listo') return urlImagen(IMAGEN_POR_DEFECTO);
  const portal = ui.datos?.sectionImages.portal;
  const raw = portal && typeof portal === 'object' ? portal.porqueExiste : undefined;
  return urlImagen(safeImageUrl(raw) ?? IMAGEN_POR_DEFECTO);
}

export function SeccionPortal() {
  const te = useTextosInicio();
  const tf = useTextosFijosInicio();
  const tm = useTranslations('comun.menu');
  const imagen = useImagenPorque();
  const [abierto, setAbierto] = useState(false);
  const moduloRef = useRef<HTMLDivElement>(null);
  const recienAbierto = useRef(false);

  useEffect(() => {
    if (!abierto || !recienAbierto.current) return;
    recienAbierto.current = false;
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    moduloRef.current?.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' });
  }, [abierto]);

  const alternar = () => {
    recienAbierto.current = !abierto;
    setAbierto((v) => !v);
  };

  return (
    <section className="section" id="portal" aria-labelledby="porque-titulo">
      <div className="portal-band">
        <div className="portal-band-img">
          <img src={imagen} alt={tf('porque.imagen')} loading="lazy" decoding="async" />
        </div>
        <div className="portal-band-text">
          <h2 className="section-tag on-dark texto-cian" id="porque-titulo">{te('porque.tag')}</h2>
          <p className="lead">{te('porque.lead_intro')} <em>{te('porque.lead_emphasis')}</em></p>
          <p>
            {te('porque.body_intro')}{' '}
            <strong className="texto-cian">{te('porque.body_verb_1')}</strong>,{' '}
            <strong className="texto-cian">{te('porque.body_verb_2')}</strong>,{' '}
            <strong className="texto-cian">{te('porque.body_verb_3')}</strong> {tf('porque.y')}{' '}
            <strong className="texto-cian">{te('porque.body_verb_4')}</strong>{' '}
            {te('porque.body_outro')}
          </p>
          <div className="portal-cta-row">
            <a href="#plataformas" className="btn-cyan">
              <i className="fas fa-th-large" aria-hidden="true" /> {te('porque.cta_explore')}
            </a>
            <EnlaceExterno href={ENLACES_EXTERNOS.vigilando} className="btn-ghost" avisoVentana={tm('abreNuevaVentana')}>
              <i className="fas fa-flag-checkered" aria-hidden="true" /> {te('porque.cta_report')}
            </EnlaceExterno>
            <button
              type="button"
              className={`btn-ghost btn-inclusion${abierto ? ' activo' : ''}`}
              aria-expanded={abierto}
              aria-controls="accesibilidad-multilingue"
              onClick={alternar}
            >
              <i className={`fas ${abierto ? 'fa-eye-slash' : 'fa-universal-access'}`} aria-hidden="true" />{' '}
              {abierto ? tf('porque.ocultarInclusion') : te('porque.cta_inclusion')}
            </button>
          </div>
        </div>
      </div>

      <div className="modulo-inclusion" id="accesibilidad-multilingue" ref={moduloRef} hidden={!abierto}>
        {abierto ? <GuiaInclusion alCerrar={alternar} /> : null}
      </div>
    </section>
  );
}
