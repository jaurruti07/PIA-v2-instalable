// handlers/modules.js - CRUD genérico de /api/:module y /api/:module/:id
// para canales, directorio, tableros, riesgo y vehiculos_instituciones (vehículos: handlers/vehiculos.js).
//
// Cada módulo se lee de sus colecciones relacionales, se convierte al JSON que el panel conoce
// (las mismas funciones de js/firebase/model.js que usan la semilla y las páginas), se aplica el
// cambio y se vuelve a convertir en documentos; solo se escriben los documentos que cambiaron.

import {
    COLLECTIONS, userCanManage, computeCanalesCount,
    docsToCanales, canalesToDocs, docsToDirectorio, directorioToDocs, docsToTableros, tablerosToDocs,
    docsToRiesgo, riesgoToDocs, docsToVehiculosInstituciones, vehiculoInstitucionToDocs, normalizeSector,
    countVehiclesByInstitution
} from '../../../../js/firebase/model.js';
import { ApiError, badRequest, notFound, result, hashJson, assertIfMatch, todayIso } from '../http.js';
import { loadCollections, diffDocs, mutate, loadVehicleDocs } from '../store.js';
import { sanitizeDirectorio, sanitizeTablero, plainPayload } from '../sanitizers.js';

// Ciclo de Riesgo en la Mira que edita el panel (el servidor original también fijaba 2025).
export const RIESGO_ANIO = '2025';

function riesgoRibbon(records) {
    const total = records.length;
    const pct = n => (total ? Math.round((n / total) * 100) : 0);
    const cumple = records.filter(i => i.estado === 'cumple').length;
    const enProceso = records.filter(i => i.estado === 'no_cumple' || i.estado === 'En proceso').length;
    const buenas = records.filter(i => i.buenasPracticas === true).length;
    return [
        { icono: 'building', valor: total, etiqueta: 'Instituciones' },
        { icono: 'check-circle', valor: `${pct(cumple)}%`, etiqueta: 'Cumplen' },
        { icono: 'loader-2', valor: `${pct(enProceso)}%`, etiqueta: 'En proceso' },
        { icono: 'star', valor: `${pct(buenas)}%`, etiqueta: 'Buenas prácticas GRC' },
        { icono: 'clock', valor: RIESGO_ANIO, etiqueta: 'Ciclo activo' }
    ];
}

const C = COLLECTIONS;

/**
 * Especificación por módulo:
 * collections: colecciones que el módulo posee (se sincronizan completas)
 * toJson(byCollection): JSON del módulo; records(json): lista editable; withRecords(json, list): JSON nuevo
 * toDocs(json): documentos deseados; normalize(record): ajustes del servidor original
 */
