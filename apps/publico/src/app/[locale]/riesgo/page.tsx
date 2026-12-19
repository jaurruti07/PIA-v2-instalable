// Riesgo en la Mira: monitoreo público de la gestión de riesgos de corrupción en el Organismo
// Ejecutivo. El HTML se genera al compilar (uno por idioma); el paquete `riesgo` se lee en el
// navegador a través de @/lib/datos (ProveedorRiesgo). Los textos de `editables` los puede
// reemplazar el panel (texts_riesgo).
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PaginaControlada } from '@/components/PaginaControlada';
import { FondoHeroe, type Fondo } from '@/components/FondoHeroe';
import { TextoEditable } from '@/components/TextoEditable';
import { IDIOMAS, idiomaDe } from '@/i18n/idiomas';
import { CatalogoRiesgo } from '@/features/riesgo/CatalogoRiesgo';
import { ComparadorRiesgo } from '@/features/riesgo/ComparadorRiesgo';
import { ProveedorRiesgo } from '@/features/riesgo/ContextoRiesgo';
import { DatosGestion, SubtituloDatos } from '@/features/riesgo/DatosGestion';
import { IndicadoresRiesgo } from '@/features/riesgo/IndicadoresRiesgo';
import { PanelHeroe } from '@/features/riesgo/PanelHeroe';
import { RiesgosFrecuentes } from '@/features/riesgo/RiesgosFrecuentes';
import '@/features/riesgo/riesgo.css';
import { ProveedorTextos } from '@/i18n/ProveedorTextos';

// Fondos por defecto (los mismos del sitio heredado); el panel los reemplaza con `ui_config`.
const FONDOS: readonly Fondo[] = [
  // gestion-de-riesgo.png se omite: el archivo está dañado en el repositorio (ver scripts/optimizar-imagenes.mjs).
  { url: '/img/riesgo.png', titulo: '' },
  { url: '/img/riesgo2.png', titulo: '' },
  { url: '/img/riesgo3.jpg', titulo: '' }
];

const PILDORAS = [
  { clave: 'hero.pill1', icono: 'fa-search' },
  { clave: 'hero.pill2', icono: 'fa-chart-line' },
  { clave: 'hero.pill3', icono: 'fa-shield-alt' },
  { clave: 'hero.pill4', icono: 'fa-eye' }
] as const;

const PASOS = [
  { n: 1, icono: 'fa-search' },
  { n: 2, icono: 'fa-chart-line' },
  { n: 3, icono: 'fa-users' }
] as const;

const ABORDAJE = [
  { n: 1, icono: 'fa-file-alt' },
  { n: 2, icono: 'fa-book-open' },
  { n: 3, icono: 'fa-shield-alt' },
  { n: 4, icono: 'fa-chart-pie' }
] as const;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = idiomaDe((await params).locale);
  const t = await getTranslations({ locale, namespace: 'riesgo.meta' });
  return {
    title: t('titulo'),
    description: t('descripcion'),
    alternates: {
      canonical: `/${locale}/riesgo/`,
      languages: Object.fromEntries(IDIOMAS.map((i) => [i, `/${i}/riesgo/`]))
    }
  };
}

/** Texto editable de esta página (catálogo `riesgo.editables` + texts_riesgo). */
function E({ clave }: { clave: string }) {
  return <TextoEditable espacio="riesgo" paquete="texts_riesgo" clave={clave} />;
}

/** Encabezado de sección (etiqueta, título y subtítulo editables). */
function Cabecera({ id, seccion, icono, sub = true }: { id: string; seccion: string; icono?: string; sub?: boolean }) {
  return (
    <div className="section-header">
      <div className="section-tag"><E clave={`${seccion}.tag`} /></div>
      <h2 className="section-title" id={id}>
        {icono ? <i className={`fas ${icono} icono-titulo-${seccion}`} aria-hidden="true" /> : null}<E clave={`${seccion}.title`} />
      </h2>
      {sub ? <p className="section-sub"><E clave={`${seccion}.sub`} /></p> : null}
    </div>
  );
}

