// Política de seguridad de contenido (CSP) de las páginas del panel. Más estricta que la del sitio
// público: sin WebAssembly, sin imágenes externas, sin workers, base-uri 'none' y conexiones solo al mismo
// origen (la API del panel).

/** @param {{ hashes: string[] }} opciones hashes SHA-256 (base64) de los scripts en línea de la página. */
export function politicaCsp({ hashes }) {
  return [
    "default-src 'self'",
    `script-src 'self' ${hashes.map((h) => `'sha256-${h}'`).join(' ')}`.trim(),
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'none'",
    "media-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-src 'none'",
    "manifest-src 'self'"
  ].join('; ');
}
