// store.js - Acceso a Firestore del adaptador local.
//
// Toda escritura del panel pasa por mutate(), que hace, en este orden:
//   (a) escrituras relacionales en lotes compatibles con las reglas (padres primero, ≤400 operaciones por lote),
//   (b) regeneración de los paquetes públicos afectados (published_data/{clave}) leyendo las colecciones relacionales,
//   (c) registro en la bitácora pia_audit_logs a nombre del usuario autenticado.
// Si (b) falla después de (a), los datos quedan guardados y la clave queda "pendiente de publicar":
// el panel muestra un aviso con botón para reintentar (POST /api/admin/publish).

import {
    db, collection, query, orderBy, limit, startAfter, documentId, getDocs, getDoc, doc,
    writeBatch, setDoc, serverTimestamp
} from '../../../js/firebase/app.js';
import {
    COLLECTIONS, CHILD_COLLECTIONS, BUNDLE_KEYS, auditLogToDoc, makeBundleDoc, buildBundlePayload,
    docsToDatasets, countVehiclesByInstitution
} from '../../../js/firebase/model.js';

const PAGE_SIZE = 500;        // las reglas exigen limit <= 500 en los listados
const BATCH_SIZE = 400;       // margen bajo el máximo de 500 escrituras por lote

// ---------------------------------------------------------------------------
// Lecturas
// ---------------------------------------------------------------------------

/** Lee todos los documentos de una colección en páginas de 500. Devuelve los `data`. */
export async function listAll(collectionName) {
    const out = [];
    let last = null;
    for (;;) {
        const parts = [collection(db, collectionName), orderBy(documentId()), limit(PAGE_SIZE)];
        if (last) parts.push(startAfter(last));
        const snap = await getDocs(query(...parts));
        snap.forEach(d => out.push(d.data()));
        if (snap.size < PAGE_SIZE) break;
        last = snap.docs[snap.docs.length - 1];
    }
    return out;
}

/** Lee una página ordenada por un campo (para la bitácora). */
export async function listPage(collectionName, { field, direction = 'desc', size = 100, after = null }) {
    const parts = [collection(db, collectionName), orderBy(field, direction), limit(Math.min(size, PAGE_SIZE))];
    if (after) parts.push(startAfter(after));
    const snap = await getDocs(query(...parts));
    return snap.docs.map(d => d.data());
}

export async function getOne(collectionName, id) {
    const snap = await getDoc(doc(db, collectionName, id));
    return snap.exists() ? snap.data() : null;
}

/** Lee varias colecciones en paralelo -> { nombre: [data] }. */
export async function loadCollections(names) {
    const unique = [...new Set(names)];
    const lists = await Promise.all(unique.map(n => (n === COLLECTIONS.vehiculos ? loadVehicleDocs() : listAll(n))));
    return Object.fromEntries(unique.map((n, i) => [n, lists[i]]));
}

// ---------------------------------------------------------------------------
// Caché de la flota (≈4.800 documentos): se lee una vez por sesión y se actualiza con cada cambio.
// ---------------------------------------------------------------------------

let vehicleCache = null;        // Map docId -> data
let vehicleCachePromise = null;

export async function loadVehicleDocs({ fresh = false } = {}) {
    if (fresh) { vehicleCache = null; vehicleCachePromise = null; }
    if (vehicleCache) return [...vehicleCache.values()];
    if (!vehicleCachePromise) {
        vehicleCachePromise = listAll(COLLECTIONS.vehiculos).then(list => {
            vehicleCache = new Map(list.map(d => [d.docId, d]));
            return list;
        }).finally(() => { vehicleCachePromise = null; });
    }
    await vehicleCachePromise;
    return [...vehicleCache.values()];
}

/** Cantidad de vehículos en memoria, o null si la flota aún no se ha leído. */
export function vehicleCacheSize() {
    return vehicleCache ? vehicleCache.size : null;
}

