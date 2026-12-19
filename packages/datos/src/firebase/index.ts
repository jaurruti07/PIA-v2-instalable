// Implementación Firebase de PortalData (rama Firebase).
//
// - Usa el SDK web empaquetado desde npm (firebase/app + firebase/firestore/lite: lecturas
//   puntuales por REST, sin conexión en tiempo real; es la variante más liviana).
// - Solo hace dos tipos de lectura, las mismas que permiten firestore.rules al público:
//   `get published_data/{clave}` y `get pia_vehiculos/veh_{PLACA}`. Nunca lista colecciones.
// - En localhost / 127.0.0.1 / [::1] se conecta a los emuladores (puertos de firebase.json).

import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, type Firestore } from 'firebase/firestore/lite';
import { createPortalData, type CacheOptions } from '../cache';
import { plateCandidates, vehicleDocId } from '../placa';
import type { GetVehicleOptions, PortalBackend, PortalData } from '../portal-data';
import { esClavePublica, type ClavePublica } from '../tipos';
import { parseBundleDoc, sectorMapFromInstitutions, vehicleDocToJson } from './modelo';

export { parseBundleDoc, vehicleDocToJson, sectorMapFromInstitutions, normalizeSector, toSafeDocId, vehiculoInstitucionDocId } from './modelo';

export interface FirebaseDataConfig {
  /** Configuración web del proyecto (pública por diseño; la seguridad está en firestore.rules). */
  firebaseConfig: FirebaseOptions;
  /**
   * Emuladores: 'auto' (por defecto) los usa cuando la página se sirve desde la máquina local;
   * false nunca; o un objeto con host y puerto explícitos.
   */
  emulator?: 'auto' | false | { host: string; firestorePort: number };
  /** Puerto del emulador de Firestore para 'auto' (firebase.json: 8085). */
  firestoreEmulatorPort?: number;
  /** Nombre de la app de Firebase (permite varias instancias en pruebas). */
  appName?: string;
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export function isLocalHost(hostname: string | undefined): boolean {
  return hostname !== undefined && LOCAL_HOSTS.has(hostname);
}

const connected = new WeakSet<Firestore>();

function firestoreFor(cfg: FirebaseDataConfig): Firestore {
  const name = cfg.appName ?? '[DEFAULT]';
  const app: FirebaseApp = getApps().some((a) => a.name === name)
    ? getApp(name)
    : initializeApp(cfg.firebaseConfig, name);
  const db = getFirestore(app);
  if (!connected.has(db)) {
    const emu = cfg.emulator ?? 'auto';
    if (emu === 'auto') {
      const host = typeof location !== 'undefined' ? location.hostname : undefined;
      if (isLocalHost(host)) connectFirestoreEmulator(db, '127.0.0.1', cfg.firestoreEmulatorPort ?? 8085);
    } else if (emu) {
      connectFirestoreEmulator(db, emu.host, emu.firestorePort);
    }
    connected.add(db);
  }
  return db;
}

/** Motor Firebase (sin caché). Se inicializa en la primera lectura, nunca al importar. */
export function createFirebaseBackend(cfg: FirebaseDataConfig): PortalBackend {
  let db: Firestore | null = null;
  const getDb = () => (db ??= firestoreFor(cfg));
  return {
    name: 'firebase',
    async fetchBundle(key: ClavePublica) {
      if (!esClavePublica(key)) return null;
      const snap = await getDoc(doc(getDb(), 'published_data', key));
      return snap.exists() ? parseBundleDoc(snap.data()) : null;
    },
    async fetchVehicle(canonicalPlate: string, opts: GetVehicleOptions) {
      for (const plate of plateCandidates(canonicalPlate)) {
        const snap = await getDoc(doc(getDb(), 'pia_vehiculos', vehicleDocId(plate)));
        if (!snap.exists()) continue;
        const sectors = sectorMapFromInstitutions(opts.catalogInstituciones ?? []);
        return vehicleDocToJson(snap.data(), sectors);
      }
      return null;
    }
  };
}

/** PortalData de esta rama: motor Firebase + caché/validación comunes. */
export function createFirebasePortalData(cfg: FirebaseDataConfig, cache: CacheOptions = {}): PortalData {
  return createPortalData(createFirebaseBackend(cfg), cache);
}