const SPECS = {
    canales: {
        collections: [C.canales],
        bundles: ['canales'],
        toJson: c => docsToCanales(c[C.canales]),
        records: j => j,
        withRecords: (j, list) => list,
        toDocs: j => canalesToDocs(j),
        normalize: r => ({ ...r, tipo: normalizeSector(r.tipo), canales: computeCanalesCount(r) }),
        label: r => r.institucion
    },
    directorio: {
        collections: [C.directorio, C.directorioEnlaces],
        bundles: ['directorio'],
        toJson: c => docsToDirectorio(c[C.directorio], c[C.directorioEnlaces]),
        records: j => j,
        withRecords: (j, list) => list,
        toDocs: j => directorioToDocs(j),
        sanitize: sanitizeDirectorio,
        label: r => r.nombre_institucion
    },
    tableros: {
        collections: [C.tableros],
        bundles: ['tableros'],
        toJson: c => docsToTableros(c[C.tableros]),
        records: j => j,
        withRecords: (j, list) => list,
        toDocs: j => tablerosToDocs(j),
        sanitize: sanitizeTablero,
        label: r => r.nombre_institucion
    },
    riesgo: {
        collections: [C.riesgoCiclos, C.riesgoInstituciones, C.riesgoFrecuentes],
        bundles: ['riesgo'],
        toJson: c => docsToRiesgo(c[C.riesgoCiclos], c[C.riesgoInstituciones], c[C.riesgoFrecuentes]),
        records: j => j.years?.[RIESGO_ANIO]?.instituciones || [],
        withRecords: (j, list) => {
            const prev = j.years?.[RIESGO_ANIO] || { estadoRecoleccion: 'activo' };
            return {
                ...j,
                years: {
                    ...j.years,
                    [RIESGO_ANIO]: { ...prev, instituciones: list, fechaActualizacion: todayIso(), ribbonStats: riesgoRibbon(list) }
                }
            };
        },
        toDocs: j => riesgoToDocs(j),
        label: r => r.nombre || r.siglas
    },
    vehiculos_instituciones: {
        collections: [C.vehiculosInstituciones, C.vehiculosCriterios, C.vehiculosDocumentos],
        bundles: ['vehiculos_instituciones'],
        stringId: true,
        toJson: c => ({ catalogInstituciones: docsToVehiculosInstituciones(c[C.vehiculosInstituciones], c[C.vehiculosCriterios], c[C.vehiculosDocumentos]) }),
        records: j => j.catalogInstituciones,
        withRecords: (j, list) => ({ ...j, catalogInstituciones: list }),
        toDocs: j => j.catalogInstituciones.flatMap((inst, i) => vehiculoInstitucionToDocs(inst, i)),
        label: r => r.nombre
    }
};

const MODULE_PERMISSION = { vehiculos_instituciones: 'vehiculos' };

/** Acceso para el enrutador: el módulo debe existir y el usuario poder gestionarlo. */
export function access(user, params) {
    if (!SPECS[params.module]) return true; // el manejador responde 501
    return userCanManage(user, [MODULE_PERMISSION[params.module] || params.module]);
}

function specOf(module) {
    const spec = SPECS[module];
    if (!spec) throw new ApiError(501, 'No disponible en la versión Firebase');
    return spec;
}

async function loadModule(spec) {
    const byCollection = await loadCollections(spec.collections);
    const json = spec.toJson(byCollection);
    return { byCollection, json, etag: await hashJson(json) };
}

function sameId(spec, a, b) {
    return spec.stringId ? String(a) === String(b) : Number(a) === Number(b);
}

async function withVehicleTotals(module, records) {
    if (module !== 'vehiculos_instituciones') return records;
    const counts = countVehiclesByInstitution(await loadVehicleDocs());
    return records.map(r => {
        const docId = vehiculoInstitucionToDocs(r)[0].id;
        return { ...r, totalVehiculos: counts[docId] || 0 };
    });
}

// ---------------------------------------------------------------------------

export async function list({ params }) {
    const spec = specOf(params.module);
    const { json, etag } = await loadModule(spec);
    return result(await withVehicleTotals(params.module, spec.records(json)), { etag });
}

export async function getOne({ params }) {
    const spec = specOf(params.module);
    const { json, etag } = await loadModule(spec);
    const rec = spec.records(json).find(r => sameId(spec, r.id, params.id));
    if (!rec) throw notFound();
    return result(rec, { etag });
}

/** Escribe la diferencia entre el estado leído (`byCollection`) y el JSON nuevo. */
async function save(spec, user, byCollection, nextJson, auditEntry) {
    const ops = diffDocs(byCollection, spec.toDocs(nextJson), spec.collections);
    const { publishPending } = await mutate({ user, ops, bundles: spec.bundles, audit: auditEntry });
    return { etag: await hashJson(nextJson), publishPending };
}

function auditOf(user, module, action, id, verb) {
    return {
        action, module, recordId: String(id),
        details: `Registro ID ${id} ${verb} en FIREBASE por Operador ${user.operatorIndex} (${user.displayName})`
    };
}

