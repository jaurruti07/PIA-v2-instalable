// handlers/vehiculos.js - /api/vehiculos y /api/vehiculos/:id (id = placa canónica, p. ej. O-123ABC).
//
// La flota (~4.800 documentos) se lee una vez por sesión (store.loadVehicleDocs) y se mantiene en
// memoria. Cada escritura toca un solo documento `pia_vehiculos/veh_{PLACA}`; cambiar la placa es
// borrar el documento anterior y crear el nuevo. Antes de escribir se relee el documento afectado
// para detectar cambios de otro operador (409).

import {
    COLLECTIONS, normalizePlate, vehicleDocId, vehicleToDoc, vehicleDocToJson, sectorMapFromInstitutions
} from '../../../../js/firebase/model.js';
import { badRequest, notFound, conflict, result, hashJson, cleanEtag } from '../http.js';
import { listAll, loadVehicleDocs, getOne as readDoc, mutate } from '../store.js';
import { sanitizeVehiculo, plainPayload } from '../sanitizers.js';

const BUNDLES = ['vehiculos_instituciones'];

async function loadState({ fresh = false } = {}) {
    const [vehDocs, instDocs] = await Promise.all([
        loadVehicleDocs({ fresh }),
        listAll(COLLECTIONS.vehiculosInstituciones)
    ]);
    const sectors = sectorMapFromInstitutions(instDocs);
    const records = [...vehDocs]
        .sort((a, b) => String(a.plate).localeCompare(String(b.plate)))
        .map(d => vehicleDocToJson(d, sectors));
    return { vehDocs, instDocs, records, etag: await hashJson(records) };
}

/** Placa canónica a partir de lo que escribió el operador (acepta "123ABC" + tipo de placa). */
function canonicalPlate(rawPlate, plateType) {
    const direct = normalizePlate(rawPlate);
    if (direct) return direct;
    const withType = normalizePlate(`${plateType || ''}${rawPlate || ''}`);
    if (withType) return withType;
    throw badRequest(`La placa "${rawPlate}" no tiene un formato válido. Use TIPO-123ABC (por ejemplo O-123ABC o P-512KLM) o el formato antiguo TIPO-1234.`);
}

function samePlain(a, b) {
    const strip = o => { const { updatedAt, ...rest } = o || {}; return JSON.stringify(Object.keys(rest).sort().map(k => [k, rest[k]])); };
    return strip(a) === strip(b);
}

/** Si el cliente envía If-Match y no coincide con la flota en memoria, rechaza con 409. */
function checkIfMatch(req, etag) {
    const expected = cleanEtag(req.headers.get('if-match'));
    if (expected && expected !== etag) throw conflict();
}

/** Relee el documento y verifica que siga como lo tiene la caché (otro operador pudo cambiarlo). */
async function assertUnchanged(docId, cached) {
    const fresh = await readDoc(COLLECTIONS.vehiculos, docId);
    if ((fresh === null) !== (cached === undefined) || (fresh && !samePlain(fresh, cached))) {
        await loadVehicleDocs({ fresh: true });
        throw conflict('Este vehículo fue modificado por otro operador. La lista se recargó; revise los datos e intente de nuevo.');
    }
}

function vehicleAudit(user, action, plate, extra = '') {
    return {
        action, module: 'vehiculos', recordId: plate,
        details: `Vehículo ${plate} ${extra} en FIREBASE por Operador ${user.operatorIndex} (${user.displayName})`.replace(/\s+/g, ' ')
    };
}

async function finish(user, ops, audit, responseBodyFn, status = 200) {
    const { publishPending } = await mutate({ user, ops, bundles: BUNDLES, audit });
    const state = await loadState();
    return result(responseBodyFn(state), { status, etag: state.etag, publishPending });
}

// ---------------------------------------------------------------------------

export async function list({ query }) {
    const { records, etag } = await loadState({ fresh: query.get('sync') === '1' });
    return result(records, { etag });
}

export async function getOne({ params }) {
    const plate = normalizePlate(params.id);
    const { records, etag } = await loadState();
    const rec = records.find(r => r.plate === plate);
    if (!rec) throw notFound();
    return result(rec, { etag });
}

export async function create(ctx) {
    const { user, req } = ctx;
    const payload = sanitizeVehiculo(plainPayload(await ctx.body()), { isCreate: true });
    const plate = canonicalPlate(payload.plate, payload.plateType);
    const state = await loadState();
    checkIfMatch(req, state.etag);
    const docId = vehicleDocId(plate);
    if (state.vehDocs.some(d => d.docId === docId) || await readDoc(COLLECTIONS.vehiculos, docId)) {
        throw badRequest(`Ya existe un vehículo registrado con la placa ${plate}.`);
    }
    const d = vehicleToDoc({ ...payload, plate }, state.instDocs);
    const ops = [{ type: 'set', ...d }];
    return finish(user, ops, vehicleAudit(user, 'CREACIÓN', plate, 'registrado'),
        s => s.records.find(r => r.plate === plate), 201);
}

export async function update(ctx) {
    const { user, req, params } = ctx;
    const oldPlate = normalizePlate(params.id);
    const state = await loadState();
    checkIfMatch(req, state.etag);
    const oldId = vehicleDocId(oldPlate);
    const oldDoc = state.vehDocs.find(d => d.docId === oldId);
    if (!oldPlate || !oldDoc) throw notFound();

    const payload = sanitizeVehiculo(plainPayload(await ctx.body()), { isCreate: false });
    const current = state.records.find(r => r.plate === oldPlate);
    const merged = { ...current, ...payload };
    const plate = canonicalPlate(merged.plate, merged.plateType);
    const newId = vehicleDocId(plate);

    await assertUnchanged(oldId, oldDoc);
    const ops = [];
    if (newId !== oldId) {
        if (state.vehDocs.some(d => d.docId === newId) || await readDoc(COLLECTIONS.vehiculos, newId)) {
            throw badRequest(`Ya existe un vehículo registrado con la placa ${plate}.`);
        }
        ops.push({ type: 'delete', collection: COLLECTIONS.vehiculos, id: oldId });
    }
    const d = vehicleToDoc({ ...merged, plate }, state.instDocs);
    ops.push({ type: 'set', ...d });
    const extra = newId !== oldId ? `actualizado (placa anterior ${oldPlate})` : 'actualizado';
    return finish(user, ops, vehicleAudit(user, 'ACTUALIZACIÓN', plate, extra), s => s.records.find(r => r.plate === plate));
}

export async function remove(ctx) {
    const { user, req, params } = ctx;
    const plate = normalizePlate(params.id);
    const state = await loadState();
    checkIfMatch(req, state.etag);
    const id = vehicleDocId(plate);
    const cached = state.vehDocs.find(d => d.docId === id);
    if (!plate || !cached) throw notFound();
    await assertUnchanged(id, cached);
    const ops = [{ type: 'delete', collection: COLLECTIONS.vehiculos, id }];
    return finish(user, ops, vehicleAudit(user, 'ELIMINACIÓN', plate, 'eliminado'),
        () => ({ message: 'Registro eliminado correctamente', success: true }));
}
