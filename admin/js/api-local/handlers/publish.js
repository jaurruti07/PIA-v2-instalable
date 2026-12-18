// handlers/publish.js - Republicación de paquetes públicos y exportación JSON.
//
// POST /api/admin/publish { keys?: string[] }  sin claves = todos (solo administradores);
//   con claves = reintento de los paquetes que quedaron pendientes (cada clave exige su permiso).
// GET /api/admin/export-all  descarga los conjuntos JSON que el usuario puede leer.

import { BUNDLE_KEYS, BUNDLE_MODULES, COLLECTIONS, userCanManage, docsToDatasets } from '../../../../js/firebase/model.js';
import { badRequest, forbidden, result } from '../http.js';
import { publishBundles, publishAll, loadCollections, getPublishPending } from '../store.js';

export async function republish(ctx) {
    const body = await ctx.body();
    const keys = Array.isArray(body.keys) ? body.keys : null;
    if (!keys) {
        if (ctx.user.role !== 'admin') throw forbidden('Solo un administrador puede republicar todos los datos públicos.');
        await publishAll(ctx.user);
        return result({ success: true, published: [...BUNDLE_KEYS], pending: getPublishPending() });
    }
    const unknown = keys.filter(k => !BUNDLE_KEYS.includes(k));
    if (unknown.length) throw badRequest(`Paquetes desconocidos: ${unknown.join(', ')}`);
    const allowed = keys.filter(k => userCanManage(ctx.user, BUNDLE_MODULES[k]));
    await publishBundles(allowed);
    return result({ success: true, published: allowed, pending: getPublishPending() });
}

// Conjunto -> [colecciones, módulos que lo pueden leer]
const EXPORT_SETS = {
    canales: [[COLLECTIONS.canales], ['canales']],
    directorio: [[COLLECTIONS.directorio, COLLECTIONS.directorioEnlaces], ['directorio']],
    tableros: [[COLLECTIONS.tableros], ['tableros']],
    riesgo: [[COLLECTIONS.riesgoCiclos, COLLECTIONS.riesgoInstituciones, COLLECTIONS.riesgoFrecuentes], ['riesgo']],
    vehiculos: [[COLLECTIONS.vehiculosInstituciones, COLLECTIONS.vehiculosCriterios, COLLECTIONS.vehiculosDocumentos, COLLECTIONS.vehiculos], ['vehiculos']],
    portal: [[COLLECTIONS.portalMetricas], ['portal']],
    pagesVisibility: [[COLLECTIONS.pagesVisibility], ['portal', 'page-visibility']],
    canalesSettings: [[COLLECTIONS.canalesConfig], ['canales']],
    uiConfig: [[COLLECTIONS.uiKpis, COLLECTIONS.uiBackgrounds, COLLECTIONS.uiSectionImages], null],
    texts: [[COLLECTIONS.siteTexts], null],
    multilingual: [[COLLECTIONS.multilingualGuide], ['guide', 'multilingual-guide', 'portal', 'canales']]
};

export async function exportAll({ user }) {
    const sets = Object.entries(EXPORT_SETS).filter(([, [, mods]]) => !mods || userCanManage(user, mods));
    const byCollection = await loadCollections(sets.flatMap(([, [cols]]) => cols));
    const ds = docsToDatasets(byCollection);
    const out = { exportedAt: new Date().toISOString(), exportedBy: user.email };
    for (const [name] of sets) out[name] = ds[name];
    return result(out);
}
