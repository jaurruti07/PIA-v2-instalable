// js/firebase/config.js
// Configuración web de Firebase del PIA.
//
// Estos valores son de DESARROLLO y son ficticios a propósito: el proyecto `demo-pia`
// (prefijo `demo-`) hace que los emuladores locales funcionen sin conexión y sin ningún
// proyecto real de Google. Al publicar, esta configuración se sustituye por la del proyecto
// real (la que muestra la consola de Firebase en "Configuración del proyecto > Tus apps").
//
// La configuración web de Firebase es pública por diseño: viaja al navegador de todo visitante.
// La seguridad la dan firestore.rules y Firebase Authentication, no el secreto de estos valores.
// No copiar aquí valores de firebase-applet-config.json (proyecto de la persona de contacto del CNC).

export const firebaseConfig = Object.freeze({
  apiKey: 'demo-api-key-no-es-real',
  authDomain: 'demo-pia.firebaseapp.com',
  projectId: 'demo-pia',
  storageBucket: 'demo-pia.appspot.com',
  messagingSenderId: '000000000000',
  appId: '1:000000000000:web:0000000000000000000000'
});

// Puertos de los emuladores (deben coincidir con firebase.json).
export const emulatorPorts = Object.freeze({
  auth: 9099,
  firestore: 8085
});
