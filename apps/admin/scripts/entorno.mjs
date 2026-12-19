// Entorno de Firebase del panel, elegido al compilar (no hay archivos .env). Mismo criterio que el
// sitio público (apps/publico/scripts/entorno.mjs); se duplica a propósito para que las dos
// aplicaciones no se importen entre sí.
//
//   node scripts/compilar.mjs                      → sin entorno: configuración ficticia `demo-pia`,
//                                                    sin emuladores, CSP de producción (no sirve datos).
//   node scripts/compilar.mjs --entorno emulador   → `demo-pia` + emuladores locales (Firestore 8085,
//                                                    Auth 9099); la CSP permite esos orígenes.
//   node scripts/compilar.mjs --entorno dev        → scripts/firebase/entornos/dev.config.js.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raiz = path.resolve(app, '..', '..');
export const DIR_ENTORNOS = path.join(raiz, 'scripts', 'firebase', 'entornos');

export const EMULADOR = Object.freeze({ host: '127.0.0.1', puertoFirestore: 8085, puertoAuth: 9099 });

/** Servicios de Google que usa el panel: Firestore, Identity Toolkit (login) y Secure Token (renovar sesión). */
export const ORIGENES_PRODUCCION = Object.freeze([
  'https://firestore.googleapis.com',
  'https://identitytoolkit.googleapis.com',
  'https://securetoken.googleapis.com'
]);
export const ORIGENES_EMULADOR = Object.freeze([
  `http://${EMULADOR.host}:${EMULADOR.puertoFirestore}`,
  `http://${EMULADOR.host}:${EMULADOR.puertoAuth}`
]);

export const CONFIG_DEMO = Object.freeze({
  apiKey: 'demo-api-key-no-es-real',
  authDomain: 'demo-pia.firebaseapp.com',
  projectId: 'demo-pia',
  storageBucket: 'demo-pia.appspot.com',
  messagingSenderId: '000000000000',
  appId: '1:000000000000:web:0000000000000000000000'
});

const CAMPOS = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];

function validarConfig(cfg, origen) {
  if (!cfg || typeof cfg !== 'object') throw new Error(`${origen}: no exporta firebaseConfig.`);
  const limpio = {};
  for (const campo of CAMPOS) {
    const v = cfg[campo];
    if (typeof v !== 'string' || v.length === 0 || v.length > 200 || /[\s"'<>`\\]/.test(v)) {
      throw new Error(`${origen}: firebaseConfig.${campo} falta o no es válido.`);
    }
    limpio[campo] = v;
  }
  if (limpio.projectId === 'pia-portal-integridad') {
    throw new Error(`${origen}: el proyecto pia-portal-integridad no se usa en este panel.`);
  }
  return limpio;
}

/** Sitio público de los emuladores (`firebase emulators:start` sirve dist/publico en el 5050). */
export const URL_PUBLICA_EMULADOR = 'http://127.0.0.1:5050';

/**
 * Origen del sitio público del entorno (enlace «Ver en el sitio público» del panel). Solo el origen
 * (sin ruta): https, o http únicamente en la máquina local.
 */
export function validarUrlPublica(v, origen) {
  if (v === undefined || v === '') return '';
  let u;
  try { u = new URL(String(v)); } catch { throw new Error(`${origen}: urlSitioPublico no es una URL válida.`); }
  const local = u.hostname === '127.0.0.1' || u.hostname === 'localhost';
  if (!(u.protocol === 'https:' || (u.protocol === 'http:' && local)) || u.username || u.password || (u.pathname !== '/' && u.pathname !== '') || u.search || u.hash) {
    throw new Error(`${origen}: urlSitioPublico debe ser solo un origen https (p. ej. https://pia-dev-6ffaa.web.app).`);
  }
  return u.origin;
}

/** @returns {Promise<{ nombre: string, firebaseConfig: Record<string,string>, emulador: boolean, urlSitioPublico: string }>} */
export async function resolverEntorno(nombre) {
  if (!nombre) return { nombre: '', firebaseConfig: { ...CONFIG_DEMO }, emulador: false, urlSitioPublico: '' };
  if (nombre === 'emulador') {
    return { nombre, firebaseConfig: { ...CONFIG_DEMO }, emulador: true, urlSitioPublico: validarUrlPublica(process.env.PIA_URL_PUBLICA || URL_PUBLICA_EMULADOR, 'PIA_URL_PUBLICA') };
  }
  if (!/^[a-z0-9-]+$/.test(nombre)) throw new Error(`Nombre de entorno no válido: "${nombre}".`);
  const archivo = path.join(DIR_ENTORNOS, `${nombre}.config.js`);
  if (!existsSync(archivo)) throw new Error(`No existe la configuración del entorno "${nombre}" (${path.relative(raiz, archivo)}).`);
  const mod = await import(pathToFileURL(archivo).href);
  const rel = path.relative(raiz, archivo);
  return { nombre, firebaseConfig: validarConfig(mod.firebaseConfig, rel), emulador: false, urlSitioPublico: validarUrlPublica(mod.urlSitioPublico, rel) };
}

/** Orígenes de connect-src: los emuladores SOLO en compilaciones `--entorno emulador`. */
export function origenesConexion(emulador) {
  return ["'self'", ...(emulador ? ORIGENES_EMULADOR : ORIGENES_PRODUCCION)];
}
