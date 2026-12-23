// Configuración de Next.js del panel de administración.
//
// Exportación estática pura (`output: 'export'`), igual que el sitio público: sin middleware, rutas
// API, acciones de servidor ni optimizador de imágenes. Toda la autorización real está en el servidor
// (apps/servidor); el panel solo es una interfaz. La CSP por página la agrega scripts/postbuild.mjs y los
// encabezados HTTP los pone ese servidor.
import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

// Entorno elegido al compilar (scripts/compilar.mjs → scripts/entorno.mjs).
const entorno = {
  PIA_ENTORNO: process.env.PIA_ENTORNO ?? '',
  PIA_URL_PUBLICA: process.env.PIA_URL_PUBLICA ?? ''
};

const nextConfig: NextConfig = {
  env: entorno,
  trailingSlash: true,
  images: { unoptimized: true },
  transpilePackages: ['@pia/datos'],
  reactStrictMode: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false
};

// `next dev` no exporta: pasa `/api/**` al servidor del PIA en esta máquina, para que la API siga siendo
// del mismo origen. skipTrailingSlashRedirect: las rutas de la API no llevan barra final.
const configuracion = (fase: string): NextConfig => (fase === PHASE_DEVELOPMENT_SERVER
  ? {
      ...nextConfig,
      skipTrailingSlashRedirect: true,
      rewrites: () => [{ source: '/api/:ruta*', destination: `http://127.0.0.1:${process.env.PIA_PUERTO_PANEL ?? '8081'}/api/:ruta*` }]
    }
  : { ...nextConfig, output: 'export' });

export default configuracion;
