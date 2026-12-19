'use client';
// Secciones de contenido fijo de la portada (textos del catálogo con las ediciones de «Textos e idiomas»):
// "Todo comienza aquí", "¿Qué obtienes?", "Así funciona PIA" y "Principios y metodología".
import { useTextosFijosInicio, useTextosInicio } from './useTextosInicio';
import { Aparecer } from './Aparecer';

const TARJETAS_COMIENZA = [
  { n: 1, icono: 'fa-folder-open' }, { n: 2, icono: 'fa-chart-line' }, { n: 3, icono: 'fa-graduation-cap' }, { n: 4, icono: 'fa-bullhorn' }
] as const;

const DESTACADOS = [
  { n: 1, icono: 'fa-layer-group' }, { n: 2, icono: 'fa-clock' }, { n: 3, icono: 'fa-check-circle' }, { n: 4, icono: 'fa-shield-alt' }
] as const;

const PASOS = [
  { n: 1, nodo: 'fa-lightbulb', etiqueta: 'fa-circle-play', lado: 'left' },
  { n: 2, nodo: 'fa-th-large', etiqueta: 'fa-layer-group', lado: 'right' },
  { n: 3, nodo: 'fa-hand-pointer', etiqueta: 'fa-mouse-pointer', lado: 'left' },
  { n: 4, nodo: 'fa-file-circle-check', etiqueta: 'fa-database', lado: 'right' },
  { n: 5, nodo: 'fa-users', etiqueta: 'fa-user-check', lado: 'left' },
  { n: 6, nodo: 'fa-shield-heart', etiqueta: 'fa-star', lado: 'right' }
] as const;

const GARANTIAS = [
  { n: 1, icono: 'fa-sync-alt' }, { n: 2, icono: 'fa-clock' }, { n: 3, icono: 'fa-chart-pie' }, { n: 4, icono: 'fa-gavel' }
] as const;

const PRINCIPIOS = [
  { n: 1, icono: 'fa-hand-holding-heart' }, { n: 2, icono: 'fa-handshake' }, { n: 3, icono: 'fa-globe-americas' }
] as const;

export function SeccionComienza() {
  const te = useTextosInicio();
  const tf = useTextosFijosInicio();
  return (
    <section className="section" aria-labelledby="comienza-titulo">
      <Aparecer className="cta-light">
        <div className="section-header center">
          <p className="section-tag centrado">{te('comienza.tag')}</p>
          <h2 className="section-title" id="comienza-titulo">{te('comienza.title')}</h2>
          <p className="section-sub sub-angosto">
            {te('comienza.subtitle_prefix')}{' '}
            <strong className="texto-cian">{tf('comienza.verbo1')}</strong>,{' '}
            <strong className="texto-cian">{tf('comienza.verbo2')}</strong>,{' '}
            <strong className="texto-cian">{tf('comienza.verbo3')}</strong> {tf('porque.y')}{' '}
            <strong className="texto-cian">{tf('comienza.verbo4')}</strong>,{' '}
            {te('comienza.subtitle_suffix')}
          </p>
        </div>
        <ul className="cta-actions">
          {TARJETAS_COMIENZA.map(({ n, icono }) => (
            <li key={n} className="cta-item">
              <i className={`fas ${icono}`} aria-hidden="true" />
              <h3>{te(`comienza.card${n}_title`)}</h3>
              <p>{te(`comienza.card${n}_desc`)}</p>
            </li>
          ))}
        </ul>
      </Aparecer>
    </section>
  );
}

