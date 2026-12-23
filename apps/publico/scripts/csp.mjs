// Política de seguridad de contenido (CSP) de las páginas exportadas. Módulo aparte de postbuild.mjs
// para poder probarlo (tests/unit/csp-publico.test.mjs).

/**
 * Orígenes de Google Analytics 4 (gtag.js) sin funciones publicitarias, tal como los publica Google:
 * https://developers.google.com/tag-platform/security/guides/csp («Google Analytics (without any Ads
 * features)»). img-src no se toca: ya admite `https:`. Solo entran si la compilación tiene ID de
 * medición (docs/google-analytics.md); el panel nunca los lleva.
 */
export const ORIGENES_ANALITICA = Object.freeze({
  script: ['https://www.googletagmanager.com'],
  connect: ['https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.google.com']
});

/**
 * La API es del mismo origen: connect-src queda en 'self', salvo Google Analytics.
 * @param {{ hashes: string[], analitica?: boolean }} opciones hashes SHA-256 (base64) de los scripts en
 *   línea de la página; `analitica`, la compilación tiene ID de medición: agrega ORIGENES_ANALITICA.
 */
export function politicaCsp({ hashes, analitica = false }) {
  const ga = analitica ? ORIGENES_ANALITICA : { script: [], connect: [] };
  return [
    "default-src 'self'",
    // 'wasm-unsafe-eval': solo permite compilar WebAssembly (OCR del escáner), no eval() de JS.
    ["script-src 'self' 'wasm-unsafe-eval'", ...ga.script, ...hashes.map((h) => `'sha256-${h}'`)].join(' '),
    "style-src 'self'",
    "img-src 'self' blob: data: https:",
    "font-src 'self'",
    ["connect-src 'self'", ...ga.connect].join(' '),
    "worker-src 'self'",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-src 'none'",
    "manifest-src 'self'"
  ].join('; ');
}
