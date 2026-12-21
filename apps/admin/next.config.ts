// Configuración de Next.js del panel de administración.
//
// Exportación estática pura (`output: 'export'`), igual que el sitio público: sin middleware, rutas
// API, acciones de servidor ni optimizador de imágenes. Toda la autorización real está en
// firestore.rules; el panel solo es una interfaz. La CSP por página la agrega scripts/postbuild.mjs
// y los encabezados HTTP van en la configuración del hosting (docs/admin-next.md).
import type { NextConfig } from 'next';

// Entorno de Firebase elegido al compilar (scripts/compilar.mjs → scripts/entorno.mjs).
const entorno = {
  PIA_ENTORNO: process.env.PIA_ENTORNO ?? '',
  PIA_EMULADOR: process.env.PIA_EMULADOR === '1' ? '1' : '0',
  PIA_FIREBASE_CONFIG_JSON: process.env.PIA_FIREBASE_CONFIG_JSON ?? '',
  PIA_URL_PUBLICA: process.env.PIA_URL_PUBLICA ?? '',
  // Base de la auditoría de visitas (Realtime Database) y espacio de nombres del emulador.
  PIA_VISITAS_URL: process.env.PIA_VISITAS_URL ?? '',
  PIA_VISITAS_NS: process.env.PIA_VISITAS_NS ?? '',
  PIA_FUNCIONES_REGION: process.env.PIA_FUNCIONES_REGION ?? ''
};

const nextConfig: NextConfig = {
  output: 'export',
  env: entorno,
  trailingSlash: true,
  images: { unoptimized: true },
  transpilePackages: ['@pia/datos'],
  reactStrictMode: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false
};

export default nextConfig;
