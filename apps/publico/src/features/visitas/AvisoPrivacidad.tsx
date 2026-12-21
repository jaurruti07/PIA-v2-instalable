'use client';
// Aviso de privacidad del registro de visitas, desde el pie: qué se guarda, qué no y quién lo ve. Debe
// decir la verdad sobre lo que hace RegistroVisitas (ver docs/auditoria-de-visitas.md) y, si la
// compilación tiene Google Analytics, sobre lo que recibe Google y cómo cambiar la decisión
// (docs/google-analytics.md). El aviso de consentimiento lo abre con EVENTO_ABRIR_PRIVACIDAD.
import { useEffect, useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Dialogo } from '@/components/Dialogo';
import { EVENTO_ABRIR_PRIVACIDAD, aceptarAnalitica, rechazarAnalitica } from '@/features/analitica/analitica';
import { useEstadoAnalitica } from '@/features/analitica/AvisoAnalitica';
import './visitas.css';

const QUE = ['que1', 'que2', 'que3', 'que4', 'que5'] as const;

export function AvisoPrivacidad() {
  const t = useTranslations('comun.privacidad');
  const [abierto, setAbierto] = useState(false);
  const tituloId = useId();
  const analitica = useEstadoAnalitica();

  useEffect(() => {
    const abrir = () => setAbierto(true);
    window.addEventListener(EVENTO_ABRIR_PRIVACIDAD, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR_PRIVACIDAD, abrir);
  }, []);

  return (
    <>
      <button type="button" className="enlace-privacidad" onClick={() => setAbierto(true)}>
        <i className="fas fa-user-shield" aria-hidden="true" /> {t('enlace')}
      </button>
      <Dialogo abierto={abierto} onCerrar={() => setAbierto(false)} tituloId={tituloId} className="dialogo-privacidad">
        <div className="privacidad-caja">
          <div className="privacidad-cabecera">
            <h2 id={tituloId}>{t('titulo')}</h2>
            <button type="button" className="privacidad-cerrar" aria-label={t('cerrar')} onClick={() => setAbierto(false)}>
              <i className="fas fa-times" aria-hidden="true" />
            </button>
          </div>
          <div className="privacidad-cuerpo">
            <p>{t('intro')}</p>
            <h3>{t('queTitulo')}</h3>
            <ul>{QUE.map((k) => <li key={k}>{t(k)}</li>)}</ul>
            <h3>{t('noTitulo')}</h3>
            <p>{t('no')}</p>
            <h3>{t('quienTitulo')}</h3>
            <p>{t('quien')}</p>
            {analitica !== 'sin-configurar' && (
              <>
                <h3>{t('gaTitulo')}</h3>
                <p>{t('gaQue')}</p>
                <p>{t('gaNo')}</p>
                <p>{t('gaComo')}</p>
                <p className="privacidad-ga-estado" aria-live="polite">
                  {analitica === 'aceptado' ? t('gaEstadoAceptado') : analitica === 'rechazado' ? t('gaEstadoRechazado') : t('gaEstadoPendiente')}
                </p>
                <div className="privacidad-ga-acciones">
                  <button type="button" className="privacidad-ga-boton" aria-pressed={analitica === 'aceptado'} onClick={aceptarAnalitica}>{t('gaPermitir')}</button>
                  <button type="button" className="privacidad-ga-boton" aria-pressed={analitica === 'rechazado'} onClick={rechazarAnalitica}>{t('gaNoPermitir')}</button>
                </div>
              </>
            )}
          </div>
          <div className="privacidad-pie">
            <button type="button" className="privacidad-entendido" onClick={() => setAbierto(false)}>{t('cerrar')}</button>
          </div>
        </div>
      </Dialogo>
    </>
  );
}
