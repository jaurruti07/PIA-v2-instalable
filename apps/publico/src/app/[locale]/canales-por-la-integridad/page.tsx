// Canales por la Integridad: canales de denuncia administrativa de las instituciones del Organismo
// Ejecutivo, con filtros, búsqueda por voz, favoritos, ficha por institución, exportación y (si el
// panel lo activa) el tablero de cumplimiento del protocolo CNC. Los textos se pueden editar desde
// el panel (`texts_canales`, solo en español); los datos se leen en el navegador (paquetes
// `canales` y `canales_settings`).
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { EnlaceExterno } from '@/components/EnlaceExterno';
import { FondoHeroe, type Fondo } from '@/components/FondoHeroe';
import { PaginaControlada } from '@/components/PaginaControlada';
import { TextoEditable } from '@/components/TextoEditable';
import { CarruselTarjetas } from '@/components/listados/CarruselTarjetas';
import { IDIOMAS, idiomaDe } from '@/i18n/idiomas';
import { Canales } from '@/features/canales/Canales';
import { SeccionTableroCnc } from '@/features/canales/TableroCnc';
import '@/features/canales/canales.css';
import { ProveedorTextos } from '@/i18n/ProveedorTextos';

// Fondos por defecto (los mismos del sitio heredado); el panel los reemplaza con `ui_config`.
const FONDOS: readonly Fondo[] = [
  { url: '/img/canalesfondobanner.png', titulo: '' },
  { url: '/img/wallpapercanales1.jpg', titulo: '' },
  { url: '/img/wallpapercanales4.jpg', titulo: '' },
  { url: '/img/wallpapercanales5.jpg', titulo: '' },
  { url: '/img/L2.png', titulo: '' }
];

const DEFINICIONES = ['fa-gavel', 'fa-exclamation-triangle', 'fa-balance-scale', 'fa-hand-holding-usd', 'fa-comment-dots'] as const;
const VIGILANDO = ['fa-clock', 'fa-user-shield', 'fa-tasks', 'fa-gavel'] as const;
const VIGILANDO_URL = 'https://vigilando.pia.gob.gt';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = idiomaDe((await params).locale);
  const t = await getTranslations({ locale, namespace: 'canales.meta' });
  return {
    title: t('titulo'),
    description: t('descripcion'),
    alternates: {
      canonical: `/${locale}/canales-por-la-integridad/`,
      languages: Object.fromEntries(IDIOMAS.map((i) => [i, `/${i}/canales-por-la-integridad/`]))
    }
  };
}

function Editable({ clave }: { clave: string }) {
  return <TextoEditable espacio="canales" paquete="texts_canales" clave={clave} />;
}

