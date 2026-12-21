// Configuración web de Firebase del entorno de DESARROLLO (proyecto pia-dev-6ffaa).
// Lo leen `apps/publico/scripts/entorno.mjs` y `apps/admin/scripts/entorno.mjs` al compilar con
// `--entorno dev`.
//
// Estos valores son públicos por diseño (viajan al navegador de todo visitante): la seguridad
// la dan firestore.rules y Firebase Authentication.
//
// measurementId: Google Analytics 4 del sitio público (flujo web del proyecto; docs/google-analytics.md).
// Sin él el sitio no carga Google Analytics y la compilación lo avisa. El panel no lo usa.

export const firebaseConfig = Object.freeze({
  apiKey: 'AIzaSyA7FdT4HHW49jRbseGCDTnVXPpSk12E48I',
  authDomain: 'pia-dev-6ffaa.firebaseapp.com',
  projectId: 'pia-dev-6ffaa',
  // Auditoría de visitas (Realtime Database, us-central1). Sin este valor no se registran visitas.
  databaseURL: 'https://pia-dev-6ffaa-default-rtdb.firebaseio.com',
  storageBucket: 'pia-dev-6ffaa.firebasestorage.app',
  messagingSenderId: '673931582896',
  appId: '1:673931582896:web:ce86f439453f2273b98a75',
  measurementId: 'G-FN8KXVPJLK'
});

// Sitio público de este entorno: el panel enlaza aquí («Ver en el sitio público»). Solo el origen.
export const urlSitioPublico = 'https://pia-dev-6ffaa.web.app';

// Solo se usan en localhost; se conservan para que el módulo exporte lo mismo que el de desarrollo local.
export const emulatorPorts = Object.freeze({
  auth: 9099,
  firestore: 8085
});

// Función `crearUsuario` (alta de usuarios desde el panel; docs/alta-de-usuarios.md). La región va
// junto a Firestore (us-east1). origenesPanel: los únicos orígenes que pueden llamarla desde un
// navegador (CORS); son los del panel de este entorno. El panel abre en su CSP solo
// https://<region>-<projectId>.cloudfunctions.net. Sin este bloque el panel no ofrece «Nuevo usuario».
export const funciones = Object.freeze({
  region: 'us-east1',
  origenesPanel: Object.freeze(['https://pia-dev-6ffaa-admin.web.app', 'https://pia-dev-6ffaa-admin.firebaseapp.com'])
});
