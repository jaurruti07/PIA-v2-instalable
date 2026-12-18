// router.js - Enrutador del adaptador de API local (rama Firebase).
//
// Recibe los Request que install.js intercepta (/api/...), los asigna a un manejador de handlers/
// y devuelve Response reales con cuerpo JSON, código de estado y cabeceras
// (ETag, X-PIA-Storage-Source: firebase). Las rutas que la versión Firebase no ofrece
// responden 501 { error: 'No disponible en la versión Firebase' }.

import { getSessionUser } from '../auth.js';
import { userCanManage } from '../../../js/firebase/model.js';
import { ApiError, toResponse } from './http.js';
import * as modules from './handlers/modules.js';
import * as vehiculos from './handlers/vehiculos.js';
import * as dashboard from './handlers/dashboard.js';
import * as pages from './handlers/pages-visibility.js';
import * as canalesConfig from './handlers/canales-config.js';
import * as portal from './handlers/portal-metricas.js';
import * as users from './handlers/users.js';
import * as publish from './handlers/publish.js';
import * as uiConfig from './handlers/ui-config.js';
import * as texts from './handlers/texts.js';
import * as multilingual from './handlers/multilingual.js';

export const NOT_AVAILABLE = 'No disponible en la versión Firebase';

// Reglas de acceso (el panel oculta lo que no corresponde; las reglas de Firestore son la barrera real).
const any = () => true;
const can = (...keys) => user => userCanManage(user, keys);
const admin = user => user?.role === 'admin';

/** [método, patrón, manejador, acceso, público?] — el primer patrón que coincide gana. */
const ROUTES = [
    // Estado y tablero
    ['GET', '/api/modules', dashboard.getModules, any],
    ['GET', '/api/dashboard/stats', dashboard.getStats, any],
    ['GET', '/api/dashboard/audit', dashboard.getRecentAudit, any],
    ['GET', '/api/audit', dashboard.getAudit, can('audit')],

    // Usuarios y roles (solo administradores: las reglas lo exigen)
    ['GET', '/api/users', users.list, admin],
    ['GET', '/api/admin/operators-status', users.status, admin],
    ['POST', '/api/admin/users', users.create, admin],
    ['PUT', '/api/admin/users/:email/permissions', users.setPermissions, admin],
    ['PUT', '/api/admin/users/:email/role', users.setRole, admin],
    ['PUT', '/api/admin/users/:email/status', users.setStatus, admin],
    ['PUT', '/api/admin/users/:email/password', users.resetPassword, admin],
    ['DELETE', '/api/admin/users/:email', users.remove, admin],

    // Visibilidad de páginas
    ['GET', '/api/pages/visibility', pages.getPublic, any, true],
    ['GET', '/api/admin/pages/visibility', pages.getAdmin, can('portal', 'page-visibility')],
    ['PUT', '/api/admin/pages/visibility', pages.update, can('portal', 'page-visibility')],

    // Configuración de Canales
    ['GET', '/api/admin/canales/config', canalesConfig.get, can('canales')],
    ['PUT', '/api/admin/canales/config', canalesConfig.update, can('canales')],

    // Métricas del portal
    ['GET', '/api/admin/portal/metricas', portal.list, can('portal')],
    ['POST', '/api/admin/portal/metricas', portal.create, can('portal')],
    ['PUT', '/api/admin/portal/metricas/reorder', portal.reorder, can('portal')],
    ['PUT', '/api/admin/portal/metricas/:id', portal.update, can('portal')],
    ['DELETE', '/api/admin/portal/metricas/:id', portal.remove, can('portal')],

    // Textos del portal y de los módulos
    ['GET', '/api/admin/portal/texts', texts.getPortal, can('portal')],
    ['PUT', '/api/admin/portal/texts', texts.putPortal, can('portal')],
    ['POST', '/api/admin/portal/texts/reset', texts.resetPortal, can('portal')],
    ['GET', '/api/admin/module-texts/catalog', texts.getModuleCatalog, any],
    ['GET', '/api/admin/module-texts/:module', texts.getModule, any],
    ['PUT', '/api/admin/module-texts/:module', texts.putModule, any],
    ['POST', '/api/admin/module-texts/:module/reset', texts.resetModule, any],

    // Guía multilingüe
    ['GET', '/api/admin/multilingual-guide', multilingual.get, can('guide', 'multilingual-guide', 'portal', 'canales')],
    ['PUT', '/api/admin/multilingual-guide', multilingual.put, can('guide', 'multilingual-guide', 'portal', 'canales')],
    ['POST', '/api/admin/multilingual-guide/reset', multilingual.reset, can('guide', 'multilingual-guide', 'portal', 'canales')],

    // KPIs, fondos e imágenes de sección por módulo (la subida de archivos no existe en Firebase)
    ['GET', '/api/admin/ui/backgrounds/gallery', null, any],
    ['POST', '/api/admin/ui/backgrounds/upload', null, any],
    ['DELETE', '/api/admin/ui/backgrounds/upload/:fname', null, any],
    ['PUT', '/api/admin/ui/portal/section-images', uiConfig.putSectionImages, can('portal')],
    ['GET', '/api/admin/ui/:module', uiConfig.get, any],
    ['POST', '/api/admin/ui/:module/kpis', uiConfig.createKpi, any],
    ['PUT', '/api/admin/ui/:module/kpis/reorder', uiConfig.reorderKpis, any],
    ['PUT', '/api/admin/ui/:module/kpis/:id', uiConfig.updateKpi, any],
    ['DELETE', '/api/admin/ui/:module/kpis/:id', uiConfig.deleteKpi, any],
    ['POST', '/api/admin/ui/:module/backgrounds', uiConfig.createBackground, any],
    ['PUT', '/api/admin/ui/:module/backgrounds/reorder', uiConfig.reorderBackgrounds, any],
    ['PUT', '/api/admin/ui/:module/backgrounds/:id', uiConfig.updateBackground, any],
    ['DELETE', '/api/admin/ui/:module/backgrounds/:id', uiConfig.deleteBackground, any],
    ['POST', '/api/admin/ui/:module/reset-defaults', uiConfig.resetDefaults, any],

    // Publicación y exportación
    ['POST', '/api/admin/publish', publish.republish, any],
    ['GET', '/api/admin/export-all', publish.exportAll, any],

    // Vehículos (id = placa canónica)
    ['GET', '/api/vehiculos', vehiculos.list, can('vehiculos')],
    ['GET', '/api/vehiculos/:id', vehiculos.getOne, can('vehiculos')],
    ['POST', '/api/vehiculos', vehiculos.create, can('vehiculos')],
    ['PUT', '/api/vehiculos/:id', vehiculos.update, can('vehiculos')],
    ['DELETE', '/api/vehiculos/:id', vehiculos.remove, can('vehiculos')],

    // CRUD genérico: canales, directorio, tableros, riesgo, vehiculos_instituciones
    ['GET', '/api/:module', modules.list, modules.access],
    ['GET', '/api/:module/:id', modules.getOne, modules.access],
    ['POST', '/api/:module', modules.create, modules.access],
    ['PUT', '/api/:module/:id', modules.update, modules.access],
    ['DELETE', '/api/:module/:id', modules.remove, modules.access]
];

