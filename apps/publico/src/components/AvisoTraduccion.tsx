'use client';
// Aviso discreto en los idiomas con traducción automática sin revisar: una línea en el idioma de la
// página y otra en español (el texto en español es fijo: es la referencia para quien no lee el
// idioma). Se puede cerrar; la elección se recuerda por idioma en este navegador.
import { useLocale, useTranslations } from 'next-intl';
import { useInfoTraduccion } from '@/i18n/InfoTraduccion';
import { useAlmacenLocal } from '@/lib/useAlmacenLocal';

export const AVISO_ES = 'Traducción preliminar automática, pendiente de revisión por hablantes nativos.';

export function AvisoTraduccion() {
  const t = useTranslations('comun.avisoTraduccion');
  const idioma = useLocale();
  const { aviso } = useInfoTraduccion();
  const [cerrado, setCerrado] = useAlmacenLocal(`pia_aviso_traduccion_${idioma}`, '0');
  if (!aviso || cerrado === '1') return null;
  const propio = t('texto');
  const cerrar = t('cerrar');
  return (
    <aside className="aviso-traduccion" role="note" aria-label={t('region')} data-prueba="aviso-traduccion">
      <i className="fas fa-language" aria-hidden="true" />
      <p>
        {propio !== AVISO_ES ? <span>{propio}</span> : null}
        <span lang="es-GT">{AVISO_ES}</span>
      </p>
      <button type="button" onClick={() => setCerrado('1')} aria-label={cerrar === 'Cerrar aviso' ? cerrar : `${cerrar} / Cerrar aviso`}>
        <i className="fas fa-times" aria-hidden="true" />
      </button>
    </aside>
  );
}