function applyToVehicleCache(ops) {
    if (!vehicleCache) return;
    for (const op of ops) {
        if (op.collection !== COLLECTIONS.vehiculos) continue;
        if (op.type === 'delete') vehicleCache.delete(op.id);
        else vehicleCache.set(op.id, op.data);
    }
}

// ---------------------------------------------------------------------------
// Diferencias y escrituras
// ---------------------------------------------------------------------------

function stable(value) {
    if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
    if (value && typeof value === 'object') {
        return `{${Object.keys(value).filter(k => k !== 'updatedAt').sort().map(k => `${JSON.stringify(k)}:${stable(value[k])}`).join(',')}}`;
    }
    return JSON.stringify(value ?? null);
}

/**
 * Compara el estado actual con el deseado dentro de las colecciones dadas.
 * @param {Object<string, object[]>} current colección -> [data] (estado actual)
 * @param {{collection,id,data}[]} desired documentos deseados (de model.js)
 * @param {string[]} collections colecciones que se sincronizan (lo que no esté en `desired` se borra)
 * @returns {{type:'set'|'delete', collection, id, data?}[]}
 */
export function diffDocs(current, desired, collections) {
    const ops = [];
    const wanted = new Map(desired.filter(d => collections.includes(d.collection)).map(d => [`${d.collection}/${d.id}`, d]));
    for (const col of collections) {
        for (const data of current[col] || []) {
            const key = `${col}/${data.docId}`;
            const next = wanted.get(key);
            if (!next) {
                ops.push({ type: 'delete', collection: col, id: data.docId });
            } else {
                if (stable(next.data) !== stable(data)) ops.push({ type: 'set', ...next });
                wanted.delete(key);
            }
        }
    }
    for (const d of wanted.values()) ops.push({ type: 'set', ...d });
    return ops;
}

/** Escribe operaciones en lotes: primero los padres (las reglas de los hijos verifican exists()). */
export async function commitOps(ops) {
    const isChild = op => CHILD_COLLECTIONS.includes(op.collection);
    const phases = [
        ops.filter(op => op.type === 'set' && !isChild(op)),
        ops.filter(op => !(op.type === 'set' && !isChild(op)))
    ];
    for (const phase of phases) {
        for (let i = 0; i < phase.length; i += BATCH_SIZE) {
            const batch = writeBatch(db);
            for (const op of phase.slice(i, i + BATCH_SIZE)) {
                const ref = doc(db, op.collection, op.id);
                if (op.type === 'delete') batch.delete(ref);
                else batch.set(ref, { ...op.data, updatedAt: serverTimestamp() });
            }
            await batch.commit();
        }
    }
    applyToVehicleCache(ops);
}

// ---------------------------------------------------------------------------
// Paquetes públicos
// ---------------------------------------------------------------------------

const BUNDLE_COLLECTIONS = {
    canales: [COLLECTIONS.canales],
    directorio: [COLLECTIONS.directorio, COLLECTIONS.directorioEnlaces],
    tableros: [COLLECTIONS.tableros],
    riesgo: [COLLECTIONS.riesgoCiclos, COLLECTIONS.riesgoInstituciones, COLLECTIONS.riesgoFrecuentes],
    portal: [COLLECTIONS.portalMetricas],
    vehiculos_instituciones: [COLLECTIONS.vehiculosInstituciones, COLLECTIONS.vehiculosCriterios, COLLECTIONS.vehiculosDocumentos, COLLECTIONS.vehiculos],
    ui_config: [COLLECTIONS.uiKpis, COLLECTIONS.uiBackgrounds, COLLECTIONS.uiSectionImages],
    canales_settings: [COLLECTIONS.canalesConfig],
    pages_visibility: [COLLECTIONS.pagesVisibility],
    multilingual: [COLLECTIONS.multilingualGuide]
};

function collectionsForBundle(key) {
    return key.startsWith('texts_') ? [COLLECTIONS.siteTexts] : (BUNDLE_COLLECTIONS[key] || []);
}

