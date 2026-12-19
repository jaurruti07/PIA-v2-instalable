'use client';
// Tarjetas de riesgos de corrupción frecuentes; "Ver más" abre el detalle en un diálogo.
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { sanitizeIconClass, type RiesgoFrecuente } from '@pia/datos';
import { Dialogo } from '@/components/Dialogo';
import { useRiesgo } from './ContextoRiesgo';

const icono = (nombre: string) => sanitizeIconClass(`fas fa-${nombre}`);

export function RiesgosFrecuentes() {
  const t = useTranslations('riesgo.riesgosFrecuentes');
  const { estado, datos } = useRiesgo();
  const [abierto, setAbierto] = useState<RiesgoFrecuente | null>(null);

  if (estado !== 'listo') return <div className="risks-grid" aria-busy="true" />;
  if (datos.riesgosFrecuentes.length === 0) return <div className="method-note">{t('ninguno')}</div>;

  return (
    <>
      <ul className="risks-grid">
        {datos.riesgosFrecuentes.map((r, i) => (
          <li key={`${r.texto}-${i}`} className="risk-card-item">
            <button type="button" className="risk-card" aria-label={t('verMasDe', { riesgo: r.texto })} onClick={() => setAbierto(r)}>
              <span className="risk-header">
                <span className="risk-icon" aria-hidden="true"><i className={icono(r.icono)} /></span>
                <span className="risk-title">{r.texto}</span>
              </span>
              <span className="risk-description">{r.descripcionBreve}</span>
              <span className="risk-view-more" aria-hidden="true">{t('verMas')} <i className="fas fa-arrow-right" /></span>
            </button>
          </li>
        ))}
      </ul>
      <Dialogo abierto={abierto !== null} onCerrar={() => setAbierto(null)} tituloId="riesgo-frecuente-titulo" className="modal-riesgo-content">
        {abierto ? (
          <>
            <button type="button" className="modal-riesgo-close" aria-label={t('cerrar')} onClick={() => setAbierto(null)}>&times;</button>
            <div className="modal-riesgo-icon" aria-hidden="true"><i className={icono(abierto.icono)} /></div>
            <h3 className="modal-riesgo-title" id="riesgo-frecuente-titulo">{abierto.texto}</h3>
            <p className="modal-riesgo-brief">{abierto.descripcionBreve}</p>
            <p className="modal-riesgo-detail">{abierto.detalleCompleto}</p>
            <div className="modal-riesgo-meta">
              <span><i className="fas fa-tag" aria-hidden="true" /> {t('categoria', { valor: abierto.categoria || t('sinCategoria') })}</span>
              <span><i className="fas fa-database" aria-hidden="true" /> {t('fuente', { valor: abierto.fuente || t('sinFuente') })}</span>
            </div>
          </>
        ) : null}
      </Dialogo>
    </>
  );
}
