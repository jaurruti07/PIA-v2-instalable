'use client';
// Enlace «Saltar al contenido» (primer elemento enfocable de cada página). Es componente de cliente
// para que el texto salga del NextIntlClientProvider y refleje los textos editados desde el panel.
import { useTranslations } from 'next-intl';

export function SaltarContenido() {
  const t = useTranslations('comun.sitio');
  return <a className="saltar-contenido" href="#contenido">{t('saltarContenido')}</a>;
}
