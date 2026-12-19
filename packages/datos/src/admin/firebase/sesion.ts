// Sesión del panel con Firebase Authentication (correo y contraseña).
//
// - Persistencia por pestaña (browserSessionPersistence, ver docs/admin-next.md): cerrar la pestaña
//   cierra la sesión; nada de la sesión queda en localStorage.
// - La autorización sale de `pia_users_roles/{uid}`: sin documento o con estado distinto de
//   'active' la sesión se cierra con un motivo. Las reglas aplican lo mismo en cada operación.
// - Mensajes genéricos al iniciar sesión: no se distingue «correo inexistente» de «contraseña
//   incorrecta» (sin enumeración de usuarios).
// - Cambio de contraseña obligatorio: si la contraseña sigue siendo la inicial que puso un
//   administrador (Identity Toolkit `accounts:lookup`: passwordUpdatedAt ≈ createdAt).
// - Nunca se registran en consola correos, contraseñas ni tokens.

import {
  EmailAuthProvider, onAuthStateChanged, reauthenticateWithCredential, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut, updatePassword, type User
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore/lite';
import { COLECCIONES } from '../constantes';
import { ErrorDatos } from '../errores';
import { docAPerfil } from '../modelo';
import type { PerfilOperador } from '../permisos';
import { normalizarCorreo, problemaContrasena } from '../validacion';
import { serviciosFirebase, type ConfigAdminFirebase, type ServiciosFirebase } from './app';

export type EstadoSesion =
  | { tipo: 'cargando' }
  | { tipo: 'anonimo'; motivo: string | null }
  | { tipo: 'activo'; perfil: PerfilOperador; debeCambiarContrasena: boolean };

export interface SesionAdmin {
  estado(): EstadoSesion;
  suscribir(oyente: (estado: EstadoSesion) => void): () => void;
  /** Inicia sesión; lanza ErrorDatos('sesion') con un mensaje genérico si no procede. */
  iniciar(correo: string, contrasena: string): Promise<void>;
  /** Cierra la sesión; `motivo` se muestra en la pantalla de ingreso (p. ej. inactividad). */
  cerrar(motivo?: string): Promise<void>;
  /** Envía el correo de restablecimiento. Responde igual exista o no la cuenta. */
  restablecer(correo: string): Promise<void>;
  /** Cambia la contraseña propia reautenticando con la actual. */
  cambiarContrasena(actual: string, nueva: string): Promise<void>;
  recargarPerfil(): Promise<void>;
  perfil(): PerfilOperador | null;
  /** Correo de la cuenta autenticada tal como lo trae el token (la bitácora debe coincidir). */
  correoCuenta(): string;
}

export const MENSAJES_SESION = Object.freeze({
  credenciales: 'Correo o contraseña incorrectos.',
  sinAcceso: 'Su cuenta no tiene acceso activo al panel. Si cree que es un error, consulte a un administrador.',
  intentos: 'Demasiados intentos. Espere unos minutos e intente de nuevo.',
  red: 'No hay conexión con el servicio de autenticación. Revise su conexión e intente de nuevo.',
  perfil: 'No fue posible cargar su perfil de acceso. Intente de nuevo.',
  actualIncorrecta: 'La contraseña actual no es correcta.',
  restablecer: 'Si el correo corresponde a una cuenta del panel, recibirá un enlace para restablecer la contraseña.'
});

function codigo(err: unknown): string {
  return err && typeof err === 'object' && 'code' in err && typeof err.code === 'string' ? err.code : '';
}

/** Mensaje para un error de Firebase Auth (nunca el mensaje interno de Firebase). */
export function mensajeAuth(err: unknown): string {
  const c = codigo(err);
  if (c === 'auth/too-many-requests') return MENSAJES_SESION.intentos;
  if (c === 'auth/network-request-failed') return MENSAJES_SESION.red;
  if (c === 'auth/weak-password' || c === 'auth/password-does-not-meet-requirements') {
    return 'La contraseña no cumple la política de seguridad del proyecto.';
  }
  if (c === 'auth/requires-recent-login') return 'Por seguridad, vuelva a iniciar sesión e intente de nuevo.';
  return MENSAJES_SESION.credenciales;
}

class SinAcceso extends Error {}

/** Tolerancia para considerar que la contraseña nunca cambió desde que se creó la cuenta. */
const TOLERANCIA_CONTRASENA_INICIAL_MS = 2000;

export function createFirebaseSesion(cfg: ConfigAdminFirebase): SesionAdmin {
  const s: ServiciosFirebase = serviciosFirebase(cfg);
  let estado: EstadoSesion = { tipo: 'cargando' };
  const oyentes = new Set<(e: EstadoSesion) => void>();
  let motivoPendiente: string | null = null;
  let procesado: { uid: string; promesa: Promise<EstadoSesion> } | null = null;

  const fijar = (e: EstadoSesion) => {
    estado = e;
    for (const o of oyentes) o(e);
  };

  async function cargarPerfil(user: User): Promise<PerfilOperador> {
    const snap = await getDoc(doc(s.db, COLECCIONES.usersRoles, user.uid));
    if (!snap.exists()) throw new SinAcceso();
    const perfil = docAPerfil({ ...snap.data(), docId: user.uid });
    if (perfil.estado !== 'active') throw new SinAcceso();
    return { ...perfil, email: (user.email ?? perfil.email).toLowerCase() };
  }

  /** true si la contraseña sigue siendo la inicial (nunca se cambió después de crear la cuenta). */
  async function contrasenaInicial(user: User): Promise<boolean> {
    try {
      const base = s.emulador
        ? `http://${s.emulador.host}:${s.emulador.puertoAuth}/identitytoolkit.googleapis.com`
        : 'https://identitytoolkit.googleapis.com';
      const clave = encodeURIComponent(String(cfg.firebaseConfig.apiKey ?? ''));
      const resp = await fetch(`${base}/v1/accounts:lookup?key=${clave}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: await user.getIdToken() }),
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer'
      });
      if (!resp.ok) return false;
      const datos = (await resp.json()) as { users?: { passwordUpdatedAt?: unknown; createdAt?: unknown }[] };
      const cuenta = datos.users?.[0];
      const cambio = Number(cuenta?.passwordUpdatedAt);
      const creada = Number(cuenta?.createdAt);
      if (!Number.isFinite(cambio) || !Number.isFinite(creada)) return false;
      return Math.abs(cambio - creada) <= TOLERANCIA_CONTRASENA_INICIAL_MS;
    } catch {
      // Sin respuesta no se bloquea el ingreso: el cambio obligatorio es higiene, no la barrera.
      return false;
    }
  }

  function procesar(user: User): Promise<EstadoSesion> {
    if (procesado?.uid === user.uid) return procesado.promesa;
    const promesa = (async (): Promise<EstadoSesion> => {
      // Al recargar el perfil de la misma cuenta no se pasa por «cargando» (la pantalla no se desmonta).
      if (!(estado.tipo === 'activo' && estado.perfil.uid === user.uid)) fijar({ tipo: 'cargando' });
      try {
        const [perfil, inicial] = await Promise.all([cargarPerfil(user), contrasenaInicial(user)]);
        const e: EstadoSesion = { tipo: 'activo', perfil, debeCambiarContrasena: inicial };
        fijar(e);
        return e;
      } catch (err) {
        const motivo = err instanceof SinAcceso ? MENSAJES_SESION.sinAcceso : MENSAJES_SESION.perfil;
        motivoPendiente = motivo;
        await signOut(s.auth).catch(() => undefined);
        const e: EstadoSesion = { tipo: 'anonimo', motivo };
        fijar(e);
        return e;
      }
    })();
    procesado = { uid: user.uid, promesa };
    return promesa;
  }

  onAuthStateChanged(s.auth, (user) => {
    if (user) {
      void procesar(user);
    } else {
      procesado = null;
      const motivo = motivoPendiente;
      motivoPendiente = null;
      fijar({ tipo: 'anonimo', motivo });
    }
  });

  return {
    estado: () => estado,
    suscribir(oyente) {
      oyentes.add(oyente);
      return () => { oyentes.delete(oyente); };
    },
    async iniciar(correo, contrasena) {
      const limpio = normalizarCorreo(correo);
      if (!limpio || !contrasena) throw new ErrorDatos('sesion', MENSAJES_SESION.credenciales);
      let user: User;
      try {
        user = (await signInWithEmailAndPassword(s.auth, limpio, contrasena)).user;
      } catch (err) {
        throw new ErrorDatos('sesion', mensajeAuth(err));
      }
      const e = await procesar(user);
      if (e.tipo !== 'activo') throw new ErrorDatos('sesion', e.tipo === 'anonimo' && e.motivo ? e.motivo : MENSAJES_SESION.sinAcceso);
    },
    async cerrar(motivo) {
      motivoPendiente = motivo ?? null;
      procesado = null;
      await signOut(s.auth).catch(() => undefined);
      if (!s.auth.currentUser && estado.tipo !== 'anonimo') fijar({ tipo: 'anonimo', motivo: motivo ?? null });
    },
    async restablecer(correo) {
      const limpio = normalizarCorreo(correo);
      if (!limpio) throw new ErrorDatos('validacion', 'Escriba un correo válido.', { email: 'Escriba un correo válido.' });
      try {
        await sendPasswordResetEmail(s.auth, limpio);
      } catch (err) {
        const c = codigo(err);
        // Igual respuesta exista o no la cuenta (sin enumeración de usuarios).
        if (c === 'auth/too-many-requests' || c === 'auth/network-request-failed') throw new ErrorDatos('sesion', mensajeAuth(err));
      }
    },
    async cambiarContrasena(actual, nueva) {
      const user = s.auth.currentUser;
      if (!user?.email) throw new ErrorDatos('sesion', 'No hay una sesión activa.');
      const problema = problemaContrasena(nueva, { correo: user.email });
      if (problema) throw new ErrorDatos('validacion', problema, { nueva: problema });
      if (nueva === actual) throw new ErrorDatos('validacion', 'La nueva contraseña debe ser distinta de la actual.', { nueva: 'Debe ser distinta de la actual.' });
      try {
        await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, actual));
      } catch (err) {
        const c = codigo(err);
        if (c === 'auth/too-many-requests' || c === 'auth/network-request-failed') throw new ErrorDatos('sesion', mensajeAuth(err));
        throw new ErrorDatos('validacion', MENSAJES_SESION.actualIncorrecta, { actual: MENSAJES_SESION.actualIncorrecta });
      }
      try {
        await updatePassword(user, nueva);
      } catch (err) {
        throw new ErrorDatos('validacion', mensajeAuth(err), { nueva: mensajeAuth(err) });
      }
      if (estado.tipo === 'activo') fijar({ ...estado, debeCambiarContrasena: false });
    },
    async recargarPerfil() {
      const user = s.auth.currentUser;
      if (!user) return;
      procesado = null;
      await procesar(user);
    },
    perfil: () => (estado.tipo === 'activo' ? estado.perfil : null),
    correoCuenta: () => s.auth.currentUser?.email ?? ''
  };
}
