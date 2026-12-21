// Configuración de Next.js del sitio público.
//
// Exportación estática pura (`output: 'export'`): Firebase Hosting en plan gratuito solo sirve
// archivos. Por eso aquí NO puede haber middleware/proxy, rutas API, acciones de servidor,
// redirects/rewrites/headers de Next ni optimizador de imágenes: los encabezados de seguridad van
// en firebase.json y la CSP por página la agrega scripts/postbuild.mjs.
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

// Entorno de Firebase elegido al compilar (scripts/compilar.mjs → scripts/entorno.mjs). Sin esas
// variables (p. ej. `next build` a mano) queda la compilación segura: demo-pia sin emuladores.
const entorno = {
  PIA_ENTORNO: process.env.PIA_ENTORNO ?? '',
  PIA_EMULADOR: process.env.PIA_EMULADOR === '1' ? '1' : '0',
  PIA_FIREBASE_CONFIG_JSON: process.env.PIA_FIREBASE_CONFIG_JSON ?? '',
  // Origen público del entorno (urlSitioPublico): metadataBase de las URL absolutas de los metadatos.
  PIA_URL_PUBLICA: process.env.PIA_URL_PUBLICA ?? '',
  // Base de la auditoría de visitas (Realtime Database) y espacio de nombres del emulador.
  PIA_VISITAS_URL: process.env.PIA_VISITAS_URL ?? '',
  PIA_VISITAS_NS: process.env.PIA_VISITAS_NS ?? '',
  // ID de medición de Google Analytics 4 ('' = sin Google Analytics). docs/google-analytics.md
  PIA_GA_ID: process.env.PIA_GA_ID ?? ''
};

const nextConfig: NextConfig = {
  output: 'export',
  // Se incrustan en el JavaScript al compilar (valores públicos: configuración web de Firebase).
  env: entorno,
  trailingSlash: true,
  // El servidor de exportación no optimiza imágenes: se sirven tal cual desde /img.
  images: { unoptimized: true },
  // @pia/datos se publica como TypeScript fuente dentro del monorepo.
  transpilePackages: ['@pia/datos'],
  reactStrictMode: true,
  poweredByHeader: false,
  // Sin mapas de fuente en producción: no se publica el código fuente.
  productionBrowserSourceMaps: false,
  // 404 propio para rutas sin idioma (el de Next trae estilos en línea que la CSP bloquearía).
  experimental: { globalNotFound: true }
};

export default withNextIntl(nextConfig);
