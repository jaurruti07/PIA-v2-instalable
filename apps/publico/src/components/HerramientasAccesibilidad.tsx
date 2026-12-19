'use client';
// Botones de accesibilidad visual (alto contraste, A+, A-, tamaño normal). Las preferencias son del
// sitio entero (src/lib/preferenciasAccesibilidad.ts). `AplicarPreferenciasAccesibilidad` va en el
// diseño raíz para que una preferencia guardada se aplique en cualquier página.
import { useTranslations } from 'next-intl';
import {
  TAMANOS_TEXTO, alternarContraste, cambiarTamano, restablecerTamano, usePreferenciasAccesibilidad
} from '@/lib/preferenciasAccesibilidad';

export function AplicarPreferenciasAccesibilidad() {
  usePreferenciasAccesibilidad();
  return null;
}

export function HerramientasAccesibilidad({ className = '', claseBoton = 'a11y-btn-opt' }: { className?: string; claseBoton?: string }) {
  const t = useTranslations('comun.accesibilidad');
  const { altoContraste, tamano } = usePreferenciasAccesibilidad();
  const max = TAMANOS_TEXTO[TAMANOS_TEXTO.length - 1];
  const min = TAMANOS_TEXTO[0];

  return (
    <div className={`herramientas-accesibilidad ${className}`.trim()} role="group" aria-label={t('grupo')}>
      <span className="herramientas-accesibilidad-titulo">
        <i className="fas fa-sliders" aria-hidden="true" /> {t('titulo')}
      </span>
      <button type="button" className={`${claseBoton}${altoContraste ? ' active' : ''}`} aria-pressed={altoContraste} onClick={alternarContraste}>
        <i className="fas fa-circle-half-stroke" aria-hidden="true" /> {t('altoContraste')}
      </button>
      <button type="button" className={claseBoton} onClick={() => cambiarTamano(1)} disabled={tamano === max} aria-label={t('aumentar')} title={t('aumentar')}>
        <i className="fas fa-font" aria-hidden="true" /> A+
      </button>
      <button type="button" className={claseBoton} onClick={() => cambiarTamano(-1)} disabled={tamano === min} aria-label={t('disminuir')} title={t('disminuir')}>
        <i className="fas fa-font" aria-hidden="true" /> A-
      </button>
      <button type="button" className={claseBoton} onClick={restablecerTamano} disabled={tamano === 100} title={t('normalTitulo')}>
        {t('normal')}
      </button>
      <span className="sr-only" aria-live="polite">{t('tamanoActual', { porcentaje: tamano })}</span>
    </div>
  );
}
