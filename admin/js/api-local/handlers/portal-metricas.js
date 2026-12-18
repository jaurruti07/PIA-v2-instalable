// handlers/portal-metricas.js - Métricas del portal principal (/api/admin/portal/metricas[...]).
// Portado de server.js (normalizePortalDocument, validateMetricPayload y rutas 5.D).

import { COLLECTIONS, portalToDocs, docsToPortal } from '../../../../js/firebase/model.js';
import { badRequest, notFound, result, hashJson, assertIfMatch, hasOwn } from '../http.js';
import { listAll, diffDocs, mutate } from '../store.js';

const DEFAULT_PORTAL_METRICS = [
    { id: 1, clave: 'oficinasProbidad', valor: 65, sufijo: '+', titulo: 'Instancias de Asuntos de Probidad', descripcion: 'Instituciones del Ejecutivo con un órgano especializado en probidad', icono: 'fas fa-building', activo: true, orden: 1 },
    { id: 2, clave: 'canalesDenuncia', valor: 200, sufijo: '+', titulo: 'Canales de denuncia', descripcion: 'Correos, teléfonos, formularios, entre otros', icono: 'fas fa-envelope-open-text', activo: true, orden: 2 },
    { id: 3, clave: 'denunciasPenales', valor: 450, sufijo: '+', titulo: 'Denuncias penales o querellas', descripcion: 'En proceso y resueltas', icono: 'fas fa-gavel', activo: true, orden: 3 },
    { id: 4, clave: 'plataformasActivas', valor: 8, sufijo: '', titulo: 'Plataformas activas', descripcion: 'Integradas para la transparencia', icono: 'fas fa-layer-group', activo: true, orden: 4 }
];

const ICON_RE = /^fa(?:s|r|b|l|d|ss|sr)?\s+fa-[a-z0-9-]+$/i;
const MAX_METRICAS = 30; // límite de firestore.rules

function normalizeIcon(raw, fallback = 'fas fa-chart-line') {
    const cleaned = String(raw || '').trim().replace(/\s+/g, ' ');
    if (!cleaned) return fallback;
    if (ICON_RE.test(cleaned)) return cleaned.toLowerCase();
    if (/^fa-[a-z0-9-]+$/i.test(cleaned)) return `fas ${cleaned.toLowerCase()}`;
    return fallback;
}

function validIcon(raw) {
    const cleaned = String(raw || '').trim().replace(/\s+/g, ' ');
    return ICON_RE.test(cleaned) || /^fa-[a-z0-9-]+$/i.test(cleaned);
}

function normalizePortal(src) {
    let metricas = (src.metricas || []).length > 0
        ? src.metricas.map((m, idx) => ({
            id: Number(m.id) > 0 ? Math.round(Number(m.id)) : idx + 1,
            clave: String(m.clave || `metric_${idx + 1}`).trim().slice(0, 60),
            valor: Number(m.valor) >= 0 ? Number(m.valor) : 0,
            sufijo: String(m.sufijo ?? '').trim().slice(0, 12),
            titulo: String(m.titulo || `Métrica ${idx + 1}`).trim().slice(0, 120),
            descripcion: String(m.descripcion ?? '').trim().slice(0, 240),
            icono: normalizeIcon(m.icono),
            activo: m.activo !== false,
            orden: Number.isFinite(Number(m.orden)) ? Number(m.orden) : idx + 1
        }))
        : DEFAULT_PORTAL_METRICS.map(m => ({ ...m }));
    metricas = metricas.sort((a, b) => (a.orden - b.orden) || (a.id - b.id)).map((m, idx) => ({ ...m, orden: idx + 1 }));
    const legacy = {
        oficinasProbidad: src.oficinasProbidad || 65,
        canalesDenuncia: src.canalesDenuncia || 200,
        denunciasPenales: src.denunciasPenales || 450,
        plataformasActivas: src.plataformasActivas || 8
    };
    for (const key of Object.keys(legacy)) {
        const match = metricas.find(m => m.clave === key);
        if (match) legacy[key] = Math.max(0, Math.round(Number(match.valor) || 0));
    }
    return { ...legacy, metricas };
}

