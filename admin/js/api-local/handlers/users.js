// handlers/users.js - Usuarios del panel (/api/users, /api/admin/users[...]).
//
// Sin servidor no hay Admin SDK: la lista de usuarios es la colección pia_users_roles (uno por uid).
// - Crear: la cuenta de acceso se crea con una instancia secundaria de Firebase Auth (así la sesión
//   del administrador no cambia) y después se escribe el documento de roles.
// - Restablecer contraseña: correo de restablecimiento de Firebase (el administrador no fija contraseñas ajenas).
// - Eliminar: borra el documento de roles (pierde todo acceso). La cuenta de Firebase Authentication
//   solo se puede borrar desde la consola de Firebase.

import {
    auth, usingEmulators, initializeApp, deleteApp, getAuth, connectAuthEmulator,
    createUserWithEmailAndPassword, signOut, sendPasswordResetEmail
} from '../../../../js/firebase/app.js';
import { firebaseConfig, emulatorPorts } from '../../../../js/firebase/config.js';
import { COLLECTIONS, MODULE_KEYS, userRoleToDoc, userRoleDocToJson } from '../../../../js/firebase/model.js';
import { ApiError, badRequest, notFound, result } from '../http.js';
import { listAll, mutate } from '../store.js';
import { validateEmailFormat, authErrorMessage, refreshSessionUser } from '../../auth.js';

const AUTH_NOTE = 'La cuenta de acceso de Firebase Authentication sigue existiendo; para borrarla definitivamente use la consola de Firebase (Authentication > Usuarios).';

async function readUsers() {
    const docs = await listAll(COLLECTIONS.usersRoles);
    return docs.map(d => ({ doc: d, json: userRoleDocToJson(d) }))
        .sort((a, b) => a.json.operatorIndex - b.json.operatorIndex);
}

function toApiUser(json) {
    return {
        id: json.uid, uid: json.uid, email: json.email, upn: json.email, displayName: json.displayName,
        role: json.role, modules: json.modules, status: json.status, operatorIndex: json.operatorIndex,
        updatedAt: json.updatedAt
    };
}

async function findByEmail(email) {
    const clean = String(email || '').trim().toLowerCase();
    const users = await readUsers();
    const found = users.find(u => u.json.email === clean);
    if (!found) throw notFound(`No existe un usuario del panel con el correo ${clean}.`);
    return { found, users };
}

function cleanModules(list) {
    return (Array.isArray(list) ? list : []).filter(m => MODULE_KEYS.includes(m));
}

async function writeRole(ctx, uid, json, audit) {
    const d = userRoleToDoc(uid, { ...json, updatedAt: new Date().toISOString() });
    await mutate({ user: ctx.user, ops: [{ type: 'set', ...d }], audit: { module: 'users', target: 'pia_users_roles (FIREBASE)', recordId: json.email, ...audit } });
    if (uid === ctx.user.uid) await refreshSessionUser().catch(() => {});
    return toApiUser(userRoleDocToJson(d.data));
}

// ---------------------------------------------------------------------------

export async function list() {
    const users = await readUsers();
    return result({
        model: 'firebase_auth',
        authorizedCount: users.filter(u => u.json.status === 'active').length,
        users: users.map(u => toApiUser(u.json))
    });
}

export async function status() {
    const users = await readUsers();
    return result({
        model: 'firebase_auth',
        configuredCount: users.length,
        slots: users.map((u, i) => ({ slot: i + 1, configured: true, ...toApiUser(u.json), source: 'pia_users_roles' })),
        security: {
            authProvider: 'Firebase Authentication (correo y contraseña)',
            projectId: firebaseConfig.projectId,
            concurrencyControl: 'ETag SHA-256 por módulo (If-Match)',
            immutableUidAudit: 'Bitácora pia_audit_logs (solo creación)'
        }
    });
}

