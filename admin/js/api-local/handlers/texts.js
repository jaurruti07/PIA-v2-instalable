// handlers/texts.js - Textos estáticos editables del portal y de cada módulo.
//   /api/admin/portal/texts            (GET, PUT, POST /reset)
//   /api/admin/module-texts/catalog    (GET)
//   /api/admin/module-texts/:module    (GET, PUT, POST /reset)
//
// Puerto de server.js. Solo se guardan los textos que difieren del original (overrides), un documento
// por clave en pia_site_texts (module_key + text_key). El catálogo (claves, límites y textos
// originales) vive en admin/js/catalogs/, copia de db/*Catalog.js.

import { COLLECTIONS, userCanManage, siteTextsToDocs, docsToSiteTexts } from '../../../../js/firebase/model.js';
import { ApiError, badRequest, forbidden, result, hashJson, cleanEtag } from '../http.js';
import { listAll, diffDocs, mutate } from '../store.js';
import {
    PORTAL_TEXT_SECTIONS, PORTAL_TEXT_CATALOG, PORTAL_TEXT_CATALOG_MAP,
    sanitizeAndValidatePortalText, normalizePortalTextsDoc
} from '../../catalogs/portalTextsCatalog.js';
import {
    TEXT_MODULES_ORDER, normalizeTextModuleKey, getModuleTextsDefinition,
    sanitizeAndValidateModuleText, normalizeModuleTextsDoc
} from '../../catalogs/moduleTextsCatalog.js';

const C = COLLECTIONS;

// Definición común: el portal y los módulos se tratan igual salvo el catálogo y los mensajes.
const PORTAL_DEF = {
    key: 'portal',
    isPortal: true,
    shortLabel: 'Portal Principal',
    sections: PORTAL_TEXT_SECTIONS,
    catalog: PORTAL_TEXT_CATALOG,
    catalogMap: PORTAL_TEXT_CATALOG_MAP,
    validate: (key, value) => sanitizeAndValidatePortalText(key, value),
    normalize: doc => normalizePortalTextsDoc(doc)
};

function moduleDef(moduleKey) {
    const def = getModuleTextsDefinition(moduleKey);
    return {
        ...def,
        isPortal: false,
        validate: (key, value) => sanitizeAndValidateModuleText(def.key, key, value),
        normalize: doc => normalizeModuleTextsDoc(def.key, doc)
    };
}

/** Módulo de textos desde la URL + permiso del operador (checkTextModuleAccess de server.js). */
function textModuleOf(user, rawKey) {
    const modKey = normalizeTextModuleKey(rawKey);
    if (!modKey) throw badRequest('Módulo de textos no reconocido.');
    if (!userCanManage(user, [modKey])) {
        throw forbidden(`No posee permisos asignados para gestionar los textos del módulo "${modKey}".`);
    }
    return moduleDef(modKey);
}

// ---------------------------------------------------------------------------
// Estado (lectura, ETag, escritura)
// ---------------------------------------------------------------------------

function stateFromDocs(def, docs) {
    const raw = docsToSiteTexts(docs)[def.key] || {};
    return def.normalize(raw);
}

const etagOf = doc => hashJson({ overrides: doc.overrides, updatedAt: doc.updatedAt, updatedBy: doc.updatedBy });

async function readState(def) {
    const docs = (await listAll(C.siteTexts)).filter(d => d.module_key === def.key);
    const doc = stateFromDocs(def, docs);
    return { docs, doc, etag: await etagOf(doc) };
}

/** 409 con el estado vigente (el panel lo usa para distinguir conflictos reales de claves distintas). */
async function assertTextsEtag(req, state) {
    const expected = cleanEtag(req.headers.get('if-match'));
    if (!expected || expected === '*' || expected === state.etag) return;
    throw new ApiError(409, 'Conflicto de concurrencia: El registro fue modificado por la otra persona operadora. Recargue los datos.', {
        code: 'CONCURRENCY_CONFLICT',
        currentEtag: `"${state.etag}"`,
        updatedAt: state.doc.updatedAt || null,
        updatedBy: state.doc.updatedBy || null,
        overrides: state.doc.overrides || {}
    });
}