export default async function PaginaCanales({ params }: Props) {
  const locale = idiomaDe((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'canales' });
  const correo = t('faq.correo');

  return (
    <ProveedorTextos espacios={['canales']}>
    <PaginaControlada pagina="canales">
      <main id="contenido" tabIndex={-1} className="pagina-canales">
        <section className="hero" aria-labelledby="canales-heroe">
          <FondoHeroe modulo="canales" porDefecto={FONDOS} />
          <div className="container hero-inner">
            <div className="hero-eyebrow"><span /><Editable clave="hero.eyebrow" /></div>
            <h1 id="canales-heroe"><Editable clave="hero.title_prefix" /><br /><em><Editable clave="hero.title_highlight" /></em></h1>
            <p className="hero-lema"><Editable clave="hero.lema" /></p>
            <p className="hero-sub"><Editable clave="hero.sub" /></p>
            <div className="hero-actions">
              <div className="hero-actions-primary">
                <a href="#directorio" className="btn-hero-main"><i className="fas fa-search" aria-hidden="true" /> <Editable clave="hero.cta_primary" /></a>
              </div>
              <div className="hero-actions-secondary">
                {/* La «Guía de Denuncia Segura» multilingüe del heredado estaba oculta (PIA_GUIA_MULTILINGUE_VISIBLE) y no se
                    migra; lectura en voz alta y accesibilidad: panel del encabezado (PanelAccesibilidad). */}
                <a href="#sobre" className="btn-hero-sub"><i className="fas fa-info-circle icono-cian" aria-hidden="true" /> <Editable clave="hero.cta_secondary" /></a>
              </div>
              <p className="hero-security-notice">
                <i className="fas fa-lock" aria-hidden="true" />
                <span><strong><Editable clave="hero.security_label" /></strong> <Editable clave="hero.security_text" /></span>
              </p>
            </div>
          </div>
        </section>

        <Canales />

        <div className="container">
          <section className="section" id="sobre" aria-labelledby="sobre-titulo">
            <div className="info-band">
              <div className="info-band-text">
                <h2 className="section-tag on-dark" id="sobre-titulo"><Editable clave="sobre.tag" /></h2>
                <p className="lead">
                  <Editable clave="sobre.lead_prefix" /> <em><Editable clave="sobre.lead_emphasis" /></em><Editable clave="sobre.lead_suffix" />
                </p>
                <div className="accordion">
                  {[1, 2, 3].map((n) => (
                    <details key={n} className="accordion-item" name="canales-sobre">
                      <summary className="accordion-q"><span><Editable clave={`sobre.acc${n}_q`} /></span> <i className="fas fa-chevron-down acc-icon" aria-hidden="true" /></summary>
                      <div className="accordion-a"><Editable clave={`sobre.acc${n}_a`} /></div>
                    </details>
                  ))}
                </div>
              </div>
              <div className="info-band-img">
                <img src="/img/L2.webp" alt={t('sobre.imagenAlt')} />
              </div>
            </div>
          </section>

          <section className="section" id="definiciones" aria-labelledby="definiciones-titulo">
            <div className="section-header center">
              <div className="section-tag"><Editable clave="definiciones.tag" /></div>
              <h2 className="section-title" id="definiciones-titulo"><Editable clave="definiciones.title" /></h2>
              <p className="section-sub"><Editable clave="definiciones.sub" /></p>
            </div>
            <CarruselTarjetas etiqueta={t('definiciones.carrusel')} anterior={t('definiciones.anterior')} siguiente={t('definiciones.siguiente')} vacio="">
              {DEFINICIONES.map((icono, n) => (
                <div key={icono} className="def-card">
                  <div className="def-icon" aria-hidden="true"><i className={`fas ${icono}`} /></div>
                  <h3><Editable clave={`definiciones.def${n + 1}_title`} /></h3>
                  <p><Editable clave={`definiciones.def${n + 1}_desc`} /></p>
                </div>
              ))}
            </CarruselTarjetas>
          </section>
        </div>

        <SeccionTableroCnc />

        <div className="container">
          <section className="can-vigilando" aria-labelledby="vigilando-titulo">
            <div className="vigilando-section">
              <div className="vigilando-text">
                <div className="vigilando-eyebrow"><i className="fas fa-circle vigilando-punto" aria-hidden="true" /> <Editable clave="vigilando.eyebrow" /></div>
                <h2 className="vigilando-title" id="vigilando-titulo">
                  <Editable clave="vigilando.title_line1" /><br /><Editable clave="vigilando.title_line2" />{' '}
                  <em><Editable clave="vigilando.title_em1" /><br /><Editable clave="vigilando.title_em2" /></em>
                </h2>
                <p className="vigilando-desc"><strong className="vigilando-marca"><Editable clave="vigilando.desc_brand" /></strong> <Editable clave="vigilando.desc_body" /></p>
                <div className="vigilando-actions">
                  <EnlaceExterno href={`${VIGILANDO_URL}/#/inicio`} className="vigilando-btn-primary" avisoVentana={t('vigilando.nuevaVentana')}>
                    <i className="fas fa-flag-checkered" aria-hidden="true" /> <Editable clave="vigilando.cta_primary" />
                  </EnlaceExterno>
                  <EnlaceExterno href={`${VIGILANDO_URL}/#/plataforma`} className="vigilando-btn-secondary" avisoVentana={t('vigilando.nuevaVentana')}>
                    <i className="fas fa-info-circle" aria-hidden="true" /> <Editable clave="vigilando.cta_secondary" />
                  </EnlaceExterno>
                </div>
              </div>
              <div className="vigilando-visual">
                <div className="vigilando-cards-stack">
                  <div className="vg-badge-wrap"><div className="vg-badge"><i className="fas fa-shield-alt" aria-hidden="true" /><Editable clave="vigilando.badge" /></div></div>
                  {VIGILANDO.map((icono, n) => (
                    <div key={icono} className="vg-feature-card">
                      <div className="vg-feature-icon" aria-hidden="true"><i className={`fas ${icono}`} /></div>
                      <div className="vg-feature-text">
                        <h3><Editable clave={`vigilando.feat${n + 1}_title`} /></h3>
                        <p><Editable clave={`vigilando.feat${n + 1}_desc`} /></p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="section can-faq" id="faq" aria-labelledby="faq-titulo">
            <div className="section-header center">
              <div className="section-tag"><Editable clave="faq.tag" /></div>
              <h2 className="section-title" id="faq-titulo"><Editable clave="faq.title" /></h2>
              <p className="section-sub"><Editable clave="faq.sub" /></p>
            </div>
            <div className="faq-wrap">
              {[1, 2, 3, 4, 5].map((n) => (
                <details key={n} className="faq-item" name="canales-faq">
                  <summary className="faq-q"><span><Editable clave={`faq.q${n}`} /></span> <i className="fas fa-chevron-down" aria-hidden="true" /></summary>
                  <div className="faq-a">
                    {n === 5
                      ? <><Editable clave="faq.a5_prefix" /> <a href={`mailto:${correo}`} className="faq-correo">{correo}</a> <Editable clave="faq.a5_suffix" /></>
                      : <Editable clave={`faq.a${n}`} />}
                  </div>
                </details>
              ))}
            </div>
          </section>
        </div>
      </main>
    </PaginaControlada>
    </ProveedorTextos>
  );
}
