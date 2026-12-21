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


/** Emulador de Realtime Database (firebase.json) y su espacio de nombres (auditoría de visitas). */
export const EMULADOR_VISITAS = Object.freeze({ url: 'http://127.0.0.1:9000', ns: 'demo-pia-default-rtdb' });

/**
 * Base de la auditoría de visitas (Realtime Database): `firebaseConfig.databaseURL` del entorno. Es
 * opcional: sin ella el sitio no registra visitas y el panel lo explica. Solo el origen https de una
 * instancia de Firebase (…firebaseio.com o …firebasedatabase.app). Ver docs/auditoria-de-visitas.md.
 * @returns {{ url: string, ns: string } | null}
 */
export function validarBaseVisitas(v, origen) {
  if (v === undefined || v === '') return null;
  let u;
  try { u = new URL(String(v)); } catch { throw new Error(`${origen}: firebaseConfig.databaseURL no es una URL válida.`); }
  if (u.protocol !== 'https:' || !/^[a-z0-9-]+(\.[a-z0-9-]+)?\.(firebaseio\.com|firebasedatabase\.app)$/.test(u.hostname) ||
    u.username || u.password || (u.pathname !== '/' && u.pathname !== '') || u.search || u.hash) {
    throw new Error(`${origen}: firebaseConfig.databaseURL debe ser https://<instancia>.firebaseio.com o https://<instancia>.<región>.firebasedatabase.app`);
  }
  return { url: u.origin, ns: '' };
}

/** ID de medición de ejemplo de la documentación: si llega a un entorno, falta completarlo. */
export const ID_MEDICION_EJEMPLO = 'G-XXXXXXXXXX';

/**
 * ID de medición de Google Analytics 4 del entorno (`firebaseConfig.measurementId`). Opcional: sin él
 * el sitio no carga Google Analytics y compilar.mjs lo avisa. Ver docs/google-analytics.md.
 */
export function validarIdMedicion(v, origen) {
  if (v === undefined || v === '') return '';
  if (v === ID_MEDICION_EJEMPLO) {
    throw new Error(`${origen}: measurementId es el valor de ejemplo ${ID_MEDICION_EJEMPLO}: ponga el ID real del flujo web (Google Analytics → Administrar → Flujos de datos) o quite la línea.`);
  }
  if (typeof v !== 'string' || !/^G-[A-Z0-9]{4,20}$/.test(v)) {
    throw new Error(`${origen}: measurementId debe tener la forma G-XXXXXXXXXX (ID de medición de un flujo web de GA4).`);
  }
  return v;
}

/**
 * ID de medición de PRUEBA para las e2e (`PIA_GA_PRUEBA`): solo con `--entorno emulador`. Los hosts de
 * Google se interceptan en las pruebas (tests/e2e/analitica.spec.ts); nada sale a la red.
 */
function idMedicionPrueba(nombre) {
  const v = process.env.PIA_GA_PRUEBA;
  if (v === undefined || v === '') return '';
  if (nombre !== 'emulador') throw new Error('PIA_GA_PRUEBA solo se admite con --entorno emulador (pruebas e2e).');
  return validarIdMedicion(v, 'PIA_GA_PRUEBA');
}

/**
 * Resuelve el entorno por nombre (undefined o '' = sin entorno).
 * `dirEntornos`: carpeta de las configuraciones (las pruebas pasan una con entornos de muestra).
 * @returns {Promise<{ nombre: string, firebaseConfig: Record<string,string>, emulador: boolean, urlSitioPublico: string, baseVisitas: { url: string, ns: string } | null, idMedicion: string }>}
 */
export async function resolverEntorno(nombre, dirEntornos = DIR_ENTORNOS) {
  if (!nombre) return { nombre: '', firebaseConfig: { ...CONFIG_DEMO }, emulador: false, urlSitioPublico: '', baseVisitas: null, idMedicion: idMedicionPrueba(nombre) };
  if (nombre === 'emulador') {
    return { nombre, firebaseConfig: { ...CONFIG_DEMO }, emulador: true, urlSitioPublico: validarUrlPublica(process.env.PIA_URL_PUBLICA || URL_PUBLICA_EMULADOR, 'PIA_URL_PUBLICA'), baseVisitas: { ...EMULADOR_VISITAS }, idMedicion: idMedicionPrueba(nombre) };
  }
  if (!/^[a-z0-9-]+$/.test(nombre)) throw new Error(`Nombre de entorno no válido: "${nombre}".`);
  const archivo = path.join(dirEntornos, `${nombre}.config.js`);
  if (!existsSync(archivo)) {
    throw new Error(`No existe la configuración del entorno "${nombre}" (${path.relative(raiz, archivo)}).`);
  }
  idMedicionPrueba(nombre); // rechaza PIA_GA_PRUEBA fuera del emulador
  const mod = await import(pathToFileURL(archivo).href);
  const rel = path.relative(raiz, archivo);
  return { nombre, firebaseConfig: validarConfig(mod.firebaseConfig, rel), emulador: false, urlSitioPublico: validarUrlPublica(mod.urlSitioPublico, rel), baseVisitas: validarBaseVisitas(mod.firebaseConfig?.databaseURL, rel), idMedicion: validarIdMedicion(mod.firebaseConfig?.measurementId, rel) };
}

/** Orígenes de connect-src según el entorno: el emulador solo si se compiló para él. */
export function origenesConexion(emulador) {
  return ["'self'", emulador ? ORIGEN_EMULADOR_FIRESTORE : ORIGEN_FIRESTORE];
}