async function writeState({ def, state, nextOverrides, user, audit }) {
    const normalized = def.normalize({
        overrides: nextOverrides,
        updatedAt: new Date().toISOString(),
        updatedBy: user.email || 'sistema'
    });
    const desired = siteTextsToDocs(def.key, normalized);
    const ops = diffDocs({ [C.siteTexts]: state.docs }, desired, [C.siteTexts]);
    const { publishPending } = await mutate({
        user,
        ops,
        bundles: ops.length ? [`texts_${def.key}`] : [],
        audit: { ...audit, module: def.key }
    });
    // Mismo estado que devolvería una lectura posterior (ETag consistente con GET).
    const doc = stateFromDocs(def, desired.map(d => d.data));
    return { doc, etag: await etagOf(doc), publishPending };
}

function buildAdminPayload(def, doc) {
    const sectionLabelMap = new Map(def.sections.map(s => [s.id, s.label]));
    const items = def.catalog.map(entry => {
        const currentValue = doc.texts[entry.key] ?? entry.defaultText;
        const isModified = Object.prototype.hasOwnProperty.call(doc.overrides, entry.key) && currentValue !== entry.defaultText;
        return {
            key: entry.key,
            section: entry.section,
            sectionLabel: sectionLabelMap.get(entry.section) || entry.section,
            label: entry.label,
            description: entry.description,
            defaultText: entry.defaultText,
            currentValue,
            isModified,
            maxLength: entry.maxLength,
            multiline: Boolean(entry.multiline)
        };
    });
    const payload = {
        sections: def.sections,
        items,
        texts: doc.texts,
        overrides: doc.overrides,
        stats: { total: items.length, modified: items.filter(i => i.isModified).length },
        updatedAt: doc.updatedAt,
        updatedBy: doc.updatedBy
    };
    if (def.isPortal) return payload;
    return {
        module: def.key,
        moduleMeta: {
            key: def.key,
            title: def.title,
            shortLabel: def.shortLabel,
            description: def.description,
            publicUrl: def.publicUrl,
            icon: def.icon
        },
        ...payload
    };
}

// ---------------------------------------------------------------------------
// Operaciones comunes
// ---------------------------------------------------------------------------

async function getTexts(def) {
    const { doc, etag } = await readState(def);
    return result({ success: true, etag: `"${etag}"`, ...buildAdminPayload(def, doc) }, { etag });
}

async function putTexts(def, ctx) {
    const rawUpdates = (await ctx.body())?.updates;
    if (!rawUpdates || typeof rawUpdates !== 'object' || Array.isArray(rawUpdates)) {
        throw badRequest('Debe enviar un objeto "updates" con los textos a actualizar.');
    }
    const updateEntries = Object.entries(rawUpdates);
    if (updateEntries.length === 0) throw badRequest('No se incluyeron textos para actualizar.');
    if (updateEntries.length > def.catalog.length) throw badRequest('La cantidad de claves enviadas excede el catálogo permitido.');

    const validated = {};
    const errors = [];
    for (const [key, val] of updateEntries) {
        const check = def.validate(key, val);
        if (!check.valid) errors.push(check.error);
        else validated[check.entry.key] = { value: check.value, entry: check.entry };
    }
    if (errors.length > 0) throw badRequest(errors.join(' '));

    const state = await readState(def);
    await assertTextsEtag(ctx.req, state);
    const nextOverrides = { ...state.doc.overrides };
    const changedKeys = [];
    for (const [key, info] of Object.entries(validated)) {
        const prevVal = state.doc.texts[key] ?? info.entry.defaultText;
        if (info.value === info.entry.defaultText) delete nextOverrides[key];
        else nextOverrides[key] = info.value;
        if (prevVal !== info.value) changedKeys.push(key);
    }

    const label = def.isPortal ? 'del portal' : `de '${def.shortLabel}'`;
    const details = changedKeys.length > 0
        ? `Textos estáticos ${label} actualizados (${changedKeys.length}): ${changedKeys.slice(0, 6).join(', ')}${changedKeys.length > 6 ? '...' : ''}`
        : `Guardado de textos estáticos ${label} (${updateEntries.length} elementos revisados)`;
    const w = await writeState({
        def, state, nextOverrides, user: ctx.user,
        audit: { action: 'ACTUALIZACIÓN', recordId: changedKeys.length === 1 ? changedKeys[0] : 'batch_texts', details }
    });
    return result({
        success: true,
        etag: `"${w.etag}"`,
        changedCount: changedKeys.length,
        ...buildAdminPayload(def, w.doc)
    }, { etag: w.etag, publishPending: w.publishPending });
}

