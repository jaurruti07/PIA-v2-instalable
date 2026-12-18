// handlers/multilingual.js - /api/admin/multilingual-guide (GET, PUT, POST /reset)
//
// Puerto de server.js. La guía vive en pia_multilingual_guide con un documento por sección e idioma
// (portal, canales, i18n). Cada guardado reescribe solo los documentos de la sección editada.
// El catálogo, la validación y los valores originales están en admin/js/catalogs/multilingualGuideCatalog.js.

import { COLLECTIONS, multilingualToDocs, docsToMultilingual } from '../../../../js/firebase/model.js';
import { ApiError, badRequest, result, hashJson, cleanEtag } from '../http.js';
import { listAll, diffDocs, mutate } from '../store.js';
import {
    MULTILINGUAL_SECTIONS, PORTAL_LANG_ORDER, CANALES_LANG_ORDER,
    DEFAULT_PORTAL_MULTILINGUAL, DEFAULT_CANALES_MULTILINGUAL, DEFAULT_I18N_DICTIONARY,
    normalizeMultilingualDoc, validateMultilingualSectionPayload, mergeSectionIntoCurrent,
    buildAdminMultilingualPayload
} from '../../catalogs/multilingualGuideCatalog.js';

const C = COLLECTIONS;
const BUNDLES = ['multilingual'];

const maxBy = (docs, field) => docs.reduce((best, d) => (String(d[field] || '') > String(best?.[field] || '') ? d : best), null);

/** Documentos -> documento normalizado { portal, canales, i18n, updatedAt, updatedBy, sectionUpdatedAt }. */
function stateFromDocs(docs) {
    const latest = maxBy(docs, 'updated_at_iso');
    const sectionUpdatedAt = {};
    for (const sec of MULTILINGUAL_SECTIONS) {
        sectionUpdatedAt[sec] = maxBy(docs.filter(d => d.section_key === sec), 'updated_at_iso')?.updated_at_iso || null;
    }
    return normalizeMultilingualDoc({
        ...docsToMultilingual(docs),
        updatedAt: latest?.updated_at_iso || null,
        updatedBy: latest?.updated_by || null,
        sectionUpdatedAt
    });
}

async function readState() {
    const docs = await listAll(C.multilingualGuide);
    const doc = stateFromDocs(docs);
    return { docs, doc, etag: await hashJson(doc) };
}

async function assertGuideEtag(req, state) {
    const expected = cleanEtag(req.headers.get('if-match'));
    if (!expected || expected === '*' || expected === state.etag) return;
    throw new ApiError(409, 'Conflicto de concurrencia: El registro fue modificado por la otra persona operadora. Recargue los datos.', {
        code: 'CONCURRENCY_CONFLICT',
        currentEtag: `"${state.etag}"`,
        updatedAt: state.doc.updatedAt || null,
        updatedBy: state.doc.updatedBy || null
    });
}

/** Guarda una sección completa y devuelve el estado resultante (igual al de una lectura posterior). */
async function writeSection({ state, section, sectionData, user, audit }) {
    const nowIso = new Date().toISOString();
    const desired = multilingualToDocs({
        [section]: sectionData,
        updatedBy: user.email || 'sistema',
        updatedAt: nowIso,
        sectionUpdatedAt: { [section]: nowIso }
    });
    const current = state.docs.filter(d => d.section_key === section);
    const ops = diffDocs({ [C.multilingualGuide]: current }, desired, [C.multilingualGuide]);
    const { publishPending } = await mutate({ user, ops, bundles: ops.length ? BUNDLES : [], audit });
    const after = [...state.docs.filter(d => d.section_key !== section), ...desired.map(d => d.data)];
    const doc = stateFromDocs(after);
    return { doc, etag: await hashJson(doc), publishPending };
}

export async function get() {
    const { doc, etag } = await readState();
    return result({ success: true, etag: `"${etag}"`, ...buildAdminMultilingualPayload(doc) }, { etag });
}

export async function put(ctx) {
    const { section, data } = (await ctx.body()) || {};
    const check = validateMultilingualSectionPayload(section, data);
    if (!check.valid) throw badRequest(check.error);

    const state = await readState();
    await assertGuideEtag(ctx.req, state);
    const merged = mergeSectionIntoCurrent(section, state.doc[section], data);
    const touchedLangs = Object.keys(data).join(', ');
    const w = await writeSection({
        state, section, sectionData: merged, user: ctx.user,
        audit: {
            action: 'ACTUALIZACIÓN',
            module: 'multilingual-guide',
            target: `pia_multilingual_guide (${section})`,
            recordId: section,
            details: `Guía Multilingüe (${section}) actualizada (${touchedLangs}) [FIREBASE]`
        }
    });
    return result({
        success: true,
        etag: `"${w.etag}"`,
        section,
        materializedFile: null,
        ...buildAdminMultilingualPayload(w.doc)
    }, { etag: w.etag, publishPending: w.publishPending });
}

export async function reset(ctx) {
    const body = (await ctx.body()) || {};
    const section = String(body.section || '').trim();
    const lang = typeof body.lang === 'string' ? body.lang.trim() : '';
    if (!MULTILINGUAL_SECTIONS.includes(section)) throw badRequest('La sección debe ser "portal", "canales" o "i18n".');
    const allowedLangs = section === 'portal' ? PORTAL_LANG_ORDER : CANALES_LANG_ORDER;
    if (lang && !allowedLangs.includes(lang)) throw badRequest(`Idioma "${lang}" no válido para la sección "${section}".`);

    const state = await readState();
    await assertGuideEtag(ctx.req, state);
    const defaults = section === 'portal'
        ? DEFAULT_PORTAL_MULTILINGUAL
        : (section === 'canales' ? DEFAULT_CANALES_MULTILINGUAL : DEFAULT_I18N_DICTIONARY);
    const sectionData = lang
        ? { ...state.doc[section], [lang]: JSON.parse(JSON.stringify(defaults[lang])) }
        : JSON.parse(JSON.stringify(defaults));
    const w = await writeSection({
        state, section, sectionData, user: ctx.user,
        audit: {
            action: 'RESTAURACIÓN',
            module: 'multilingual-guide',
            target: `pia_multilingual_guide (${section})`,
            recordId: lang ? `${section}:${lang}` : section,
            details: `Guía Multilingüe (${section}${lang ? ` · ${lang}` : ''}) restaurada a valores originales [FIREBASE]`
        }
    });
    return result({
        success: true,
        etag: `"${w.etag}"`,
        section,
        lang: lang || null,
        materializedFile: null,
        ...buildAdminMultilingualPayload(w.doc)
    }, { etag: w.etag, publishPending: w.publishPending });
}
