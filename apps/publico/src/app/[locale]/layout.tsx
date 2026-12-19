// Diseño raíz por idioma: <html lang>, fuentes e íconos empaquetados (sin CDN), estilos base,
// encabezado, pie y avisos. Cada idioma se exporta como carpeta estática (/es/, /en/, …).
import type { ReactNode } from 'react';
import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import '@fontsource/sora/400.css';
import '@fontsource/sora/600.css';
import '@fontsource/sora/700.css';
import '@fontsource/sora/800.css';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import '@fortawesome/fontawesome-free/css/all.min.css';
import '@/styles/base.css';
import { ProveedorAvisos } from '@/components/Avisos';
import { EncabezadoSitio } from '@/components/EncabezadoSitio';
import { PieSitio } from '@/components/PieSitio';
import { SaltarContenido } from '@/components/SaltarContenido';
import { AplicarPreferenciasAccesibilidad } from '@/components/HerramientasAccesibilidad';
import { IDIOMAS, INFO_IDIOMAS, esIdioma, idiomaDe } from '@/i18n/idiomas';
import { ProveedorTextos } from '@/i18n/ProveedorTextos';
import { ProveedorInfoTraduccion } from '@/i18n/InfoTraduccion';
import { coberturaIdiomas } from '@/i18n/cobertura';
import { URL_SITIO_PUBLICO } from '@/config/firebase';
import { AvisoTraduccion } from '@/components/AvisoTraduccion';

export const dynamicParams = false;

export function generateStaticParams() {
  return IDIOMAS.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: idiomaDe(locale), namespace: 'comun.sitio' });
  return {
    // URL absolutas de canonical y hreflang con el origen del entorno de la compilación.
    ...(URL_SITIO_PUBLICO ? { metadataBase: new URL(URL_SITIO_PUBLICO) } : {}),
    title: t('nombre'),
    icons: { icon: '/favicon.ico' },
    referrer: 'strict-origin-when-cross-origin',
    // Las versiones en otros idiomas de cada página (hreflang) las declara cada página.
    robots: { index: true, follow: true }
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#05111F'
};

export default async function DisenoIdioma({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!esIdioma(locale)) notFound();
  setRequestLocale(locale);
  // Solo la cobertura del idioma de la página (para el aviso y el selector): unos pocos bytes.
  const cobertura = { [locale]: (await coberturaIdiomas())[locale] };

  return (
    <html lang={INFO_IDIOMAS[locale].lang}>
      <body>
        <ProveedorTextos>
          {/* Dentro del proveedor de cliente: su texto refleja los textos editados desde el panel. */}
          <SaltarContenido />
          <ProveedorInfoTraduccion cobertura={cobertura}>
            <ProveedorAvisos>
              <AplicarPreferenciasAccesibilidad />
              <EncabezadoSitio />
              <AvisoTraduccion />
              {children}
              <PieSitio />
            </ProveedorAvisos>
          </ProveedorInfoTraduccion>
        </ProveedorTextos>
      </body>
    </html>
  );
}
