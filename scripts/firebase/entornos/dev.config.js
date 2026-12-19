// Configuración web de Firebase del entorno de DESARROLLO (proyecto pia-dev-6ffaa).
// Lo leen `apps/publico/scripts/entorno.mjs` y `apps/admin/scripts/entorno.mjs` al compilar con
// `--entorno dev`.
//
// Estos valores son públicos por diseño (viajan al navegador de todo visitante): la seguridad
// la dan firestore.rules y Firebase Authentication. No se incluye measurementId: el portal no
// usa Google Analytics.

export const firebaseConfig = Object.freeze({
  apiKey: 'AIzaSyA7FdT4HHW49jRbseGCDTnVXPpSk12E48I',
  authDomain: 'pia-dev-6ffaa.firebaseapp.com',
  projectId: 'pia-dev-6ffaa',
  storageBucket: 'pia-dev-6ffaa.firebasestorage.app',
  messagingSenderId: '673931582896',
  appId: '1:673931582896:web:ce86f439453f2273b98a75'
});

// Sitio público de este entorno: el panel enlaza aquí («Ver en el sitio público»). Solo el origen.
export const urlSitioPublico = 'https://pia-dev-6ffaa.web.app';

// Solo se usan en localhost; se conservan para que el módulo exporte lo mismo que el de desarrollo local.
export const emulatorPorts = Object.freeze({
  auth: 9099,
  firestore: 8085
});
