// Entorno de Firebase del sitio público, elegido al compilar (no hay archivos .env).
//
//   node scripts/compilar.mjs                      → sin entorno: configuración ficticia `demo-pia`,
//                                                    sin emuladores, CSP de producción (no sirve datos:
//                                                    es la compilación "segura por defecto").
//   node scripts/compilar.mjs --entorno emulador   → `demo-pia` + emuladores locales (127.0.0.1:8085);
//                                                    la CSP permite el emulador. Lo usan dev y e2e.
//   node scripts/compilar.mjs --entorno dev        → scripts/firebase/entornos/dev.config.js
//                                                    (proyecto pia-dev-6ffaa), sin emuladores.
//
// Los archivos de scripts/firebase/entornos/<nombre>.config.js los comparte con el panel
// (apps/admin/scripts/entorno.mjs). La configuración web de Firebase es pública por diseño (viaja al
// navegador); la seguridad está en firestore.rules.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raiz = path.resolve(app, '..', '..');
export const DIR_ENTORNOS = path.join(raiz, 'scripts', 'firebase', 'entornos');

/** Puerto del emulador de Firestore (firebase.json). */
export const PUERTO_EMULADOR_FIRESTORE = 8085;
export const ORIGEN_EMULADOR_FIRESTORE = `http://127.0.0.1:${PUERTO_EMULADOR_FIRESTORE}`;
export const ORIGEN_FIRESTORE = 'https://firestore.googleapis.com';

/** Proyecto ficticio de los emuladores (el mismo que usa el panel). */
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
    // Proyecto personal de la persona de contacto del CNC: nunca se usa (ver CLAUDE.md / docs).
    throw new Error(`${origen}: el proyecto pia-portal-integridad no se usa en este sitio.`);
  }
  return limpio;
}

/** Sitio público de los emuladores (`firebase emulators:start` sirve dist/publico en el 5050). */
const URL_PUBLICA_EMULADOR = 'http://127.0.0.1:5050';

/**
 * Origen público del sitio (`urlSitioPublico` del entorno): base de las URL absolutas de los
 * metadatos (metadataBase: canonical y hreflang). Solo el origen: https, o http en la máquina local.
 * Misma regla que apps/admin/scripts/entorno.mjs.
 */
function validarUrlPublica(v, origen) {
  if (v === undefined || v === '') return '';
  let u;
  try { u = new URL(String(v)); } catch { throw new Error(`${origen}: urlSitioPublico no es una URL válida.`); }
  const local = u.hostname === '127.0.0.1' || u.hostname === 'localhost';
  if (!(u.protocol === 'https:' || (u.protocol === 'http:' && local)) || u.username || u.password || (u.pathname !== '/' && u.pathname !== '') || u.search || u.hash) {
    throw new Error(`${origen}: urlSitioPublico debe ser solo un origen https (p. ej. https://pia-dev-6ffaa.web.app).`);
  }
  return u.origin;
}

/**
 * Resuelve el entorno por nombre (undefined o '' = sin entorno).
 * @returns {Promise<{ nombre: string, firebaseConfig: Record<string,string>, emulador: boolean, urlSitioPublico: string }>}
 */
export async function resolverEntorno(nombre) {
  if (!nombre) return { nombre: '', firebaseConfig: { ...CONFIG_DEMO }, emulador: false, urlSitioPublico: '' };
  if (nombre === 'emulador') {
    return { nombre, firebaseConfig: { ...CONFIG_DEMO }, emulador: true, urlSitioPublico: validarUrlPublica(process.env.PIA_URL_PUBLICA || URL_PUBLICA_EMULADOR, 'PIA_URL_PUBLICA') };
  }
  if (!/^[a-z0-9-]+$/.test(nombre)) throw new Error(`Nombre de entorno no válido: "${nombre}".`);
  const archivo = path.join(DIR_ENTORNOS, `${nombre}.config.js`);
  if (!existsSync(archivo)) {
    throw new Error(`No existe la configuración del entorno "${nombre}" (${path.relative(raiz, archivo)}).`);
  }
  const mod = await import(pathToFileURL(archivo).href);
  const rel = path.relative(raiz, archivo);
  return { nombre, firebaseConfig: validarConfig(mod.firebaseConfig, rel), emulador: false, urlSitioPublico: validarUrlPublica(mod.urlSitioPublico, rel) };
}

/** Orígenes de connect-src según el entorno: el emulador solo si se compiló para él. */
export function origenesConexion(emulador) {
  return ["'self'", emulador ? ORIGEN_EMULADOR_FIRESTORE : ORIGEN_FIRESTORE];
}