function validate(body, partial) {
    const errors = [];
    if (!partial || hasOwn(body, 'titulo')) {
        const t = String(body.titulo || '').trim();
        if (t.length < 2 || t.length > 120) errors.push('El título de la métrica es obligatorio (entre 2 y 120 caracteres).');
    }
    if (!partial || hasOwn(body, 'valor')) {
        const v = Number(body.valor);
        if (body.valor === '' || body.valor === null || body.valor === undefined || !Number.isFinite(v) || v < 0 || v > 10000000) {
            errors.push('El valor de la métrica debe ser un número entre 0 y 10,000,000.');
        }
    }
    if (hasOwn(body, 'descripcion') && String(body.descripcion || '').trim().length > 240) errors.push('El texto debajo de la métrica no puede exceder los 240 caracteres.');
    if (hasOwn(body, 'sufijo') && String(body.sufijo || '').trim().length > 12) errors.push('El sufijo no puede exceder los 12 caracteres.');
    if (hasOwn(body, 'icono') && !validIcon(body.icono)) errors.push('El ícono debe ser una clase FontAwesome válida (ejemplo: "fas fa-shield-alt").');
    if (hasOwn(body, 'activo') && typeof body.activo !== 'boolean') errors.push('El estado "activo" debe ser booleano.');
    if (errors.length) throw badRequest(errors.join(' '));
}

async function readState() {
    const docs = await listAll(COLLECTIONS.portalMetricas);
    const portal = normalizePortal(docsToPortal(docs));
    return { docs, portal, etag: await hashJson(portal) };
}

async function write(ctx, state, nextPortal, audit) {
    const portal = normalizePortal(nextPortal);
    const ops = diffDocs({ [COLLECTIONS.portalMetricas]: state.docs }, portalToDocs(portal), [COLLECTIONS.portalMetricas]);
    const { publishPending } = await mutate({ user: ctx.user, ops, bundles: ['portal'], audit: { module: 'portal', target: 'data_portal (FIREBASE)', ...audit } });
    const saved = await readState();
    return { saved, publishPending };
}

function metricId(params) {
    const id = Number(params.id);
    if (!Number.isFinite(id) || id <= 0) throw badRequest('ID de métrica inválido.');
    return id;
}

export async function list() {
    const { portal, etag } = await readState();
    return result({ success: true, portal, metricas: portal.metricas }, { etag });
}

export async function create(ctx) {
    const body = await ctx.body();
    validate(body, false);
    const state = await readState();
    await assertIfMatch(ctx.req, state.portal);
    if (state.portal.metricas.length >= MAX_METRICAS) throw badRequest(`El portal admite como máximo ${MAX_METRICAS} métricas.`);
    const nextId = state.portal.metricas.reduce((max, m) => Math.max(max, Number(m.id) || 0), 0) + 1;
    const orden = Number(body.orden) > 0 ? Number(body.orden) : state.portal.metricas.length + 1;
    const metric = {
        id: nextId, clave: `custom_${nextId}`, valor: Number(body.valor),
        sufijo: String(body.sufijo ?? '').trim().slice(0, 12),
        titulo: String(body.titulo).trim().slice(0, 120),
        descripcion: String(body.descripcion ?? '').trim().slice(0, 240),
        icono: normalizeIcon(body.icono), activo: body.activo !== undefined ? Boolean(body.activo) : true, orden
    };
    const { saved, publishPending } = await write(ctx, state, { ...state.portal, metricas: [...state.portal.metricas, metric] }, {
        action: 'CREACIÓN', recordId: String(nextId),
        details: `Nueva métrica creada en el Portal Principal: '${metric.titulo}' (${metric.valor}${metric.sufijo})`
    });
    const savedMetric = saved.portal.metricas.find(m => m.id === nextId) || metric;
    return result({ success: true, metric: savedMetric, metricas: saved.portal.metricas, portal: saved.portal }, { status: 201, etag: saved.etag, publishPending });
}

