// Directorio: Acceso al Ejecutivo. Unidades de Acceso a la Información Pública del Organismo
// Ejecutivo con filtros, búsqueda por voz, ficha por institución y exportación. Los textos del
// encabezado y de las secciones informativas se pueden editar desde el panel (`texts_directorio`,
// solo en español); los datos se leen en el navegador (paquete `directorio`).
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { FondoHeroe, type Fondo } from '@/components/FondoHeroe';
import { PaginaControlada } from '@/components/PaginaControlada';
import { TextoEditable } from '@/components/TextoEditable';
import { IDIOMAS, idiomaDe } from '@/i18n/idiomas';
import { Directorio } from '@/features/directorio/Directorio';
import '@/features/directorio/directorio.css';
import { ProveedorTextos } from '@/i18n/ProveedorTextos';

// Fondos por defecto (los mismos del sitio heredado); el panel los reemplaza con `ui_config`.
const FONDOS: readonly Fondo[] = [
  { url: '/img/directoriov2.2.png', titulo: '' },
  { url: '/img/wallpaperdirectorio.jpg', titulo: '' },
  { url: '/img/wallpaper_directorio_acceso_ejecutivo.png', titulo: '' },
  { url: '/img/wallpaperportal3.jpg', titulo: '' },
  { url: '/img/logodirectorio2.png', titulo: '' }
];

const PILDORAS = [
  ['fa-envelope', 'pill1'], ['fa-phone-alt', 'pill2'], ['fa-globe', 'pill3'], ['fa-file-alt', 'pill4'], ['fa-building', 'pill5']
] as const;
const GLOSARIO = [
  ['fa-info-circle', 1], ['fa-hand-holding-heart', 2], ['fa-file-alt', 3], ['fa-envelope', 4], ['fa-university', 5]
] as const;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = idiomaDe((await params).locale);
  const t = await getTranslations({ locale, namespace: 'directorio.meta' });
  return {
    title: t('titulo'),
    description: t('descripcion'),
    alternates: {
      canonical: `/${locale}/directorio/`,
      languages: Object.fromEntries(IDIOMAS.map((i) => [i, `/${i}/directorio/`]))
    }
  };
}

function Editable({ clave }: { clave: string }) {
  return <TextoEditable espacio="directorio" paquete="texts_directorio" clave={clave} />;
}

export default async function PaginaDirectorio({ params }: Props) {
  const locale = idiomaDe((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'directorio' });

  const servicios = (
    <section className="section" id="servicios" aria-labelledby="servicios-titulo">
      <div className="section-header center">
        <div className="section-tag"><Editable clave="servicios.tag" /></div>
        <h2 className="section-title" id="servicios-titulo"><Editable clave="servicios.title" /></h2>
        <p className="section-sub"><Editable clave="servicios.sub" /></p>
      </div>
      <ul className="channels-row">
        {PILDORAS.map(([icono, clave]) => (
          <li key={clave} className="channel-pill">
            <div className="channel-pill-icon" aria-hidden="true"><i className={`fas ${icono}`} /></div>
            <span><Editable clave={`servicios.${clave}`} /></span>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <ProveedorTextos espacios={['directorio']}>
    <PaginaControlada pagina="directorio">
      <main id="contenido" tabIndex={-1} className="pagina-directorio">
        <section className="hero" aria-labelledby="directorio-heroe">
          <FondoHeroe modulo="directorio" porDefecto={FONDOS} />
          <div className="container hero-inner">
            <div className="hero-eyebrow"><span /><Editable clave="hero.eyebrow" /></div>
            <h1 id="directorio-heroe"><Editable clave="hero.title_prefix" /><br /><em><Editable clave="hero.title_highlight" /></em></h1>
            <p className="hero-lema"><Editable clave="hero.lema" /></p>
            <p className="hero-sub"><Editable clave="hero.sub" /></p>
            <div className="hero-actions">
              <a href="#directorio" className="btn-primary"><i className="fas fa-search" aria-hidden="true" /> <Editable clave="hero.cta_primary" /></a>
              <a href="#sobre" className="btn-outline"><i className="fas fa-info-circle" aria-hidden="true" /> <Editable clave="hero.cta_secondary" /></a>
            </div>
          </div>
        </section>

        <Directorio servicios={servicios} />

        <div className="container">
          <section className="section dir-sin-margen" id="sobre" aria-labelledby="sobre-titulo">
            <div className="info-band">
              <div className="info-band-text">
                <h2 className="section-tag on-dark" id="sobre-titulo"><Editable clave="sobre.tag" /></h2>
                <p className="lead">
                  <Editable clave="sobre.lead_prefix" /> <em><Editable clave="sobre.lead_highlight" /></em> <Editable clave="sobre.lead_suffix" />
                </p>
                <div className="accordion">
                  {[1, 2, 3, 4].map((n) => (
                    <details key={n} className="accordion-item" name="directorio-sobre" open={n === 1}>
                      <summary className="accordion-q"><span><Editable clave={`sobre.acc${n}_q`} /></span> <i className="fas fa-chevron-down acc-icon" aria-hidden="true" /></summary>
                      <div className="accordion-a"><Editable clave={`sobre.acc${n}_a`} /></div>
                    </details>
                  ))}
                </div>
              </div>
              <div className="info-band-img">
                <img src="/img/logodirectorio2.webp" alt={t('sobre.imagenAlt')} />
              </div>
            </div>
          </section>

          <section className="section dir-sin-margen" id="glosario" aria-labelledby="glosario-titulo">
            <div className="section-header center">
              <div className="section-tag"><Editable clave="glosario.tag" /></div>
              <h2 className="section-title" id="glosario-titulo"><Editable clave="glosario.title" /></h2>
            </div>
            <ul className="glosario-grid">
              {GLOSARIO.map(([icono, n]) => (
                <li key={n} className="glosario-card">
                  <div className="glosario-icon" aria-hidden="true"><i className={`fas ${icono}`} /></div>
                  <h3><Editable clave={`glosario.card${n}_title`} /></h3>
                  <p><Editable clave={`glosario.card${n}_desc`} /></p>
                </li>
              ))}
            </ul>
          </section>

          <section className="section dir-sin-margen" id="faq" aria-labelledby="faq-titulo">
            <div className="section-header center">
              <div className="section-tag"><Editable clave="faq.tag" /></div>
              <h2 className="section-title" id="faq-titulo"><Editable clave="faq.title" /></h2>
              <p className="section-sub"><Editable clave="faq.sub" /></p>
            </div>
            <div className="faq-wrap">
              {[1, 2, 3, 4, 5].map((n) => (
                <details key={n} className="faq-item" name="directorio-faq">
                  <summary className="faq-q"><span><Editable clave={`faq.q${n}`} /></span> <i className="fas fa-chevron-down" aria-hidden="true" /></summary>
                  <div className="faq-a"><Editable clave={`faq.a${n}`} /></div>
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
