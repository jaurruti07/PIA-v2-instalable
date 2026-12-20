'use client';
// Encabezado de la portada: carrusel de fondos (ui_config.backgrounds.portal), título y acciones.
import { useTranslations } from 'next-intl';
import { FondoHeroe, type Fondo } from '@/components/FondoHeroe';
import { EnlaceExterno } from '@/components/EnlaceExterno';
import { ENLACES_EXTERNOS } from '@/lib/rutas';
import { BotonInstalar } from '@/features/pwa/BotonInstalar';
import { useTextosInicio } from './useTextosInicio';

// Fondos por defecto (los de la portada heredada); el panel los reemplaza con `ui_config`.
const FONDOS: readonly Fondo[] = [
  { url: '/img/wallpaper_directorio_acceso_ejecutivo.png', titulo: '' },
  { url: '/img/gobiernoNumerosWall.jpg', titulo: '' },
  { url: '/img/wallpaperportal2.png', titulo: '' },
  { url: '/img/wallpaperportal3.jpg', titulo: '' },
  { url: '/img/numeros.png', titulo: '' }
];

export function HeroeInicio() {
  const te = useTextosInicio();
  const tm = useTranslations('comun.menu');

  return (
    <section className="hero" id="inicio" aria-labelledby="inicio-titulo">
      <FondoHeroe modulo="portal" porDefecto={FONDOS} />
      <div className="container hero-inner">
        <p className="hero-eyebrow"><span aria-hidden="true" /> {te('hero.eyebrow')}</p>
        <h1 id="inicio-titulo">{te('hero.title_prefix')}<br /><em>{te('hero.title_highlight')}</em></h1>
        <p className="hero-sub">{te('hero.subtitle')}</p>
        <p className="hero-contact">
          <i className="fas fa-envelope" aria-hidden="true" /> <span>{te('hero.contact_label')}</span>
        </p>
        <div className="hero-actions">
          <a href="#plataformas" className="btn-outline">
            <i className="fas fa-th-large" aria-hidden="true" /> {te('hero.cta_explore')}
          </a>
          <EnlaceExterno href={ENLACES_EXTERNOS.vigilando} className="btn-primary" avisoVentana={tm('abreNuevaVentana')}>
            <i className="fas fa-flag-checkered" aria-hidden="true" /> {te('hero.cta_report')}
          </EnlaceExterno>
          <BotonInstalar ubicacion="portada" className="pwa-boton-portada" />
        </div>
      </div>
    </section>
  );
}