export async function create(ctx) {
    const { params, user, req } = ctx;
    const spec = specOf(params.module);
    const body = await ctx.body();
    const { json, byCollection } = await loadModule(spec);
    await assertIfMatch(req, json);
    const records = spec.records(json);

    let payload = spec.sanitize ? spec.sanitize(body, { isCreate: true }) : plainPayload(body);
    let id;
    if (spec.stringId) {
        const nombre = String(payload.nombre || '').trim();
        if (nombre.length < 2) throw badRequest('El nombre de la institución es obligatorio.');
        if (records.some(r => String(r.id) === nombre || String(r.nombre) === nombre)) {
            throw badRequest(`Ya existe una institución con el nombre "${nombre}".`);
        }
        id = nombre;
        payload = { ...payload, nombre, criterios: payload.criterios || {}, documentosPublicos: payload.documentosPublicos || [] };
    } else {
        id = records.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
    }
    let record = { ...payload, id };
    if (spec.normalize) record = spec.normalize(record);
    const nextJson = spec.withRecords(json, [...records, record]);

    const out = await save(spec, user, byCollection, nextJson, auditOf(user, params.module, 'CREACIÓN', id, 'creado'));
    const saved = spec.records(nextJson).find(r => sameId(spec, r.id, id)) || record;
    return result(saved, { status: 201, etag: out.etag, publishPending: out.publishPending });
}

export async function update(ctx) {
    const { params, user, req } = ctx;
    const spec = specOf(params.module);
    const body = await ctx.body();
    const { json, byCollection } = await loadModule(spec);
    await assertIfMatch(req, json);
    const records = spec.records(json);
    const idx = records.findIndex(r => sameId(spec, r.id, params.id));
    if (idx === -1) throw notFound();
    const old = records[idx];

    const payload = spec.sanitize ? spec.sanitize(body, { isCreate: false }) : plainPayload(body);
    let record = { ...old, ...payload, id: old.id };
    if (spec.stringId) {
        // El nombre identifica la institución y no cambia; los criterios se combinan con los guardados
        // (se conservan etiqueta y nombre del documento) y los documentos públicos se mantienen.
        record.nombre = old.nombre;
        const merged = { ...(old.criterios || {}) };
        for (const [k, c] of Object.entries(payload.criterios || {})) {
            const prev = old.criterios?.[k] || {};
            merged[k] = { ...prev, ...c, label: prev.label || c?.label || k, docNombre: prev.docNombre || c?.docNombre || '' };
        }
        record.criterios = merged;
        record.documentosPublicos = Array.isArray(payload.documentosPublicos) ? payload.documentosPublicos : (old.documentosPublicos || []);
    }
    if (spec.normalize) record = spec.normalize(record);
    const nextList = [...records];
    nextList[idx] = record;
    const nextJson = spec.withRecords(json, nextList);

    const out = await save(spec, user, byCollection, nextJson, auditOf(user, params.module, 'ACTUALIZACIÓN', old.id, 'actualizado'));
    const saved = spec.records(nextJson)[idx];
    return result(saved, { etag: out.etag, publishPending: out.publishPending });
}

export async function remove(ctx) {
    const { params, user, req } = ctx;
    const spec = specOf(params.module);
    const { json, byCollection } = await loadModule(spec);
    await assertIfMatch(req, json);
    const records = spec.records(json);
    const target = records.find(r => sameId(spec, r.id, params.id));
    if (!target) throw notFound();
    if (spec.stringId) {
        const counts = countVehiclesByInstitution(await loadVehicleDocs());
        const docId = vehiculoInstitucionToDocs(target)[0].id;
        if (counts[docId]) {
            throw badRequest(`No se puede eliminar "${target.nombre}": tiene ${counts[docId]} vehículo(s) registrados. Reasígnelos o elimínelos primero.`);
        }
    }
    const nextJson = spec.withRecords(json, records.filter(r => r !== target));
    const out = await save(spec, user, byCollection, nextJson, auditOf(user, params.module, 'ELIMINACIÓN', target.id, 'eliminado'));
    return result({ message: 'Registro eliminado correctamente', success: true }, { etag: out.etag, publishPending: out.publishPending });
}
