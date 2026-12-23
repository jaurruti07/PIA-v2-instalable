// Entorno del sitio público, elegido al compilar (no hay archivos .env).
//
//   node scripts/compilar.mjs                   → instalación real: lee las variables de proceso
//       PIA_ENTORNO      nombre del entorno («produccion», «desarrollo»…); solo informativo aquí
//       PIA_URL_PUBLICA  origen público del sitio (https://pia.ejemplo.gob.gt)
//       PIA_GA_ID        ID de medición de Google Analytics 4 (opcional)
//   node scripts/compilar.mjs --entorno local   → pruebas en esta máquina: sitio en 127.0.0.1:8080 y sin
//                                                 Google Analytics (salvo PIA_GA_PRUEBA, de las e2e).
//
// La dirección de la API no se configura: el servidor que entrega las páginas responde también
// `/api/publico/**` (docs/arquitectura-autoalojada.md).

/** Entorno de las pruebas en esta máquina. */
export const ENTORNO_LOCAL = 'local';

/** Sitio público del servidor en esta máquina (PIA_PUERTO_PUBLICO por omisión). */
const URL_PUBLICA_LOCAL = 'http://127.0.0.1:8080';

/**
 * Origen público del sitio: base de las URL absolutas de los metadatos (metadataBase: canonical y
 * hreflang). Solo el origen: https, o http en la máquina local. Misma regla que
 * apps/admin/scripts/entorno.mjs.
 */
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

/** ID de medición de ejemplo de la documentación: si llega a una compilación, falta completarlo. */
export const ID_MEDICION_EJEMPLO = 'G-XXXXXXXXXX';

/** ID de medición de Google Analytics 4. Opcional: sin él el sitio no lo carga (docs/google-analytics.md). */
export function validarIdMedicion(v, variable = 'PIA_GA_ID') {
  if (v === undefined || v === '') return '';
  if (v === ID_MEDICION_EJEMPLO) {
    throw new Error(`${variable} es el valor de ejemplo ${ID_MEDICION_EJEMPLO}: ponga el ID real del flujo web (Google Analytics → Administrar → Flujos de datos) o quite la variable.`);
  }
  if (typeof v !== 'string' || !/^G-[A-Z0-9]{4,20}$/.test(v)) {
    throw new Error(`${variable} debe tener la forma G-XXXXXXXXXX (ID de medición de un flujo web de GA4).`);
  }
  return v;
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
 * @returns {{ nombre: string, urlSitioPublico: string, idMedicion: string }}
 */
export function resolverEntorno(pedido, variables = process.env) {
  const prueba = variables.PIA_GA_PRUEBA;
  if (pedido === ENTORNO_LOCAL) {
    // El ID real nunca entra aquí: las pruebas no deben ensuciar las estadísticas del sitio.
    return { nombre: ENTORNO_LOCAL, urlSitioPublico: validarUrlPublica(variables.PIA_URL_PUBLICA || URL_PUBLICA_LOCAL), idMedicion: validarIdMedicion(prueba, 'PIA_GA_PRUEBA') };
  }
  if (pedido) throw new Error(`--entorno solo admite "${ENTORNO_LOCAL}"; una instalación real se compila sin --entorno, con las variables PIA_ENTORNO, PIA_URL_PUBLICA y PIA_GA_ID.`);
  if (prueba) throw new Error('PIA_GA_PRUEBA solo se admite con --entorno local (pruebas e2e).');
  return { nombre: validarNombre(variables.PIA_ENTORNO), urlSitioPublico: validarUrlPublica(variables.PIA_URL_PUBLICA), idMedicion: validarIdMedicion(variables.PIA_GA_ID) };
}