export default async function PaginaRiesgo({ params }: Props) {
  const locale = idiomaDe((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'riesgo' });

  return (
    <ProveedorTextos espacios={['riesgo']}>
    <PaginaControlada pagina="riesgo">
      <main id="contenido" tabIndex={-1} className="pag-riesgo">
        <ProveedorRiesgo>
          <section className="hero" aria-labelledby="riesgo-heroe-titulo">
            <FondoHeroe modulo="riesgo" porDefecto={FONDOS} />
            <div className="container hero-inner">
              <div className="hero-text">
                <div className="hero-eyebrow"><span aria-hidden="true" /><E clave="hero.eyebrow" /></div>
                <h1 id="riesgo-heroe-titulo" className="hero-logo">
                  <img src="/img/Logo%20RM%20sin%20fondo-transparente.webp" alt={t('heroe.logo')} width={360} height={128} />
                </h1>
                <p className="hero-lema"><i className="fas fa-check-circle" aria-hidden="true" /><E clave="hero.lema" /></p>
                <p className="hero-sub"><E clave="hero.sub" /></p>
                <ul className="hero-pills">
                  {PILDORAS.map((p) => <li key={p.clave} className="hero-pill"><i className={`fas ${p.icono}`} aria-hidden="true" /> <E clave={p.clave} /></li>)}
                </ul>
                <div className="hero-actions">
                  <a href="#catalogo" className="btn-primary"><i className="fas fa-table" aria-hidden="true" /> <E clave="hero.cta_primary" /></a>
                  <a href="#datos-gestion" className="btn-outline-hero"><i className="fas fa-chart-pie" aria-hidden="true" /> <E clave="hero.cta_secondary" /></a>
                </div>
              </div>
              <PanelHeroe />
            </div>
          </section>

          <IndicadoresRiesgo />

          <div className="container">
            <section className="section" id="que-mide" aria-labelledby="que-mide-titulo">
              <div className="card">
                <Cabecera id="que-mide-titulo" seccion="que_mide" />
                <div className="mide-grid">
                  <div className="mide-card si">
                    <div className="mide-card-icon" aria-hidden="true"><i className="fas fa-check-circle" /></div>
                    <h3><E clave="que_mide.si_title" /></h3>
                    <p><E clave="que_mide.si_prefix" /> <strong><E clave="que_mide.si_emphasis" /></strong> <E clave="que_mide.si_suffix" /></p>
                  </div>
                  <div className="mide-card no">
                    <div className="mide-card-icon" aria-hidden="true"><i className="fas fa-ban" /></div>
                    <h3><E clave="que_mide.no_title" /></h3>
                    <p><E clave="que_mide.no_desc" /></p>
                  </div>
                </div>
              </div>
            </section>

            <section className="section section-sin-margen" id="cumplir" aria-labelledby="cumplir-titulo">
              <div className="card">
                <Cabecera id="cumplir-titulo" seccion="cumplir" />
                <ol className="steps-row">
                  {PASOS.map((p) => (
                    <li key={p.n} className="step-card">
                      <div className="step-num" aria-hidden="true">{`0${p.n}`}</div>
                      <div className="step-icon" aria-hidden="true"><i className={`fas ${p.icono}`} /></div>
                      <h3><E clave={`cumplir.step${p.n}_title`} /></h3>
                      <p><E clave={`cumplir.step${p.n}_desc`} /></p>
                      <span className="step-badge"><E clave={`cumplir.step${p.n}_badge`} /></span>
                    </li>
                  ))}
                </ol>
                <div className="method-note nota-centrada"><i className="fas fa-lock icono-azul" aria-hidden="true" /><E clave="cumplir.note" /></div>
              </div>
            </section>

            <section className="section section-sin-margen" id="riesgos" aria-labelledby="riesgos-titulo">
              <div className="card">
                <Cabecera id="riesgos-titulo" seccion="riesgos" icono="fa-exclamation-triangle" />
                <RiesgosFrecuentes />
                <div className="method-note nota-separada"><i className="fas fa-database icono-azul" aria-hidden="true" /><E clave="riesgos.note" /></div>
              </div>
            </section>

            <section className="section section-sin-margen" id="datos-gestion" aria-labelledby="datos-titulo">
              <div className="card">
                <div className="section-header">
                  <div className="section-tag"><E clave="datos.tag" /></div>
                  <h2 className="section-title" id="datos-titulo"><E clave="datos.title" /></h2>
                  <SubtituloDatos />
                </div>
                <DatosGestion />
              </div>
            </section>

            <section className="section section-sin-margen" id="catalogo" aria-labelledby="catalogo-titulo">
              <div className="card">
                <Cabecera id="catalogo-titulo" seccion="catalogo" />
                <CatalogoRiesgo />
                <div className="table-note"><i className="fas fa-info-circle" aria-hidden="true" /> <E clave="catalogo.note" /></div>
              </div>
            </section>

            <section className="section section-sin-margen" id="cumplimiento" aria-labelledby="comparador-titulo">
              <div className="card">
                <Cabecera id="comparador-titulo" seccion="comparador" />
                <ComparadorRiesgo />
                <div className="table-note nota-grafica"><i className="fas fa-info-circle" aria-hidden="true" /> <E clave="comparador.note" /></div>
              </div>
            </section>

            <section className="section section-sin-margen" id="abordaje" aria-labelledby="abordaje-titulo">
              <div className="card">
                <Cabecera id="abordaje-titulo" seccion="abordaje" icono="fa-microscope" />
                <ul className="abordaje-grid">
                  {ABORDAJE.map((a) => (
                    <li key={a.n} className="abordaje-card">
                      <div className="abordaje-icon" aria-hidden="true"><i className={`fas ${a.icono}`} /></div>
                      <h3><E clave={`abordaje.card${a.n}_title`} /></h3>
                      <p><E clave={`abordaje.card${a.n}_desc`} /></p>
                    </li>
                  ))}
                </ul>
                <div className="abordaje-quote"><i className="fas fa-check-circle" aria-hidden="true" /><E clave="abordaje.quote" /></div>
              </div>
            </section>
          </div>
        </ProveedorRiesgo>
      </main>
    </PaginaControlada>
    </ProveedorTextos>
  );
}
