'use client';
// Secciones informativas de la página (contenido fijo, se generan en el HTML estático):
// marco legal, auditoría social en cuatro pasos, plataforma de denuncias y preguntas frecuentes.
// Componente de cliente: los textos salen del NextIntlClientProvider para que reflejen los textos
// editados desde el panel (si se leyeran en el servidor quedarían fijos en el HTML compilado).
import { useLocale, useTranslations } from 'next-intl';
import { ENLACES_EXTERNOS, hrefPagina } from '@/lib/rutas';

export function SeccionesInformativas() {
  const idioma = useLocale();
  const t = useTranslations('vehiculos');
  const tm = useTranslations('comun.menu');
  const nuevaVentana = <span className="sr-only"> {tm('abreNuevaVentana')}</span>;
  const canales = hrefPagina('canales', idioma);

  const legal = [
    ['uso', 'fa-gavel'], ['identificacion', 'fa-id-card'], ['bitacora', 'fa-clipboard-list'], ['cgc', 'fa-check-double']
  ] as const;
  const pasos = ['p1', 'p2', 'p3', 'p4'] as const;
  const denuncia = [
    ['disponible', 'fa-clock'], ['proteccion', 'fa-user-secret'], ['seguimiento', 'fa-chart-line'], ['gestion', 'fa-building']
  ] as const;
  const faq = ['q1', 'q2', 'q3', 'q4'] as const;

  return (
    <>
      <section className="legal-section" aria-labelledby="legal-titulo">
        <div className="container">
          <div className="section-header">
            <div className="tag tag-cian"><span /> {t('legal.etiqueta')}</div>
            <h2 id="legal-titulo">{t('legal.titulo')}</h2>
            <p>{t('legal.descripcion')}</p>
          </div>
          <div className="legal-grid">
            {legal.map(([k, icono]) => (
              <div key={k} className="legal-card">
                <div className="icon"><i className={`fas ${icono}`} aria-hidden="true" /></div>
                <h3>{t(`legal.tarjetas.${k}.titulo`)}</h3>
                <p>{t(`legal.tarjetas.${k}.texto`)}</p>
              </div>
            ))}
          </div>
          <div className="legal-cta">
            <a href={ENLACES_EXTERNOS.vigilando} target="_blank" rel="noopener noreferrer" className="btn-legal">
              <i className="fas fa-pen-to-square" aria-hidden="true" /> {t('legal.presentarDenuncia')}{nuevaVentana}
            </a>
          </div>
        </div>
      </section>

      <section className="audit-section" aria-labelledby="auditoria-titulo">
        <div className="container">
          <div className="section-header">
            <div className="tag"><span /> {t('auditoria.etiqueta')}</div>
            <h2 id="auditoria-titulo">{t('auditoria.tituloInicio')} <em>{t('auditoria.tituloEnfasis')}</em></h2>
            <p>{t('auditoria.descripcion')}</p>
          </div>
          <ol className="audit-grid">
            {pasos.map((p, i) => (
              <li key={p} className="audit-step">
                <div className="step-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</div>
                <h3>{t(`auditoria.pasos.${p}.titulo`)}</h3>
                <p>{t(`auditoria.pasos.${p}.texto`)}</p>
              </li>
            ))}
          </ol>
          <div className="audit-cta">
            <a href={`${canales}#directorio`} className="btn-legal"><i className="fas fa-shield" aria-hidden="true" /> {t('auditoria.irCanales')}</a>
          </div>
        </div>
      </section>

      <section className="denuncia-section" aria-labelledby="denuncia-titulo">
        <div className="container denuncia-inner">
          <div className="denuncia-header">
            <div className="tag"><span /> {t('denuncia.etiqueta')}</div>
            <h2 id="denuncia-titulo">{t('denuncia.tituloInicio')} <br /><em>{t('denuncia.tituloEnfasis')}</em></h2>
            <p>{t.rich('denuncia.descripcion', { b: (c) => <strong>{c}</strong> })}</p>
          </div>
          <div className="denuncia-grid">
            {denuncia.map(([k, icono]) => (
              <div key={k} className="denuncia-card">
                <div className="icon"><i className={`fas ${icono}`} aria-hidden="true" /></div>
                <h3>{t(`denuncia.tarjetas.${k}.titulo`)}</h3>
                <p>{t(`denuncia.tarjetas.${k}.texto`)}</p>
              </div>
            ))}
          </div>
          <div className="denuncia-actions">
            <a href={canales} className="btn-denuncia primary"><i className="fas fa-flag" aria-hidden="true" /> {t('denuncia.irDenunciar')}</a>
            <a href={ENLACES_EXTERNOS.vigilando} target="_blank" rel="noopener noreferrer" className="btn-denuncia secondary">
              <i className="fas fa-info-circle" aria-hidden="true" /> {t('denuncia.conoceMas')}{nuevaVentana}
            </a>
          </div>
        </div>
      </section>

      <section className="faq-section" aria-labelledby="faq-titulo">
        <div className="container">
          <div className="faq-header">
            <div className="tag"><span /> {t('faq.etiqueta')}</div>
            <h2 id="faq-titulo"><em>{t('faq.tituloEnfasis')}</em> {t('faq.tituloFin')}</h2>
            <p>{t('faq.descripcion')}</p>
          </div>
          <div className="faq-wrap">
            {faq.map((q) => (
              // <details> nativo: abre/cierra con teclado y lector de pantalla sin JavaScript.
              <details key={q} className="faq-item">
                <summary className="faq-q">
                  <span>{t(`faq.preguntas.${q}.pregunta`)}</span>
                  <i className="fas fa-chevron-down" aria-hidden="true" />
                </summary>
                <div className="faq-a">{t(`faq.preguntas.${q}.respuesta`)}</div>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
