// Política de seguridad de contenido (CSP) de las páginas del panel. Más estricta que la del sitio
// público: sin WebAssembly, sin imágenes externas, sin workers, base-uri 'none'.
import { origenesConexion } from './entorno.mjs';

/** @param {{ hashes: string[], emulador: boolean }} opciones */
export function politicaCsp({ hashes, emulador }) {
  return [
    "default-src 'self'",
    `script-src 'self' ${hashes.map((h) => `'sha256-${h}'`).join(' ')}`.trim(),
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src ${origenesConexion(emulador).join(' ')}`,
    "worker-src 'none'",
    "media-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-src 'none'",
    "manifest-src 'self'"
  ].join('; ');
}
