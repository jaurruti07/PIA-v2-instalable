// auth.js - Autenticación Institucional Local del Portal de Integridad Activa (PIA)
// Opera exclusivamente mediante backend criptográfico local (PBKDF2-HMAC-SHA512 + Sesión HMAC-SHA256)
// sin depender de Firebase Authentication para el acceso administrativo.
// (La inicialización opcional de Firebase se carga bajo demanda únicamente si se utiliza Sync Nube Firestore).

const API_BASE = (typeof getApiBase === 'function')
    ? getApiBase()
    : ((typeof window !== 'undefined' && window.getApiBase) ? window.getApiBase() : '/api');

let firebaseAppInstance = null;
let firebaseAuthInstance = null;
let firebaseConfigCache = null;

// Cuentas institucionales base del Portal PIA (las cuentas adicionales se gestionan dinámicamente en users_roles.json)
export const ALLOWED_ADMIN_EMAILS = [
    'deteccionydenuncia@cnc.gob.gt',
    'apoyogi@cnc.gob.gt'
];

export const ALLOWED_CLOUD_SYNC_EMAILS = [
    ...ALLOWED_ADMIN_EMAILS,
    'josueurrutia@gmail.com'
];

export const INSTITUTIONAL_EMAIL_DOMAIN = '@cnc.gob.gt';
export const INSTITUTIONAL_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@cnc\.gob\.gt$/i;

/**
 * Valida en el cliente que el correo electrónico cumpla estrictamente con el formato institucional (@cnc.gob.gt).
 * @param {string} email
 * @returns {{ valid: boolean, cleanEmail: string, error: string }}
 */
export function validateInstitutionalEmail(email) {
    const raw = String(email || '').trim();
    if (!raw) {
        return {
            valid: false,
            cleanEmail: '',
            error: 'Debe ingresar su correo institucional (@cnc.gob.gt).'
        };
    }

    if (/\s/.test(raw)) {
        return {
            valid: false,
            cleanEmail: raw.toLowerCase(),
            error: 'El correo institucional no debe contener espacios.'
        };
    }

    const cleanEmail = raw.toLowerCase();
    const atIndex = cleanEmail.indexOf('@');
    if (atIndex <= 0 || cleanEmail.indexOf('@', atIndex + 1) !== -1) {
        return {
            valid: false,
            cleanEmail,
            error: 'Formato de correo inválido. Debe ingresar una cuenta institucional (ejemplo: usuario@cnc.gob.gt).'
        };
    }

    const localPart = cleanEmail.slice(0, atIndex);
    const domainPart = cleanEmail.slice(atIndex + 1);

    if (
        localPart.startsWith('.') ||
        localPart.endsWith('.') ||
        localPart.includes('..') ||
        !/^[a-z0-9._%+-]+$/.test(localPart)
    ) {
        return {
            valid: false,
            cleanEmail,
            error: 'El nombre de usuario del correo contiene caracteres o puntos inválidos. Ejemplo: usuario@cnc.gob.gt.'
        };
    }

    if (domainPart !== 'cnc.gob.gt' || !INSTITUTIONAL_EMAIL_REGEX.test(cleanEmail)) {
        return {
            valid: false,
            cleanEmail,
            error: 'Dominio no permitido: debe utilizar un correo institucional terminado en @cnc.gob.gt.'
        };
    }

    return {
        valid: true,
        cleanEmail,
        error: ''
    };
}

export async function getFirebaseConfig() {
    if (firebaseConfigCache) return firebaseConfigCache;
    try {
        const res = await fetch(`${API_BASE}/auth/firebase-config`);
        if (res.ok) {
            const data = await res.json();
            if (data && data.projectId) {
                firebaseConfigCache = data;
                return firebaseConfigCache;
            }
        }
    } catch (_) {}
    return null;
}

// Carga diferida y opcional únicamente para sincronización Firestore (no usada en login administrativo)
export async function initFirebaseAuth() {
    if (firebaseAuthInstance) return firebaseAuthInstance;

    const config = await getFirebaseConfig();
    if (!config || !config.apiKey || !config.projectId) {
        return null;
    }

    try {
        const [{ initializeApp, getApps, getApp }, { getAuth, setPersistence, browserLocalPersistence }] = await Promise.all([
            import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
            import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js')
        ]);

        if (!firebaseAppInstance) {
            if (getApps().length > 0) {
                firebaseAppInstance = getApp();
            } else {
                firebaseAppInstance = initializeApp({
                    projectId: config.projectId,
                    apiKey: config.apiKey,
                    authDomain: config.authDomain || `${config.projectId}.firebaseapp.com`,
                    appId: config.appId || '',
                    storageBucket: config.storageBucket || `${config.projectId}.firebasestorage.app`
                });
            }
        }

        firebaseAuthInstance = getAuth(firebaseAppInstance);
        try {
            await setPersistence(firebaseAuthInstance, browserLocalPersistence);
        } catch (_) {}
        return firebaseAuthInstance;
    } catch (err) {
        console.warn('Sincronización en la nube no disponible en este entorno:', err?.message || err);
        return null;
    }
}

