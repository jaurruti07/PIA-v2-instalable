'use client';
// Parte global de la aplicación instalable: registra el service worker, escucha la instalación y la
// conexión, y muestra la guía de instalación por plataforma y el aviso «Sin conexión».
import { useEffect, useId, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { detectarPlataforma, type PlataformaInstalacion } from '@pia/datos';
import { Dialogo } from '@/components/Dialogo';
import { useAvisos } from '@/components/Avisos';
import { cerrarGuiaPwa, iniciarPwa, usePwa } from './estadoPwa';
import './pwa.css';

type Guia = 'instalada' | 'ios' | 'android' | 'edge' | 'general';

function guiaDe(plataforma: PlataformaInstalacion): Guia {
  switch (plataforma) {
    case 'ios': return 'ios';
    case 'android': return 'android';
    case 'windows-edge': return 'edge';
    case 'windows-chrome':
    case 'windows':
    case 'chrome':
    case 'edge':
    case 'otra':
      return 'general';
  }
}

const ICONOS: Record<PlataformaInstalacion | 'instalada', string> = {
  instalada: 'fas fa-check-circle',
  ios: 'fab fa-apple',
  android: 'fab fa-android',
  'windows-edge': 'fab fa-edge',
  'windows-chrome': 'fab fa-chrome',
  chrome: 'fab fa-chrome',
  windows: 'fas fa-desktop',
  edge: 'fab fa-edge',
  otra: 'fas fa-desktop'
};

const PASOS = ['1', '2', '3'] as const;

export function AplicacionPwa() {
  const t = useTranslations('comun.pwa');
  const avisar = useAvisos();
  const { guiaAbierta, instalada, enAplicacion, sinConexion } = usePwa();
  // Solo se calcula con la guía abierta (siempre en el navegador, nunca al prerenderizar).
  const plataforma: PlataformaInstalacion = guiaAbierta
    ? detectarPlataforma({ userAgent: navigator.userAgent, platform: navigator.platform, maxTouchPoints: navigator.maxTouchPoints })
    : 'otra';
  const tituloId = useId();

  useEffect(() => {
    return iniciarPwa({
      alInstalar: () => avisar(t('instaladaAviso')),
      registrarServiceWorker: process.env.NODE_ENV === 'production'
    });
  }, [avisar, t]);

  const guia: Guia = instalada && !enAplicacion ? 'instalada' : guiaDe(plataforma);
  const insignia = guia === 'general'
    ? plataforma === 'windows-chrome' ? t('guia.general.insigniaChromeWindows') : plataforma === 'windows' ? t('guia.general.insigniaWindows') : t('guia.general.insignia')
    : t(`guia.${guia}.insignia`);
  const etiquetas = {
    b: (partes: ReactNode) => <b>{partes}</b>,
    i: (partes: ReactNode) => <i>{partes}</i>
  };

  return (
    <>
      <Dialogo abierto={guiaAbierta} onCerrar={cerrarGuiaPwa} tituloId={tituloId} className="pwa-guia">
        <div className="pwa-guia-caja">
          <div className="pwa-guia-cabecera">
            <img src="/icons/pia-icon-192.png" alt={t('guia.logo')} className="pwa-guia-logo" width={52} height={52} />
            <div className="pwa-guia-cabecera-texto">
              <h2 id={tituloId} className="pwa-guia-titulo">{t(`guia.${guia}.titulo`)}</h2>
              <p className="pwa-guia-subtitulo">{t('guia.subtitulo')}</p>
            </div>
            <button type="button" className="pwa-guia-cerrar" aria-label={t('guia.cerrar')} onClick={cerrarGuiaPwa}>
              <i className="fas fa-times" aria-hidden="true" />
            </button>
          </div>
          <div className="pwa-guia-cuerpo">
            <p className="pwa-guia-plataforma">
              <i className={guia === 'instalada' ? ICONOS.instalada : ICONOS[plataforma]} aria-hidden="true" /> <span>{insignia}</span>
            </p>
            <ol className="pwa-guia-pasos">
              {PASOS.map((n) => (
                <li key={n} className="pwa-guia-paso">
                  <span className="pwa-guia-paso-num" aria-hidden="true">{n}</span>
                  <span>{t.rich(`guia.${guia}.pasos.${n}`, etiquetas)}</span>
                </li>
              ))}
            </ol>
            <p className="pwa-guia-nota">
              <i className="fas fa-shield-halved" aria-hidden="true" /> <span>{t('guia.nota')}</span>
            </p>
          </div>
          <div className="pwa-guia-pie">
            <button type="button" className="pwa-guia-entendido" onClick={cerrarGuiaPwa}>{t('guia.entendido')}</button>
          </div>
        </div>
      </Dialogo>
      <div className={`pwa-sin-conexion${sinConexion ? ' visible' : ''}`} role="status" aria-live="polite">
        {sinConexion ? (
          <>
            <i className="fas fa-wifi" aria-hidden="true" /> <span>{t('sinConexionAviso')}</span>
          </>
        ) : null}
      </div>
    </>
  );
}
