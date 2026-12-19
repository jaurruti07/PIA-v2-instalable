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
// Los archivos de scripts/firebase/entornos/<nombre>.config.js son los mismos que usa el sitio
// heredado (`npm run build -- --entorno dev`). La configuración web de Firebase es pública por diseño
// (viaja al navegador); la seguridad está en firestore.rules.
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

/** Proyecto ficticio de los emuladores (igual que js/firebase/config.js). */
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

/**
 * Resuelve el entorno por nombre (undefined o '' = sin entorno).
 * @returns {Promise<{ nombre: string, firebaseConfig: Record<string,string>, emulador: boolean }>}
 */
export async function resolverEntorno(nombre) {
  if (!nombre) return { nombre: '', firebaseConfig: { ...CONFIG_DEMO }, emulador: false };
  if (nombre === 'emulador') return { nombre, firebaseConfig: { ...CONFIG_DEMO }, emulador: true };
  if (!/^[a-z0-9-]+$/.test(nombre)) throw new Error(`Nombre de entorno no válido: "${nombre}".`);
  const archivo = path.join(DIR_ENTORNOS, `${nombre}.config.js`);
  if (!existsSync(archivo)) {
    throw new Error(`No existe la configuración del entorno "${nombre}" (${path.relative(raiz, archivo)}).`);
  }
  const mod = await import(pathToFileURL(archivo).href);
  return { nombre, firebaseConfig: validarConfig(mod.firebaseConfig, path.relative(raiz, archivo)), emulador: false };
}

/** Orígenes de connect-src según el entorno: el emulador solo si se compiló para él. */
export function origenesConexion(emulador) {
  return ["'self'", emulador ? ORIGEN_EMULADOR_FIRESTORE : ORIGEN_FIRESTORE];
}
