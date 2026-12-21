// Arranque de Firebase para el panel: una app con nombre propio, Auth SIN resolvedor de ventanas
// emergentes (no se usa inicio con Google: así no se carga código ni iframes de apis.google.com) y
// Firestore lite (lecturas y escrituras por REST, sin canal en tiempo real).

import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import {
  browserSessionPersistence, connectAuthEmulator, inMemoryPersistence, initializeAuth, type Auth
} from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore/lite';

export interface ConfigAdminFirebase {
  /** Configuración web del proyecto (pública por diseño; la seguridad está en firestore.rules). */
  firebaseConfig: FirebaseOptions;
  /**
   * Emuladores locales, decididos AL COMPILAR (`--entorno emulador`), nunca por el nombre del host:
   * false = servicios reales del proyecto de firebaseConfig.
   */
  emulador: false | Emulador;
  /**
   * Persistencia de la sesión: 'sesion' (por defecto; la sesión vive lo que viva la pestaña, en
   * sessionStorage) o 'memoria' (se pierde al recargar; para pruebas en Node).
   */
  persistencia?: 'sesion' | 'memoria';
  nombreApp?: string;
  /** Región de la función `crearUsuario` (alta de usuarios); '' o ausente = no desplegada en este entorno. */
  regionFunciones?: string;
}

export interface Emulador { host: string; puertoFirestore: number; puertoAuth: number; puertoFunciones?: number }

export interface ServiciosFirebase {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  emulador: Emulador | null;
  config: ConfigAdminFirebase;
}

const instancias = new Map<string, ServiciosFirebase>();

/** Servicios de Firebase del panel (uno por nombre de app; se crean en la primera llamada). */
export function serviciosFirebase(cfg: ConfigAdminFirebase): ServiciosFirebase {
  const nombre = cfg.nombreApp ?? 'pia-admin';
  const previa = instancias.get(nombre);
  if (previa) return previa;
  const app = getApps().some((a) => a.name === nombre) ? getApp(nombre) : initializeApp(cfg.firebaseConfig, nombre);
  const auth = initializeAuth(app, {
    persistence: cfg.persistencia === 'memoria' ? inMemoryPersistence : browserSessionPersistence
  });
  // Correos de Firebase Authentication (restablecimiento de contraseña) en español.
  auth.languageCode = 'es';
  const db = getFirestore(app);
  const emulador = cfg.emulador || null;
  if (emulador) {
    connectAuthEmulator(auth, `http://${emulador.host}:${emulador.puertoAuth}`, { disableWarnings: true });
    connectFirestoreEmulator(db, emulador.host, emulador.puertoFirestore);
  }
  const servicios = { app, auth, db, emulador, config: cfg };
  instancias.set(nombre, servicios);
  return servicios;
}