function compile(pattern) {
    const names = [];
    const re = new RegExp('^' + pattern.replace(/:([a-zA-Z]+)/g, (_, n) => { names.push(n); return '([^/]+)'; }) + '/?$');
    return { re, names };
}

const COMPILED = ROUTES.map(([method, pattern, handler, access, isPublic]) => ({ method, handler, access, isPublic, ...compile(pattern) }));

function match(method, path) {
    for (const r of COMPILED) {
        if (r.method !== method) continue;
        const m = path.match(r.re);
        if (!m) continue;
        const params = {};
        r.names.forEach((n, i) => { params[n] = decodeURIComponent(m[i + 1]); });
        return { route: r, params };
    }
    return null;
}

function firestoreErrorToApi(err) {
    const code = err?.code || '';
    if (code === 'permission-denied') {
        return new ApiError(403, 'Las reglas de seguridad de Firestore rechazaron la operación: su cuenta no tiene permiso sobre este módulo o los datos no tienen el formato permitido.');
    }
    if (code === 'unavailable' || code === 'deadline-exceeded') {
        return new ApiError(503, 'No hay conexión con Firestore. Revise su conexión a internet e intente de nuevo.');
    }
    if (code === 'resource-exhausted') {
        return new ApiError(429, 'Se alcanzó la cuota diaria de Firestore. Intente de nuevo más tarde.');
    }
    return null;
}

/** Punto de entrada: Request -> Response. */
export async function handleRequest(req) {
    const url = new URL(req.url);
    const method = req.method.toUpperCase();
    try {
        const found = match(method, url.pathname);
        if (!found || !found.route.handler) throw new ApiError(501, NOT_AVAILABLE);
        const { route, params } = found;

        const user = await getSessionUser();
        if (!route.isPublic && !user) throw new ApiError(401, 'Sesión no válida o expirada. Inicie sesión nuevamente.');
        if (!route.isPublic && !route.access(user, params)) {
            throw new ApiError(403, 'No posee permisos asignados para este módulo.');
        }

        let bodyCache;
        const ctx = {
            req, method, params, user,
            query: url.searchParams,
            body: async () => {
                if (bodyCache === undefined) {
                    const text = await req.text();
                    try { bodyCache = text ? JSON.parse(text) : {}; } catch { throw new ApiError(400, 'El cuerpo de la solicitud no es JSON válido.'); }
                }
                return bodyCache;
            }
        };
        const out = await route.handler(ctx);
        if (out.publishPending?.length) {
            out.headers = { ...(out.headers || {}), 'X-PIA-Publish-Pending': out.publishPending.join(',') };
        }
        return toResponse(out);
    } catch (err) {
        const apiErr = err instanceof ApiError ? err : firestoreErrorToApi(err);
        if (apiErr) return toResponse({ body: apiErr.body, status: apiErr.status });
        console.error('[PIA API local]', method, url.pathname, err);
        return toResponse({ body: { error: err?.message || 'Error interno del adaptador local.' }, status: 500 });
    }
}
