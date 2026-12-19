// js/firebase/app.js
// Arranque del SDK web de Firebase para todo el sitio (páginas públicas y panel de administración).
//
// - Es el ÚNICO archivo que importa el SDK desde la CDN de gstatic. Las demás páginas importan
//   desde aquí (`import { db, getBundle } from '../js/firebase/app.js'`).
// - Versión fijada del SDK: FIREBASE_SDK_VERSION. Para actualizarla, cambiar solo las URLs de abajo.
// - En localhost / 127.0.0.1 se conecta a los emuladores (Auth 9099, Firestore 8085; 8080 suele estar ocupado).
// - Base de datos: `(default)`.

import { initializeApp, getApp, getApps, deleteApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth,
  connectAuthEmulator,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  setPersistence,
  browserSessionPersistence,
  browserLocalPersistence
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  documentId,
  writeBatch,
  runTransaction,
  serverTimestamp,
  Timestamp
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import { firebaseConfig, emulatorPorts } from './config.js';
import { plateCandidates, vehicleDocId, vehicleDocToJson, sectorMapFromInstitutions, parseBundleDoc, BUNDLE_KEYS } from './model.js';

export const FIREBASE_SDK_VERSION = '13.5.1';

/** true cuando la página se sirve desde la máquina local (emuladores). */
export const usingEmulators = typeof location !== 'undefined' &&
  ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

if (usingEmulators) {
  connectAuthEmulator(auth, `http://127.0.0.1:${emulatorPorts.auth}`, { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', emulatorPorts.firestore);
}

/**
 * Lee un paquete público `published_data/{key}` (una sola lectura) y devuelve su payload ya
 * interpretado (arreglo u objeto), o null si no existe o la clave no es válida.
 * @param {string} key una de BUNDLE_KEYS
 */
export async function getBundle(key) {
  if (!BUNDLE_KEYS.includes(key)) return null;
  const snap = await getDoc(doc(db, 'published_data', key));
  return snap.exists() ? parseBundleDoc(snap.data()) : null;
}

/**
 * Busca un vehículo por placa exacta. Prueba las candidatas de plateCandidates en orden y se
 * detiene en la primera que existe: una lectura en general; dos solo cuando una placa M/MO no
 * está con el tipo escrito y se prueba el otro. Devuelve la forma JSON del vehículo (con la placa
 * con la que está registrado, que puede diferir de la escrita) o null si no es válida o no existe.
 * @param {string} rawPlate placa como la escribe la persona (se normaliza a TIPO-123ABC)
 * @param {{catalogInstituciones?: object[]}} [opts] catálogo del paquete `vehiculos_instituciones`
 *   para completar el `sector` desde la institución; sin él, el sector se deduce de `tipoInst`.
 */
export async function getVehicleByPlate(rawPlate, opts = {}) {
  for (const plate of plateCandidates(rawPlate)) {
    const snap = await getDoc(doc(db, 'pia_vehiculos', vehicleDocId(plate)));
    if (!snap.exists()) continue;
    const sectors = sectorMapFromInstitutions(Array.isArray(opts.catalogInstituciones) ? opts.catalogInstituciones : []);
    return vehicleDocToJson(snap.data(), sectors);
  }
  return null;
}

// Reexportaciones para que ninguna otra página escriba URLs de la CDN.
export {
  initializeApp, getApp, getApps, deleteApp,
  getAuth, connectAuthEmulator, onAuthStateChanged, signInWithEmailAndPassword, signOut,
  sendPasswordResetEmail, updatePassword, reauthenticateWithCredential, EmailAuthProvider,
  createUserWithEmailAndPassword, setPersistence, browserSessionPersistence, browserLocalPersistence,
  getFirestore, connectFirestoreEmulator, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc,
  collection, query, where, orderBy, limit, startAfter, documentId, writeBatch, runTransaction,
  serverTimestamp, Timestamp
};
