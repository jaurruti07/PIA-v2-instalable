// Configuración de Next.js del sitio público.
//
// Exportación estática pura (`output: 'export'`): el servidor del PIA (apps/servidor) entrega los archivos.
// Por eso aquí NO puede haber middleware/proxy, rutas API, acciones de servidor,
// redirects/rewrites/headers de Next ni optimizador de imágenes: los encabezados de seguridad los pone
// ese servidor y la CSP por página la agrega scripts/postbuild.mjs.
import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

// Entorno elegido al compilar (scripts/compilar.mjs → scripts/entorno.mjs).
const entorno = {
  // Origen público del entorno: metadataBase de las URL absolutas de los metadatos.
  PIA_URL_PUBLICA: process.env.PIA_URL_PUBLICA ?? '',
  // ID de medición de Google Analytics 4 ('' = sin Google Analytics). docs/google-analytics.md
  PIA_GA_ID: process.env.PIA_GA_ID ?? ''
};

const nextConfig: NextConfig = {
  // Se incrustan en el JavaScript al compilar (valores públicos).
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

// `next dev` no exporta: pasa `/api/**` al servidor del PIA en esta máquina, para que la API siga siendo
// del mismo origen. skipTrailingSlashRedirect: las rutas de la API no llevan barra final.
const configuracion = (fase: string): NextConfig => withNextIntl(fase === PHASE_DEVELOPMENT_SERVER
  ? {
      ...nextConfig,
      skipTrailingSlashRedirect: true,
      rewrites: () => [{ source: '/api/:ruta*', destination: `http://127.0.0.1:${process.env.PIA_PUERTO_PUBLICO ?? '8080'}/api/:ruta*` }]
    }
  : { ...nextConfig, output: 'export' });

export default configuracion;
