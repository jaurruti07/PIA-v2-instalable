// Política de seguridad de contenido (CSP) de las páginas exportadas. Módulo aparte de postbuild.mjs
// para poder probarlo (tests/unit/csp-publico.test.mjs).
import { origenesConexion } from './entorno.mjs';

/**
 * @param {{ hashes: string[], emulador: boolean }} opciones hashes SHA-256 (base64) de los scripts
 *   en línea de la página; `emulador` agrega el emulador local de Firestore a connect-src (solo en
 *   compilaciones con `--entorno emulador`).
 */
export function politicaCsp({ hashes, emulador }) {
  return [
    "default-src 'self'",
    // 'wasm-unsafe-eval': solo permite compilar WebAssembly (OCR del escáner), no eval() de JS.
    `script-src 'self' 'wasm-unsafe-eval' ${hashes.map((h) => `'sha256-${h}'`).join(' ')}`.trim(),
    "style-src 'self'",
    "img-src 'self' blob: data: https:",
    "font-src 'self'",
    `connect-src ${origenesConexion(emulador).join(' ')}`,
    "worker-src 'self'",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-src 'none'",
    "manifest-src 'self'"
  ].join('; ');
}