export function SeccionObtienes() {
  const te = useTextosInicio();
  return (
    <section className="seccion-obtienes" aria-labelledby="obtienes-titulo">
      <p className="section-tag centrado texto-cian">{te('obtienes.tag')}</p>
      <h2 className="section-title titulo-centrado" id="obtienes-titulo">{te('obtienes.title')}</h2>
      <Aparecer as="ul" className="metrics-strip">
        {DESTACADOS.map(({ n, icono }) => (
          <li key={n} className="metric-card">
            <div className="metric-icon"><i className={`fas ${icono}`} aria-hidden="true" /></div>
            <p className="metric-num">{te(`obtienes.highlight${n}_num`)}</p>
            <p className="metric-lbl">{te(`obtienes.highlight${n}_lbl`)}</p>
            <p className="metric-sub">{te(`obtienes.highlight${n}_sub`)}</p>
          </li>
        ))}
      </Aparecer>
      <Aparecer className="info-cards">
        <div className="info-card">
          <div className="info-card-icon"><i className="fas fa-chart-line" aria-hidden="true" /></div>
          <h3>{te('obtienes.info1_title')}</h3>
          <ul>
            {([1, 2, 3, 4] as const).map((i) => (
              <li key={i}><i className="fas fa-circle" aria-hidden="true" /> {te(`obtienes.info1_item${i}`)}</li>
            ))}
          </ul>
        </div>
        <div className="info-card">
          <div className="info-card-icon"><i className="fas fa-users" aria-hidden="true" /></div>
          <h3>{te('obtienes.info2_title')}</h3>
          <ul>
            {([1, 2, 3, 4, 5] as const).map((i) => (
              <li key={i}><i className="fas fa-circle" aria-hidden="true" /> {te(`obtienes.info2_item${i}`)}</li>
            ))}
          </ul>
        </div>
        <div className="info-card">
          <div className="info-card-icon"><i className="fas fa-gavel" aria-hidden="true" /></div>
          <h3>{te('obtienes.info3_title')}</h3>
          <p>{te('obtienes.info3_desc')}</p>
        </div>
      </Aparecer>
    </section>
  );
}

export function SeccionFunciona() {
  const te = useTextosInicio();
  const tf = useTextosFijosInicio();
  return (
    <section className="section" aria-labelledby="funciona-titulo">
      <Aparecer className="flow-infographic-container">
        <div className="flow-header">
          <p className="flow-badge"><i className="fas fa-diagram-project" aria-hidden="true" /> {te('funciona.badge')}</p>
          <h2 className="section-title on-dark" id="funciona-titulo">{te('funciona.title')}</h2>
          <p className="section-sub flow-sub">{te('funciona.subtitle')}</p>
        </div>
        <ol className="pia-timeline">
          {PASOS.map(({ n, nodo, etiqueta, lado }) => (
            <li key={n} className={`timeline-item ${lado}${n === 6 ? ' final-step' : ''}`}>
              <div className="timeline-node" aria-hidden="true">
                <i className={`fas ${nodo}`} />
                <span className="node-number-badge">{String(n).padStart(2, '0')}</span>
              </div>
              <div className="timeline-card">
                <div className="timeline-card-header">
                  <span className="timeline-step-tag">{te(`funciona.step${n}_tag`)}</span>
                  <span className={`timeline-etiqueta${n === 1 || n === 6 ? ' destacada' : ''}`}>
                    <i className={`fas ${etiqueta}`} aria-hidden="true" /> {tf(`funciona.paso${n}`)}
                  </span>
                </div>
                <h3>{te(`funciona.step${n}_title`)}</h3>
                <p>{te(`funciona.step${n}_desc`)}</p>
              </div>
            </li>
          ))}
        </ol>
        <ul className="flow-features-strip">
          {GARANTIAS.map(({ n, icono }) => (
            <li key={n} className="flow-feature-box">
              <i className={`fas ${icono}`} aria-hidden="true" />
              <div className="flow-feature-text">
                <h3>{te(`funciona.feat${n}_title`)}</h3>
                <p>{te(`funciona.feat${n}_desc`)}</p>
              </div>
            </li>
          ))}
        </ul>
      </Aparecer>
    </section>
  );
}

export function SeccionPrincipios() {
  const te = useTextosInicio();
  return (
    <section className="section seccion-principios" aria-labelledby="principios-titulo">
      <Aparecer className="principles-band">
        <div className="section-header center sin-margen">
          <p className="section-tag centrado">{te('principios.tag')}</p>
          <h2 className="section-title" id="principios-titulo">{te('principios.title')}</h2>
          <p className="section-sub sub-angosto">{te('principios.subtitle')}</p>
        </div>
        <ul className="principles-grid">
          {PRINCIPIOS.map(({ n, icono }) => (
            <li key={n} className="principle-card">
              <div className="principle-icon"><i className={`fas ${icono}`} aria-hidden="true" /></div>
              <h3>{te(`principios.card${n}_title`)}</h3>
              <p>{te(`principios.card${n}_desc`)}</p>
            </li>
          ))}
        </ul>
      </Aparecer>
    </section>
  );
}
