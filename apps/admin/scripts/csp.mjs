// Política de seguridad de contenido (CSP) de las páginas del panel. Más estricta que la del sitio
// público: sin WebAssembly, sin imágenes externas, sin workers, base-uri 'none'.
import { origenesConexion } from './entorno.mjs';

/**
 * @param {{ hashes: string[], emulador: boolean, baseVisitas?: string, origenFunciones?: string }} opciones
 *   baseVisitas: URL de la base de visitas (Realtime Database) del entorno; solo su origen entra en connect-src.
 *   origenFunciones: origen de la función `crearUsuario` (https://<región>-<proyecto>.cloudfunctions.net); '' = sin función.
 */
export function politicaCsp({ hashes, emulador, baseVisitas = '', origenFunciones = '' }) {
  return [
    "default-src 'self'",
    `script-src 'self' ${hashes.map((h) => `'sha256-${h}'`).join(' ')}`.trim(),
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src ${[...origenesConexion(emulador), ...(baseVisitas ? [new URL(baseVisitas).origin] : []), ...(origenFunciones ? [new URL(origenFunciones).origin] : [])].join(' ')}`,
    "worker-src 'none'",
    "media-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-src 'none'",
    "manifest-src 'self'"
  ].join('; ');
}
