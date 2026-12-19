// Tu Gobierno en Números: directorio de tableros de rendición de cuentas del Organismo Ejecutivo.
// El HTML se genera al compilar (uno por idioma); el paquete `tableros` se lee en el navegador a
// través de @/lib/datos. Los textos de `editables` los puede reemplazar el panel (texts_tableros).
// Los tableros se enlazan (se abren en otra ventana); no se incrustan.
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PaginaControlada } from '@/components/PaginaControlada';
import { FondoHeroe, type Fondo } from '@/components/FondoHeroe';
import { TextoEditable } from '@/components/TextoEditable';
import { IDIOMAS, idiomaDe } from '@/i18n/idiomas';
import { DirectorioTableros } from '@/features/tableros/DirectorioTableros';
import { IndicadoresTableros } from '@/features/tableros/IndicadoresTableros';
import '@/features/tableros/tableros.css';
import { ProveedorTextos } from '@/i18n/ProveedorTextos';

// Fondos por defecto (los mismos del sitio heredado); el panel los reemplaza con `ui_config`.
const FONDOS: readonly Fondo[] = [
  { url: '/img/gobiernoNumerosWall2.jpg', titulo: '' },
  { url: '/img/gobiernoNumerosWall.jpg', titulo: '' },
  { url: '/img/gobiernoNumerosWall3.jpg', titulo: '' },
  { url: '/img/numeros.png', titulo: '' }
];

const GLOSARIO = [
  { clave: 'rendicion', icono: 'fa-hand-holding-heart' },
  { clave: 'gobiernoAbierto', icono: 'fa-people-arrows' },
  { clave: 'datosAbiertos', icono: 'fa-cloud-upload-alt' },
  { clave: 'indicador', icono: 'fa-chart-bar' }
] as const;

const CARACTERISTICAS = [
  { clave: 'sobre.feat1', icono: 'fa-chart-pie' },
  { clave: 'sobre.feat2', icono: 'fa-share-alt' },
  { clave: 'sobre.feat3', icono: 'fa-download' },
  { clave: 'sobre.feat4', icono: 'fa-eye' }
] as const;

const PREGUNTAS = [1, 2, 3, 4, 5] as const;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = idiomaDe((await params).locale);
  const t = await getTranslations({ locale, namespace: 'tableros.meta' });
  return {
    title: t('titulo'),
    description: t('descripcion'),
    alternates: {
      canonical: `/${locale}/gobierno_en_numeros/`,
      languages: Object.fromEntries(IDIOMAS.map((i) => [i, `/${i}/gobierno_en_numeros/`]))
    }
  };
}

/** Texto editable de esta página (catálogo `tableros.editables` + texts_tableros). */
function E({ clave }: { clave: string }) {
  return <TextoEditable espacio="tableros" paquete="texts_tableros" clave={clave} />;
}

export default async function PaginaTableros({ params }: Props) {
  const locale = idiomaDe((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'tableros' });

  return (
    <ProveedorTextos espacios={['tableros']}>
    <PaginaControlada pagina="tableros">
      <main id="contenido" tabIndex={-1} className="pag-tableros">
        <section className="hero" aria-labelledby="tableros-heroe-titulo">
          <FondoHeroe modulo="tableros" porDefecto={FONDOS} />
          <div className="container hero-inner">
            <div className="hero-eyebrow"><span aria-hidden="true" /><E clave="hero.eyebrow" /></div>
            <h1 id="tableros-heroe-titulo"><E clave="hero.title_prefix" /> <br /><em><E clave="hero.title_highlight" /></em></h1>
            <p className="hero-lema"><E clave="hero.lema" /></p>
            <p className="hero-sub"><E clave="hero.sub" /></p>
            <div className="hero-actions">
              <a href="#directorio" className="btn-primary"><i className="fas fa-chart-simple" aria-hidden="true" /> <E clave="hero.cta_primary" /></a>
              <a href="#sobre" className="btn-outline"><i className="fas fa-info-circle" aria-hidden="true" /> <E clave="hero.cta_secondary" /></a>
            </div>
          </div>
        </section>

        <IndicadoresTableros />

        <div className="container">
          <section className="section" id="sobre" aria-labelledby="sobre-titulo">
            <div className="about-section">
              <div className="about-content">
                <div className="section-tag"><E clave="sobre.tag" /></div>
                <h2 id="sobre-titulo"><E clave="sobre.title_prefix" /> <em><E clave="sobre.title_highlight" /></em></h2>
                <p><E clave="sobre.p1" /></p>
                <p><E clave="sobre.p2" /></p>
                <ul className="about-features">
                  {CARACTERISTICAS.map((c) => (
                    <li key={c.clave} className="about-feature"><i className={`fas ${c.icono}`} aria-hidden="true" /><span><E clave={c.clave} /></span></li>
                  ))}
                </ul>
                <img className="about-logo" src="/img/gobierno_en_numerosV2.webp" alt={t('imagenes.logo')} loading="lazy" decoding="async" />
              </div>
              <div className="about-image">
                <img src="/img/tablero.webp" alt={t('imagenes.tablero')} loading="lazy" decoding="async" />
              </div>
            </div>
          </section>

          <DirectorioTableros />

          <section className="section section-sin-margen" id="glosario" aria-labelledby="glosario-titulo">
            <div className="section-header center">
              <div className="section-tag"><E clave="glosario.tag" /></div>
              <h2 className="section-title" id="glosario-titulo"><E clave="glosario.title" /></h2>
            </div>
            <ul className="glosario-panel-grid">
              {GLOSARIO.map((g) => (
                <li key={g.clave} className="glosario-card">
                  <div className="glosario-icon"><i className={`fas ${g.icono}`} aria-hidden="true" /></div>
                  <h3>{t(`glosario.${g.clave}.titulo`)}</h3>
                  <p>{t(`glosario.${g.clave}.descripcion`)}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="section section-sin-margen" id="faq" aria-labelledby="faq-titulo">
            <div className="section-header center">
              <div className="section-tag"><E clave="faq.tag" /></div>
              <h2 className="section-title" id="faq-titulo"><E clave="faq.title" /></h2>
              <p className="section-sub"><E clave="faq.sub" /></p>
            </div>
            <div className="faq-wrap">
              {PREGUNTAS.map((n) => (
                <details key={n} className="faq-item">
                  <summary className="faq-q"><span><E clave={`faq.q${n}`} /></span> <i className="fas fa-chevron-down" aria-hidden="true" /></summary>
                  <div className="faq-a"><E clave={`faq.a${n}`} /></div>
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