export async function create(ctx) {
    const body = await ctx.body();
    const check = validateEmailFormat(body.email);
    if (!check.valid) throw badRequest(check.error);
    const email = check.cleanEmail;
    const displayName = String(body.displayName || '').trim().slice(0, 200);
    if (!displayName) throw badRequest('Debe indicar el nombre completo o la dependencia del usuario.');
    const password = String(body.password || '');
    if (password.length < 6) throw badRequest('La contraseña inicial debe tener al menos 6 caracteres.');
    const role = body.role === 'admin' ? 'admin' : 'data_operator';
    const modules = cleanModules(body.modules ?? body.permissions);

    const users = await readUsers();
    if (users.some(u => u.json.email === email)) throw new ApiError(409, `El usuario ${email} ya existe en el panel.`);

    // Instancia secundaria: crear la cuenta no cambia la sesión del administrador.
    const secondary = initializeApp(firebaseConfig, `secundaria-${Date.now()}`);
    let uid;
    try {
        const secondaryAuth = getAuth(secondary);
        if (usingEmulators) connectAuthEmulator(secondaryAuth, `http://127.0.0.1:${emulatorPorts.auth}`, { disableWarnings: true });
        const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
        uid = cred.user.uid;
        await signOut(secondaryAuth).catch(() => {});
    } catch (err) {
        if (err?.code === 'auth/email-already-in-use') {
            throw new ApiError(409, `Ya existe una cuenta de acceso con ${email} en Firebase Authentication (quizás fue eliminada antes del panel). Bórrela en la consola de Firebase y vuelva a crearla, o pida a soporte que restaure su documento de roles.`);
        }
        throw badRequest(authErrorMessage(err));
    } finally {
        await deleteApp(secondary).catch(() => {});
    }

    const operatorIndex = users.reduce((max, u) => Math.max(max, u.json.operatorIndex), 0) + 1;
    const user = await writeRole(ctx, uid, { email, displayName, role, modules, status: 'active', operatorIndex }, {
        action: 'CREACIÓN DE USUARIO',
        details: `Usuario ${email} creado con rol ${role} y módulos: ${modules.length ? modules.join(', ') : 'todos'}`
    });
    return result({ success: true, message: `Usuario ${email} creado correctamente.`, user }, { status: 201 });
}

export async function setPermissions(ctx) {
    const { modules } = await ctx.body();
    if (!Array.isArray(modules)) throw badRequest('Debe enviar el arreglo "modules".');
    const { found } = await findByEmail(ctx.params.email);
    const clean = cleanModules(modules);
    const user = await writeRole(ctx, found.json.uid, { ...found.json, modules: clean }, {
        action: 'ACTUALIZACIÓN DE PERMISOS', details: `Módulos de ${found.json.email}: ${clean.length ? clean.join(', ') : 'todos'}`
    });
    return result({ success: true, message: 'Permisos actualizados.', user });
}

export async function setRole(ctx) {
    const { role } = await ctx.body();
    if (!['admin', 'data_operator'].includes(role)) throw badRequest('Rol inválido. Use "admin" o "data_operator".');
    const { found } = await findByEmail(ctx.params.email);
    if (found.json.uid === ctx.user.uid && role !== 'admin') throw badRequest('No puede quitarse a sí mismo el rol de administrador.');
    const user = await writeRole(ctx, found.json.uid, { ...found.json, role }, {
        action: 'ACTUALIZACIÓN DE ROL', details: `Rol de ${found.json.email}: ${role}`
    });
    return result({ success: true, message: 'Rol actualizado.', user });
}

export async function setStatus(ctx) {
    const { status } = await ctx.body();
    if (!['active', 'inactive'].includes(status)) throw badRequest('Estado inválido. Use "active" o "inactive".');
    const { found } = await findByEmail(ctx.params.email);
    if (found.json.uid === ctx.user.uid && status !== 'active') throw badRequest('No puede desactivar su propia cuenta.');
    const user = await writeRole(ctx, found.json.uid, { ...found.json, status }, {
        action: status === 'active' ? 'ACTIVACIÓN DE USUARIO' : 'DESACTIVACIÓN DE USUARIO',
        details: `Usuario ${found.json.email} ${status === 'active' ? 'activado' : 'desactivado'}`
    });
    return result({ success: true, message: status === 'active' ? 'Usuario activado.' : 'Usuario desactivado: ya no puede entrar al panel.', user });
}

export async function resetPassword(ctx) {
    const { found } = await findByEmail(ctx.params.email);
    try {
        await sendPasswordResetEmail(auth, found.json.email);
    } catch (err) {
        throw badRequest(authErrorMessage(err));
    }
    await mutate({
        user: ctx.user,
        audit: { action: 'RESTABLECIMIENTO DE CONTRASEÑA', module: 'users', recordId: found.json.email, details: `Correo de restablecimiento enviado a ${found.json.email}` }
    });
    return result({ success: true, message: `Se envió un correo de restablecimiento de contraseña a ${found.json.email}.` });
}

export async function remove(ctx) {
    const { found } = await findByEmail(ctx.params.email);
    if (found.json.uid === ctx.user.uid) throw badRequest('No puede eliminar su propia cuenta.');
    await mutate({
        user: ctx.user,
        ops: [{ type: 'delete', collection: COLLECTIONS.usersRoles, id: found.json.uid }],
        audit: { action: 'ELIMINACIÓN DE USUARIO', module: 'users', recordId: found.json.email, details: `Usuario ${found.json.email} eliminado del panel. ${AUTH_NOTE}` }
    });
    return result({ success: true, message: `Usuario ${found.json.email} eliminado del panel. ${AUTH_NOTE}` });
}