// Iniciar sesión institucional exclusivamente mediante el backend local PIA (PBKDF2 + HMAC)
export async function loginWithInstitutionalCredentials(email, password) {
    const emailValidation = validateInstitutionalEmail(email);
    if (!emailValidation.valid) {
        throw new Error(emailValidation.error);
    }

    const cleanEmail = emailValidation.cleanEmail;
    const cleanPassword = password || '';

    if (!cleanPassword) {
        throw new Error('Debe ingresar su contraseña de acceso.');
    }

    let localLoginRes;
    try {
        localLoginRes = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: cleanEmail, password: cleanPassword })
        });
    } catch (_) {
        throw new Error('No se pudo conectar con el servidor institucional PIA para verificar sus credenciales.');
    }

    const localData = await localLoginRes.json().catch(() => ({}));

    if (!localLoginRes.ok) {
        throw new Error(localData.error || 'Contraseña o correo institucional incorrecto.');
    }

    if (!localData || !localData.token || !localData.user) {
        throw new Error('Respuesta de sesión inválida del servidor institucional PIA.');
    }

    localStorage.setItem('token', localData.token);
    sessionStorage.setItem('token', localData.token);
    localStorage.setItem('user', JSON.stringify(localData.user));
    sessionStorage.setItem('user', JSON.stringify(localData.user));

    return { token: localData.token, user: localData.user };
}

// Alias de compatibilidad para llamadas existentes en el panel administrativo
export const loginWithFirebase = loginWithInstitutionalCredentials;

// Gestión local de restablecimiento de contraseña (sin dependencia de Firebase Auth)
export async function sendFirebasePasswordReset(email) {
    const emailValidation = validateInstitutionalEmail(email);
    if (!emailValidation.valid) {
        throw new Error(emailValidation.error);
    }

    throw new Error(
        'La autenticación opera localmente (PBKDF2 + HMAC) sin envío de correos externos. ' +
        'Para restablecer o actualizar su contraseña, solicite el cambio a un administrador en el módulo "Gestión de Usuarios" (/admin/).'
    );
}

// Verificar validez del token local HMAC-SHA256 en el servidor PIA
export async function verifyToken(token) {
    if (!token) {
        throw new Error('Token no proporcionado.');
    }

    const res = await fetch(`${API_BASE}/auth/verify`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const authErr = new Error(err.error || 'Token inválido o expirado.');
        authErr.isAuthRejected = (res.status === 401 || res.status === 403);
        if (authErr.isAuthRejected) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            sessionStorage.removeItem('token');
            sessionStorage.removeItem('user');
        }
        throw authErr;
    }

    const data = await res.json();
    if (data.user) {
        localStorage.setItem('user', JSON.stringify(data.user));
        sessionStorage.setItem('user', JSON.stringify(data.user));
    }
    return data;
}

// Cierre de sesión y limpieza total de estado local
export async function logout(reason) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');

    if (reason) {
        sessionStorage.setItem('logout_reason', reason);
    }
    window.location.reload();
}

// Vincular cuenta Google institucional únicamente si un operador usa manualmente Sync Nube Firestore
export async function signInWithGooglePopup() {
    const auth = await initFirebaseAuth();
    if (!auth) {
        throw new Error('La sincronización en la nube no está configurada en este servidor.');
    }

    const { signInWithPopup, GoogleAuthProvider, signOut } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js');
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    const cred = await signInWithPopup(auth, provider);
    const user = cred?.user;
    const email = (user?.email || '').trim().toLowerCase();

    if (!user || !email) {
        await signOut(auth).catch(() => {});
        throw new Error('No se recibió un correo electrónico válido desde Google.');
    }

    if (!user.emailVerified) {
        await signOut(auth).catch(() => {});
        throw new Error('La cuenta de Google debe tener el correo verificado para sincronizar en la nube.');
    }

    if (!ALLOWED_CLOUD_SYNC_EMAILS.includes(email)) {
        await signOut(auth).catch(() => {});
        throw new Error(`La cuenta ${email} no pertenece a los operadores autorizados para sincronización en la nube (${ALLOWED_CLOUD_SYNC_EMAILS.join(', ')}).`);
    }

    return {
        uid: user.uid,
        email,
        displayName: user.displayName || email,
        emailVerified: true
    };
}

// Exponer en el objeto window para interoperabilidad
window.initFirebaseAuth = initFirebaseAuth;
window.loginWithFirebase = loginWithFirebase;
window.loginWithInstitutionalCredentials = loginWithInstitutionalCredentials;
window.signInWithGooglePopup = signInWithGooglePopup;
window.sendFirebasePasswordReset = sendFirebasePasswordReset;
window.verifyToken = verifyToken;
window.logout = logout;
window.getFirebaseConfig = getFirebaseConfig;
window.ALLOWED_ADMIN_EMAILS = ALLOWED_ADMIN_EMAILS;
window.ALLOWED_CLOUD_SYNC_EMAILS = ALLOWED_CLOUD_SYNC_EMAILS;
window.validateInstitutionalEmail = validateInstitutionalEmail;
window.INSTITUTIONAL_EMAIL_REGEX = INSTITUTIONAL_EMAIL_REGEX;