// auth.js - Autenticación del panel de administración del PIA (rama Firebase).
//
// - Inicio de sesión con Firebase Authentication (correo + contraseña). No hay servidor propio.
// - La sesión dura lo que dure la pestaña (persistencia de sesión del navegador).
// - La autorización sale del documento `pia_users_roles/{uid}`: sin documento o con estado
//   distinto de 'active' la sesión se cierra con un mensaje claro. Las reglas de Firestore
//   aplican la misma condición en cada lectura y escritura.

import {
    auth, db, doc, getDoc,
    onAuthStateChanged, signInWithEmailAndPassword, signOut,
    setPersistence, browserSessionPersistence,
    sendPasswordResetEmail, reauthenticateWithCredential, EmailAuthProvider, updatePassword
} from '../../js/firebase/app.js';
import { COLLECTIONS, userRoleDocToJson } from '../../js/firebase/model.js';

const LOGOUT_REASON_KEY = 'logout_reason';

/** Correo con formato válido (cualquier dominio). */
export function validateEmailFormat(email) {
    const raw = String(email || '').trim();
    if (!raw) return { valid: false, cleanEmail: '', error: 'Debe ingresar su correo electrónico.' };
    if (/\s/.test(raw)) return { valid: false, cleanEmail: raw.toLowerCase(), error: 'El correo no debe contener espacios.' };
    const cleanEmail = raw.toLowerCase();
    if (!/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(cleanEmail)) {
        return { valid: false, cleanEmail, error: 'Formato de correo inválido (ejemplo: usuario@dominio.gob.gt).' };
    }
    return { valid: true, cleanEmail, error: '' };
}

// ---------------------------------------------------------------------------
// Estado de sesión
// ---------------------------------------------------------------------------

let sessionUser = null;      // perfil del operador autenticado (o null)
let resolveReady;
const ready = new Promise(r => { resolveReady = r; });
let readyDone = false;
const listeners = new Set();
let loginInProgress = false;  // durante loginWithEmail el error se informa en el formulario

const persistenceReady = setPersistence(auth, browserSessionPersistence).catch(() => {});

function emit() {
    listeners.forEach(fn => { try { fn(sessionUser); } catch (_) { /* sin efecto */ } });
}

/** Mensajes de Firebase Auth en español. */
function authErrorMessage(err) {
    const code = err?.code || '';
    if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-login-credentials', 'auth/invalid-email'].includes(code)) {
        return 'Correo o contraseña incorrectos.';
    }
    if (code === 'auth/user-disabled') return 'Esta cuenta fue deshabilitada en Firebase Authentication.';
    if (code === 'auth/too-many-requests') return 'Demasiados intentos fallidos. Espere unos minutos e intente de nuevo.';
    if (code === 'auth/network-request-failed') return 'No hay conexión con el servicio de autenticación. Revise su conexión a internet.';
    if (code === 'auth/weak-password') return 'La contraseña es demasiado débil (mínimo 6 caracteres).';
    if (code === 'auth/requires-recent-login') return 'Por seguridad, vuelva a iniciar sesión antes de cambiar la contraseña.';
    if (code === 'auth/email-already-in-use') return 'Ya existe una cuenta de acceso con ese correo.';
    return err?.message || 'Error de autenticación.';
}
export { authErrorMessage };

class AccessDeniedError extends Error {}

/** Carga el documento de roles del usuario; lanza AccessDeniedError si no tiene acceso. */
async function loadProfile(fbUser) {
    const snap = await getDoc(doc(db, COLLECTIONS.usersRoles, fbUser.uid));
    if (!snap.exists()) {
        throw new AccessDeniedError('Su cuenta no tiene un rol asignado en el panel. Solicite acceso a un administrador.');
    }
    const roleJson = userRoleDocToJson(snap.data());
    if (roleJson.status !== 'active') {
        throw new AccessDeniedError('Su cuenta está desactivada. Solicite a un administrador que la reactive.');
    }
    const email = String(fbUser.email || roleJson.email || '').toLowerCase();
    return {
        id: fbUser.uid,
        uid: fbUser.uid,
        email,
        upn: email,
        displayName: roleJson.displayName || email,
        role: roleJson.role,
        modules: roleJson.modules,
        operatorIndex: roleJson.operatorIndex,
        status: roleJson.status
    };
}

