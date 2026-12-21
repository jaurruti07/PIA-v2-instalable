// Configuración pública del proyecto Firebase que usa el sitio, elegida AL COMPILAR:
//
//   npm run build:publico -- --entorno emulador   demo-pia + emuladores locales (dev y e2e)
//   npm run build:publico -- --entorno dev        scripts/firebase/entornos/dev.config.js (pia-dev-6ffaa)
//   npm run build:publico                         demo-pia sin emuladores (CSP de producción, sin datos)
//
// scripts/compilar.mjs resuelve el entorno (scripts/entorno.mjs) y lo pasa a Next por `env`
// (next.config.ts); aquí solo se lee. Estos valores NO son secretos (Firebase los entrega al
// navegador por diseño; la seguridad está en firestore.rules). Los emuladores se usan SOLO si la
// compilación fue para el entorno `emulador`, nunca por el nombre del host.
// Nunca usar aquí el proyecto personal `pia-portal-integridad`.
import type { FirebaseOptions } from 'firebase/app';
import type { FirebaseDataConfig } from '@pia/datos/firebase';
import type { ConfigRtdb } from '@pia/datos/visitas';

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
  return typeof v === 'object' && v !== null ? (v) : DEMO;
}

/** true solo en compilaciones con `--entorno emulador`. */
const USA_EMULADOR = process.env.PIA_EMULADOR === '1';

/** Origen público del entorno (urlSitioPublico de scripts/firebase/entornos; '' sin entorno). */
export const URL_SITIO_PUBLICO = process.env.PIA_URL_PUBLICA ?? '';

export const FIREBASE_CONFIG: FirebaseDataConfig = {
  firebaseConfig: leerConfig(),
  // Puerto de Firestore de firebase.json; el CSP de esa compilación permite ese origen (scripts/csp.mjs).
  emulator: USA_EMULADOR ? { host: '127.0.0.1', firestorePort: 8085 } : false
};

/**
 * Base de la auditoría de visitas (Realtime Database, `databaseURL` del entorno; en el emulador,
 * 127.0.0.1:9000 con su espacio de nombres). null = el entorno no la tiene: no se registra nada.
 * Ver docs/auditoria-de-visitas.md.
 */
export const BASE_VISITAS: ConfigRtdb | null = process.env.PIA_VISITAS_URL
  ? { url: process.env.PIA_VISITAS_URL, ns: process.env.PIA_VISITAS_NS || undefined }
  : null;

/**
 * ID de medición de Google Analytics 4 del entorno (`firebaseConfig.measurementId`; en las e2e, uno de
 * prueba). '' = el sitio no carga Google Analytics. Ver docs/google-analytics.md.
 */
export const ID_MEDICION = process.env.PIA_GA_ID ?? '';
