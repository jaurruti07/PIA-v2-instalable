'use client';
// "Nuestras plataformas": tarjetas que giran (frente: nombre; reverso: qué es, por qué importa y
// enlace) en un carrusel con desplazamiento nativo. Las páginas ocultas en `pages_visibility` no
// aparecen. El reverso se muestra con el puntero encima o con el foco dentro (teclado).
import { useRef } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useVisibilidadPaginas } from '@/lib/visibilidad';
import { EnlaceExterno } from '@/components/EnlaceExterno';
import { esExterna, hrefPlataforma, plataformasVisibles, type Plataforma } from './plataformas';
import { useTextosFijosInicio, useTextosInicio } from './useTextosInicio';
import { useCarrusel } from '@/lib/useCarrusel';
import { urlImagen } from '@/lib/imagenes';

interface TextosTarjeta { title: string; quote: string; what_is: string; why_matters: string; cta: string }

function useTextosTarjeta() {
  const te = useTextosInicio();
  const tf = useTextosFijosInicio();
  return (p: Plataforma): TextosTarjeta => {
    if (p.clave === 'vehiculos') {
      return {
        title: tf('plataformas.vehiculos.title'), quote: tf('plataformas.vehiculos.quote'),
        what_is: tf('plataformas.vehiculos.what_is'), why_matters: tf('plataformas.vehiculos.why_matters'),
        cta: tf('plataformas.vehiculos.cta')
      };
    }
    const c = p.clave;
    return {
      title: te(`plataformas.${c}.title`), quote: te(`plataformas.${c}.quote`),
      what_is: te(`plataformas.${c}.what_is`), why_matters: te(`plataformas.${c}.why_matters`),
      cta: te(`plataformas.${c}.cta`)
    };
  };
}

function Tarjeta({ p, textos }: { p: Plataforma; textos: TextosTarjeta }) {
  const idioma = useLocale();
  const t = useTranslations('inicio.ui.plataformas');
  const tm = useTranslations('comun.menu');
  const href = hrefPlataforma(p, idioma);
  const contenidoEnlace = <><i className="fas fa-arrow-right" aria-hidden="true" /> {textos.cta}<span className="sr-only"> — {textos.title}</span></>;

  return (
    <article className="plat-card" aria-labelledby={`plat-${p.clave}`}>
      <img className="plat-card-bg" src={urlImagen(p.imagen)} alt="" loading="lazy" decoding="async" />
      <div className="plat-front">
        <div className="plat-logo-wrap"><i className={`fas ${p.icono}`} aria-hidden="true" /></div>
        <div className="plat-front-foot">
          <h3 id={`plat-${p.clave}`}>{textos.title}</h3>
          <div className="plat-front-line" />
        </div>
      </div>
      <div className="plat-back">
        <p className="plat-back-quote">{textos.quote}</p>
        <div className="plat-back-item">
          <h4><i className="fas fa-question-circle" aria-hidden="true" /> {t('queEs')}</h4>
          <p>{textos.what_is}</p>
        </div>
        <div className="plat-back-item">
          <h4><i className="fas fa-star-of-life" aria-hidden="true" /> {t('porQueImporta')}</h4>
          <p>{textos.why_matters}</p>
        </div>
        {esExterna(p) ? (
          <EnlaceExterno href={href} className="plat-link" avisoVentana={tm('abreNuevaVentana')}>{contenidoEnlace}</EnlaceExterno>
        ) : (
          <a href={href} className="plat-link">{contenidoEnlace}</a>
        )}
      </div>
    </article>
  );
}

export function CarruselPlataformas() {
  const te = useTextosInicio();
  const tf = useTextosFijosInicio();
  const t = useTranslations('inicio.ui');
  const { paginas } = useVisibilidadPaginas();
  const lista = plataformasVisibles(paginas);
  const textosDe = useTextosTarjeta();
  const pistaRef = useRef<HTMLUListElement>(null);
  const carrusel = useCarrusel(pistaRef, lista.length, 5500);

  return (
    <section className="platforms-section" id="plataformas" aria-labelledby="plataformas-titulo">
      <div className="container">
        <div className="section-header center">
          <p className="section-tag on-dark texto-cian centrado">{te('plataformas.tag')}</p>
          <h2 className="section-title on-dark" id="plataformas-titulo">{te('plataformas.title')}</h2>
          <p className="section-sub sub-tenue">{te('plataformas.subtitle')}</p>
          <p className="section-sub sub-tenue">
            {te('plataformas.choose_label')}{' '}
            <strong className="texto-cian">{tf('plataformas.grupo1')}</strong>,{' '}
            <strong className="texto-cian">{tf('plataformas.grupo2')}</strong>,{' '}
            <strong className="texto-cian">{tf('plataformas.grupo3')}</strong> {tf('porque.y')}{' '}
            <strong className="texto-cian">{tf('plataformas.grupo4')}</strong>
          </p>
          <p className="platform-hint"><i className="fas fa-hand-pointer" aria-hidden="true" /> {te('plataformas.hint')}</p>
        </div>

        <div className="plat-carrusel" role="region" aria-roledescription="carrusel" aria-label={t('plataformas.carrusel')} {...carrusel.manejadores}>
          <ul className="plat-pista" ref={pistaRef}>
            {lista.map((p) => <li key={p.clave} className="plat-item"><Tarjeta p={p} textos={textosDe(p)} /></li>)}
          </ul>
          {carrusel.posiciones > 1 ? (
            <>
              <button type="button" className="plat-nav-btn plat-prev" aria-label={t('plataformas.anterior')} onClick={carrusel.anterior}>
                <i className="fas fa-chevron-left" aria-hidden="true" />
              </button>
              <button type="button" className="plat-nav-btn plat-next" aria-label={t('plataformas.siguiente')} onClick={carrusel.siguiente}>
                <i className="fas fa-chevron-right" aria-hidden="true" />
              </button>
              <div className="carrusel-controles">
                <button type="button" className="carrusel-pausa" aria-pressed={carrusel.pausado} onClick={carrusel.alternarPausa}>
                  <i className={`fas ${carrusel.pausado ? 'fa-play' : 'fa-pause'}`} aria-hidden="true" />
                  <span className="sr-only">{carrusel.pausado ? t('reanudar') : t('pausar')}</span>
                </button>
                <div className="carrusel-puntos">
                  {Array.from({ length: carrusel.posiciones }, (_, i) => (
                    <button
                      key={i}
                      type="button"
                      className={`carrusel-punto${i === carrusel.actual ? ' activo' : ''}`}
                      aria-label={t('plataformas.irA', { numero: i + 1, total: carrusel.posiciones })}
                      aria-current={i === carrusel.actual ? 'true' : undefined}
                      onClick={() => carrusel.ir(i)}
                    />
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
