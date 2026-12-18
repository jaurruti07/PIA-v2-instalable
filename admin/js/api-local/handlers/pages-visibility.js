// handlers/pages-visibility.js - Visibilidad de las páginas del portal.
// GET /api/pages/visibility (público, desde el paquete), GET/PUT /api/admin/pages/visibility.

import { COLLECTIONS, PAGE_KEYS, pagesVisibilityToDocs, docsToPagesVisibility } from '../../../../js/firebase/model.js';
import { getBundle } from '../../../../js/firebase/app.js';
import { badRequest, result, hasOwn } from '../http.js';
import { listAll, diffDocs, mutate } from '../store.js';

// Catálogo de páginas configurables (igual que PORTAL_PAGES_CATALOG de server.js).
export const PORTAL_PAGES_CATALOG = [
    { key: 'directorio', title: 'Directorio Acceso al Ejecutivo', path: '/directorio/', section: 'Accede', icon: 'fas fa-folder-open', description: 'Directorio oficial de Unidades de Acceso a la Información Pública del Organismo Ejecutivo.', adminModule: 'directorio', defaultVisible: true },
    { key: 'vehiculos', title: 'Transparencia Vehicular', path: '/vehiculos/', section: 'Accede', icon: 'fas fa-car-side', description: 'Consulta ciudadana del parque vehicular oficial y criterios institucionales de cumplimiento.', adminModule: 'vehiculos', defaultVisible: false },
    { key: 'tableros', title: 'Tu Gobierno en Números', path: '/gobierno_en_numeros/', section: 'Explora', icon: 'fas fa-chart-line', description: 'Tableros de rendición de cuentas, gestión y ejecución pública por institución y dependencia.', adminModule: 'tableros', defaultVisible: true },
    { key: 'riesgo', title: 'Riesgo en la Mira', path: '/riesgo/', section: 'Explora', icon: 'fas fa-binoculars', description: 'Monitoreo y semaforización del cumplimiento en Gestión de Riesgos de Corrupción (GRC).', adminModule: 'riesgo', defaultVisible: true },
    { key: 'canales', title: 'Canales por la Integridad', path: '/canales-por-la-integridad/', section: 'Reporta', icon: 'fas fa-bullhorn', description: 'Directorio interactivo de canales oficiales de denuncia administrativa del Organismo Ejecutivo.', adminModule: 'canales', defaultVisible: true }
];

async function readConfig() {
    const docs = await listAll(COLLECTIONS.pagesVisibility);
    return { docs, cfg: docsToPagesVisibility(docs) };
}

export async function getPublic() {
    const bundle = await getBundle('pages_visibility').catch(() => null);
    const pages = Object.fromEntries(PORTAL_PAGES_CATALOG.map(p => [p.key, p.defaultVisible]));
    Object.assign(pages, bundle?.pages || {});
    return result({ success: true, pages, updatedAt: bundle?.updatedAt || null });
}

export async function getAdmin() {
    const { cfg } = await readConfig();
    return result({ success: true, pages: cfg.pages, catalog: PORTAL_PAGES_CATALOG, updatedAt: cfg.updatedAt || null, updatedBy: cfg.updatedBy || null });
}

export async function update(ctx) {
    const body = await ctx.body();
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('Formato de solicitud inválido para visibilidad de páginas.');
    let patch;
    if (hasOwn(body, 'key') && hasOwn(body, 'visible')) patch = { [String(body.key || '').trim()]: body.visible };
    else if (body.pages && typeof body.pages === 'object' && !Array.isArray(body.pages)) patch = body.pages;
    else patch = body;

    const keys = Object.keys(patch || {});
    if (keys.length === 0) throw badRequest('Debe indicar al menos una página para actualizar su visibilidad.');
    for (const key of keys) {
        if (!PAGE_KEYS.includes(key)) throw badRequest(`La página "${key}" no pertenece al catálogo configurable del portal.`);
        if (typeof patch[key] !== 'boolean') throw badRequest(`El valor de visibilidad para "${key}" debe ser estrictamente booleano.`);
    }

    const { docs, cfg } = await readConfig();
    const changed = keys.filter(k => cfg.pages[k] !== patch[k])
        .map(k => `${PORTAL_PAGES_CATALOG.find(p => p.key === k)?.title || k}: ${patch[k] ? 'Visible' : 'Oculta'}`);
    const next = {
        pages: { ...cfg.pages, ...patch },
        updatedAt: new Date().toISOString(),
        updatedBy: ctx.user.email
    };
    // Solo se reescriben los documentos de las páginas indicadas (los demás conservan su fecha).
    const desired = pagesVisibilityToDocs(next).filter(d => keys.includes(d.data.page_key));
    const current = { [COLLECTIONS.pagesVisibility]: docs.filter(d => keys.includes(d.page_key)) };
    const ops = diffDocs(current, desired, [COLLECTIONS.pagesVisibility]);
    const { publishPending } = await mutate({
        user: ctx.user, ops, bundles: ['pages_visibility'],
        audit: {
            action: 'ACTUALIZACIÓN', module: 'portal', target: 'pages_visibility (FIREBASE)', recordId: keys.join(','),
            details: changed.length ? `Visibilidad de páginas actualizada (${changed.join(' | ')})` : 'Visibilidad de páginas confirmada sin cambios de estado'
        }
    });
    const { cfg: saved } = await readConfig();
    return result({ success: true, pages: saved.pages, catalog: PORTAL_PAGES_CATALOG, updatedAt: saved.updatedAt, updatedBy: saved.updatedBy }, { publishPending });
}