onAuthStateChanged(auth, async (fbUser) => {
    if (!fbUser) {
        sessionUser = null;
    } else {
        try {
            sessionUser = await loadProfile(fbUser);
        } catch (err) {
            sessionUser = null;
            const msg = err instanceof AccessDeniedError ? err.message : 'No fue posible cargar su perfil de acceso.';
            if (!loginInProgress) sessionStorage.setItem(LOGOUT_REASON_KEY, msg);
            await signOut(auth).catch(() => {});
        }
    }
    if (!readyDone) { readyDone = true; resolveReady(); }
    emit();
});

/** Espera el primer estado de autenticación y devuelve el perfil (o null). */
export async function getSessionUser() {
    await ready;
    return sessionUser;
}

/** Suscripción a cambios de sesión. Devuelve la función para cancelar. */
export function onSessionChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

/**
 * Inicia sesión con correo y contraseña. Devuelve { user } con el perfil del operador.
 * Lanza Error con mensaje en español si las credenciales o el rol no son válidos.
 */
export async function loginWithEmail(email, password) {
    const check = validateEmailFormat(email);
    if (!check.valid) throw new Error(check.error);
    await persistenceReady;
    loginInProgress = true;
    try {
        let cred;
        try {
            cred = await signInWithEmailAndPassword(auth, check.cleanEmail, password);
        } catch (err) {
            throw new Error(authErrorMessage(err));
        }
        try {
            sessionUser = await loadProfile(cred.user);
        } catch (err) {
            await signOut(auth).catch(() => {});
            throw new Error(err instanceof AccessDeniedError ? err.message : 'No fue posible cargar su perfil de acceso.');
        }
    } finally {
        loginInProgress = false;
    }
    emit();
    return { user: sessionUser };
}

/** Recarga el perfil (por ejemplo, después de cambiar los propios permisos). */
export async function refreshSessionUser() {
    if (!auth.currentUser) return null;
    sessionUser = await loadProfile(auth.currentUser);
    emit();
    return sessionUser;
}

/** Envía el correo de restablecimiento de contraseña de Firebase. */
export async function sendPasswordReset(email) {
    const check = validateEmailFormat(email);
    if (!check.valid) throw new Error(check.error);
    try {
        await sendPasswordResetEmail(auth, check.cleanEmail);
    } catch (err) {
        // No revelar si la cuenta existe.
        if (err?.code !== 'auth/user-not-found') throw new Error(authErrorMessage(err));
    }
    return { message: 'Si el correo tiene una cuenta, recibirá un enlace para restablecer la contraseña.' };
}

/** Cambia la contraseña del usuario autenticado (pide la actual para reautenticar). */
export async function changeOwnPassword(currentPassword, newPassword) {
    const user = auth.currentUser;
    if (!user) throw new Error('No hay una sesión activa.');
    if (String(newPassword || '').length < 6) throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
    try {
        await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
    } catch (err) {
        throw new Error(['auth/invalid-credential', 'auth/wrong-password', 'auth/invalid-login-credentials'].includes(err?.code)
            ? 'La contraseña actual no es correcta.' : authErrorMessage(err));
    }
    try {
        await updatePassword(user, newPassword);
    } catch (err) {
        throw new Error(authErrorMessage(err));
    }
}

/** Cierra la sesión y recarga el panel. `reason` se muestra en la pantalla de acceso. */
export async function logout(reason) {
    if (reason) sessionStorage.setItem(LOGOUT_REASON_KEY, reason);
    sessionUser = null;
    try { await signOut(auth); } catch (_) { /* sin efecto */ }
    localStorage.removeItem('user');
    sessionStorage.removeItem('user');
    window.location.reload();
}

if (typeof window !== 'undefined') {
    window.logoutUser = logout;
}
