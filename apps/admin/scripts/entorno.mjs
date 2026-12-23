// Entorno del panel, elegido al compilar (no hay archivos .env). Mismo criterio que el sitio público
// (apps/publico/scripts/entorno.mjs); se duplica a propósito para que las dos aplicaciones no se importen
// entre sí.
//
//   node scripts/compilar.mjs                   → instalación real: lee las variables de proceso
//       PIA_ENTORNO      nombre del entorno; si no empieza por «prod», el panel lo muestra en una pastilla
//       PIA_URL_PUBLICA  origen del sitio público (enlaces «Ver en el sitio público»)
//   node scripts/compilar.mjs --entorno local   → pruebas en esta máquina (sitio público en 127.0.0.1:8080)

/** Entorno de las pruebas en esta máquina. */
export const ENTORNO_LOCAL = 'local';

/** Sitio público del servidor en esta máquina (PIA_PUERTO_PUBLICO por omisión). */
const URL_PUBLICA_LOCAL = 'http://127.0.0.1:8080';

/** Origen del sitio público. Solo el origen (sin ruta): https, o http únicamente en la máquina local. */
export function validarUrlPublica(v) {
  if (v === undefined || v === '') return '';
  let u;
  try { u = new URL(String(v)); } catch { throw new Error('PIA_URL_PUBLICA no es una URL válida.'); }
  const local = u.hostname === '127.0.0.1' || u.hostname === 'localhost';
  if (!(u.protocol === 'https:' || (u.protocol === 'http:' && local)) || u.username || u.password || u.pathname !== '/' || u.search || u.hash) {
    throw new Error('PIA_URL_PUBLICA debe ser solo un origen https (p. ej. https://pia.ejemplo.gob.gt).');
  }
  return u.origin;
}

/** Nombre del entorno: letras minúsculas, números y guiones. */
export function validarNombre(v) {
  if (v === undefined || v === '') return '';
  if (!/^[a-z0-9-]{1,30}$/.test(v)) throw new Error('PIA_ENTORNO solo admite letras minúsculas, números y guiones (p. ej. produccion).');
  if (v === ENTORNO_LOCAL) throw new Error('El entorno local se compila con --entorno local, no con PIA_ENTORNO.');
  return v;
}

/**
 * Resuelve el entorno de la compilación.
 * @param {string} pedido valor de `--entorno` ('' = instalación real, por variables; 'local' = pruebas)
 * @param {Record<string, string | undefined>} variables variables de proceso
 * @returns {{ nombre: string, urlSitioPublico: string }}
 */
export function resolverEntorno(pedido, variables = process.env) {
  if (pedido === ENTORNO_LOCAL) return { nombre: ENTORNO_LOCAL, urlSitioPublico: validarUrlPublica(variables.PIA_URL_PUBLICA || URL_PUBLICA_LOCAL) };
  if (pedido) throw new Error(`--entorno solo admite "${ENTORNO_LOCAL}"; una instalación real se compila sin --entorno, con las variables PIA_ENTORNO y PIA_URL_PUBLICA.`);
  return { nombre: validarNombre(variables.PIA_ENTORNO), urlSitioPublico: validarUrlPublica(variables.PIA_URL_PUBLICA) };
}