async function resetTexts(def, ctx) {
    const body = (await ctx.body()) || {};
    const scope = body.scope;
    const key = typeof body.key === 'string' ? body.key.trim() : '';
    const section = typeof body.section === 'string' ? body.section.trim() : '';
    if (!['key', 'section', 'all'].includes(scope)) {
        throw badRequest('El parámetro "scope" debe ser "key", "section" o "all".');
    }
    if (scope === 'key' && !def.catalogMap.has(key)) {
        throw badRequest(def.isPortal
            ? 'La clave indicada no existe en el catálogo de textos del portal.'
            : `La clave indicada no existe en el catálogo de "${def.shortLabel}".`);
    }
    if (scope === 'section' && !def.sections.some(s => s.id === section)) {
        throw badRequest(def.isPortal
            ? 'La sección indicada no existe en el catálogo.'
            : 'La sección indicada no existe en el catálogo del módulo.');
    }

    const state = await readState(def);
    await assertTextsEtag(ctx.req, state);
    let nextOverrides = { ...state.doc.overrides };
    if (scope === 'all') nextOverrides = {};
    else if (scope === 'key') delete nextOverrides[key];
    else for (const entry of def.catalog) if (entry.section === section) delete nextOverrides[entry.key];

    let detailTarget;
    if (def.isPortal) {
        detailTarget = scope === 'all' ? 'todos los textos del portal' : scope === 'section' ? `sección '${section}'` : `clave '${key}'`;
    } else {
        detailTarget = scope === 'all'
            ? `todos los textos de '${def.shortLabel}'`
            : scope === 'section' ? `sección '${section}' de '${def.shortLabel}'` : `clave '${key}' de '${def.shortLabel}'`;
    }
    const w = await writeState({
        def, state, nextOverrides, user: ctx.user,
        audit: {
            action: 'RESTAURACIÓN',
            recordId: scope === 'key' ? key : (scope === 'section' ? section : 'all'),
            details: def.isPortal
                ? `Textos estáticos del portal restaurados a valores originales (${detailTarget})`
                : `Textos estáticos restaurados a valores originales (${detailTarget})`
        }
    });
    return result({ success: true, etag: `"${w.etag}"`, ...buildAdminPayload(def, w.doc) }, { etag: w.etag, publishPending: w.publishPending });
}

// ---------------------------------------------------------------------------
// Manejadores: portal
// ---------------------------------------------------------------------------

export const getPortal = () => getTexts(PORTAL_DEF);
export const putPortal = ctx => putTexts(PORTAL_DEF, ctx);
export const resetPortal = ctx => resetTexts(PORTAL_DEF, ctx);

// ---------------------------------------------------------------------------
// Manejadores: módulos (directorio, tableros, canales, riesgo)
// ---------------------------------------------------------------------------

/** Resumen de los módulos con textos que el operador puede administrar (una sola lectura). */
export async function getModuleCatalog({ user }) {
    const all = (await listAll(C.siteTexts)).filter(d => d.module_key !== 'portal');
    const modules = [];
    for (const key of TEXT_MODULES_ORDER) {
        if (!userCanManage(user, [key])) continue;
        const def = moduleDef(key);
        const doc = stateFromDocs(def, all.filter(d => d.module_key === key));
        modules.push({
            key: def.key,
            title: def.title,
            shortLabel: def.shortLabel,
            description: def.description,
            publicUrl: def.publicUrl,
            icon: def.icon,
            stats: { total: def.catalog.length, modified: Object.keys(doc.overrides).length },
            updatedAt: doc.updatedAt,
            updatedBy: doc.updatedBy
        });
    }
    return result({ success: true, modules });
}

export const getModule = ({ params, user }) => getTexts(textModuleOf(user, params.module));
export const putModule = ctx => putTexts(textModuleOf(ctx.user, ctx.params.module), ctx);
export const resetModule = ctx => resetTexts(textModuleOf(ctx.user, ctx.params.module), ctx);