export async function reorder(ctx) {
    const { orderedIds } = await ctx.body();
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) throw badRequest('Debe enviar el arreglo "orderedIds" para reordenar las métricas.');
    const state = await readState();
    await assertIfMatch(ctx.req, state.portal);
    const byId = new Map(state.portal.metricas.map(m => [String(m.id), m]));
    const used = new Set();
    const reordered = [];
    for (const raw of orderedIds) {
        const key = String(raw);
        if (byId.has(key) && !used.has(key)) { used.add(key); reordered.push({ ...byId.get(key), orden: reordered.length + 1 }); }
    }
    for (const m of state.portal.metricas) {
        if (!used.has(String(m.id))) reordered.push({ ...m, orden: reordered.length + 1 });
    }
    const { saved, publishPending } = await write(ctx, state, { ...state.portal, metricas: reordered }, {
        action: 'ACTUALIZACIÓN', recordId: 'reorder', details: `Orden de métricas del Portal Principal actualizado (${orderedIds.join(', ')})`
    });
    return result({ success: true, metricas: saved.portal.metricas, portal: saved.portal }, { etag: saved.etag, publishPending });
}

export async function update(ctx) {
    const id = metricId(ctx.params);
    const body = await ctx.body();
    validate(body, true);
    const state = await readState();
    await assertIfMatch(ctx.req, state.portal);
    const idx = state.portal.metricas.findIndex(m => Number(m.id) === id);
    if (idx === -1) throw notFound('Métrica no encontrada.');
    const prev = state.portal.metricas[idx];
    const next = {
        ...prev,
        valor: hasOwn(body, 'valor') ? Number(body.valor) : prev.valor,
        sufijo: hasOwn(body, 'sufijo') ? String(body.sufijo || '').trim().slice(0, 12) : prev.sufijo,
        titulo: hasOwn(body, 'titulo') ? String(body.titulo).trim().slice(0, 120) : prev.titulo,
        descripcion: hasOwn(body, 'descripcion') ? String(body.descripcion || '').trim().slice(0, 240) : prev.descripcion,
        icono: hasOwn(body, 'icono') ? normalizeIcon(body.icono, prev.icono) : prev.icono,
        activo: hasOwn(body, 'activo') ? Boolean(body.activo) : prev.activo,
        orden: hasOwn(body, 'orden') && Number.isFinite(Number(body.orden)) ? Number(body.orden) : prev.orden
    };
    const metricas = [...state.portal.metricas];
    metricas[idx] = next;
    const { saved, publishPending } = await write(ctx, state, { ...state.portal, metricas }, {
        action: 'ACTUALIZACIÓN', recordId: String(id), details: `Métrica #${id} ('${next.titulo}') actualizada en el Portal Principal`
    });
    const savedMetric = saved.portal.metricas.find(m => Number(m.id) === id) || next;
    return result({ success: true, metric: savedMetric, metricas: saved.portal.metricas, portal: saved.portal }, { etag: saved.etag, publishPending });
}

export async function remove(ctx) {
    const id = metricId(ctx.params);
    const state = await readState();
    await assertIfMatch(ctx.req, state.portal);
    const target = state.portal.metricas.find(m => Number(m.id) === id);
    if (!target) throw notFound('Métrica no encontrada.');
    if (state.portal.metricas.length <= 1) throw badRequest('Debe permanecer al menos una métrica registrada en el portal.');
    const { saved, publishPending } = await write(ctx, state, { ...state.portal, metricas: state.portal.metricas.filter(m => m !== target) }, {
        action: 'ELIMINACIÓN', recordId: String(id), details: `Métrica #${id} ('${target.titulo}') eliminada del Portal Principal`
    });
    return result({ success: true, metricas: saved.portal.metricas, portal: saved.portal }, { etag: saved.etag, publishPending });
}