/** Regenera y escribe los paquetes indicados a partir de las colecciones relacionales. */
export async function publishBundles(keys) {
    const list = [...new Set(keys)].filter(k => BUNDLE_KEYS.includes(k));
    if (list.length === 0) return;
    const byCollection = await loadCollections(list.flatMap(collectionsForBundle));
    const ds = docsToDatasets(byCollection);
    if (byCollection[COLLECTIONS.vehiculos]) {
        ds.vehicleCounts = countVehiclesByInstitution(byCollection[COLLECTIONS.vehiculos]);
        ds.vehiculos = { ...ds.vehiculos, vehicles: [] };   // el conteo ya viene en vehicleCounts
    }
    for (const key of list) {
        const bundle = makeBundleDoc(key, buildBundlePayload(key, ds));
        await setDoc(doc(db, 'published_data', key), { ...bundle.data, updatedAt: serverTimestamp() });
    }
    clearPublishPending(list);
}

const PENDING_KEY = 'pia_publish_pending';

export function getPublishPending() {
    try { return JSON.parse(localStorage.getItem(PENDING_KEY) || '[]').filter(k => BUNDLE_KEYS.includes(k)); } catch { return []; }
}

function setPublishPending(list) {
    localStorage.setItem(PENDING_KEY, JSON.stringify([...new Set(list)]));
    window.dispatchEvent(new CustomEvent('pia:publish-pending', { detail: { keys: getPublishPending() } }));
}

function markPublishPending(keys) {
    setPublishPending([...getPublishPending(), ...keys]);
}

function clearPublishPending(keys) {
    const before = getPublishPending();
    const after = before.filter(k => !keys.includes(k));
    if (after.length !== before.length) setPublishPending(after);
}

// ---------------------------------------------------------------------------
// Bitácora
// ---------------------------------------------------------------------------

export function auditRole(user) {
    return user?.role === 'admin' ? 'admin' : `data_operator_${user?.operatorIndex || 1}`;
}

export async function writeAudit(user, entry) {
    const d = auditLogToDoc({
        uid: user.uid,
        email: user.email,
        role: auditRole(user),
        target: `${entry.module || 'sistema'} (FIREBASE)`,
        ...entry
    });
    await setDoc(doc(db, d.collection, d.id), { ...d.data, updatedAt: serverTimestamp() });
}

// ---------------------------------------------------------------------------
// Orquestador
// ---------------------------------------------------------------------------

/**
 * @param {object} p
 * @param {object} p.user usuario autenticado (auth.js)
 * @param {object[]} [p.ops] operaciones relacionales (diffDocs)
 * @param {string[]} [p.bundles] paquetes públicos a regenerar
 * @param {object} [p.audit] { action, module, recordId, details, target? }
 * @returns {Promise<{publishPending: string[]}>}
 */
export async function mutate({ user, ops = [], bundles = [], audit = null }) {
    await commitOps(ops);
    let publishPending = [];
    try {
        await publishBundles(bundles);
    } catch (err) {
        console.error('[PIA] No se pudieron regenerar los paquetes públicos:', err);
        publishPending = bundles;
        markPublishPending(bundles);
    }
    if (audit) {
        try {
            await writeAudit(user, audit);
        } catch (err) {
            console.error('[PIA] No se pudo registrar la bitácora:', err);
        }
    }
    return { publishPending };
}

/** Regenera TODOS los paquetes públicos (botón "Republicar datos públicos"). */
export async function publishAll(user) {
    await loadVehicleDocs({ fresh: true });
    await publishBundles([...BUNDLE_KEYS]);
    await writeAudit(user, {
        action: 'PUBLICACIÓN', module: 'portal', recordId: 'published_data',
        details: `Se regeneraron los ${BUNDLE_KEYS.length} paquetes públicos desde las colecciones relacionales.`
    }).catch(() => {});
}
