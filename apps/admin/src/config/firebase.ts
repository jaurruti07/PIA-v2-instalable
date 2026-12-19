// Configuración pública del proyecto Firebase del panel, elegida AL COMPILAR (scripts/compilar.mjs
// → scripts/entorno.mjs → `env` de next.config.ts). No son secretos: Firebase entrega estos valores
// al navegador por diseño y la seguridad está en firestore.rules. Los emuladores se usan SOLO si la
// compilación fue `--entorno emulador`, nunca por el nombre del host.
import type { FirebaseOptions } from 'firebase/app';
import type { ConfigAdminFirebase } from '@pia/datos/admin/firebase';

const DEMO: FirebaseOptions = {
  apiKey: 'demo-api-key-no-es-real',
  authDomain: 'demo-pia.firebaseapp.com',
  projectId: 'demo-pia',
  storageBucket: 'demo-pia.appspot.com',
  messagingSenderId: '000000000000',
  appId: '1:000000000000:web:0000000000000000000000'
};

function leerConfig(): FirebaseOptions {
  const json = process.env.PIA_FIREBASE_CONFIG_JSON;
  if (!json) return DEMO;
  const v: unknown = JSON.parse(json);
  return typeof v === 'object' && v !== null ? (v as FirebaseOptions) : DEMO;
}

/** Nombre del entorno de la compilación ('' = sin entorno, 'emulador', 'dev'…). */
export const ENTORNO = process.env.PIA_ENTORNO ?? '';

export const USA_EMULADOR = process.env.PIA_EMULADOR === '1';

export const CONFIG_ADMIN: ConfigAdminFirebase = {
  firebaseConfig: leerConfig(),
  emulador: USA_EMULADOR ? { host: '127.0.0.1', puertoFirestore: 8085, puertoAuth: 9099 } : false
};

/**
 * Origen del sitio público de este entorno (scripts/firebase/entornos/<entorno>.config.js →
 * `urlSitioPublico`; emulador: 127.0.0.1:5050 o PIA_URL_PUBLICA). '' = sin enlace.
 */
export const URL_SITIO_PUBLICO = process.env.PIA_URL_PUBLICA ?? '';
