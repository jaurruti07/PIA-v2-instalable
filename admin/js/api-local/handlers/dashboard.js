// handlers/dashboard.js - Estadísticas del tablero y bitácora de auditoría.
// Los totales salen de los paquetes públicos (una lectura cada uno), no de leer colecciones completas.

import { COLLECTIONS, auditLogDocToJson, userCanManage, parseBundleDoc } from '../../../../js/firebase/model.js';
import { result } from '../http.js';
import { listPage, listAll, getOne, vehicleCacheSize } from '../store.js';

const AUDIT_FIELD = 'timestamp_iso';

export async function getModules() {
    return result(['canales', 'directorio', 'tableros', 'riesgo', 'portal']);
}

async function bundleItemCount(key) {
    const snap = await getOne('published_data', key).catch(() => null);
    return { count: Number(snap?.itemCount) || 0, payload: snap ? parseBundleDoc(snap) : null };
}

export async function getStats({ user }) {
    const [canales, directorio, tableros, riesgo, vehInst] = await Promise.all(
        ['canales', 'directorio', 'tableros', 'riesgo', 'vehiculos_instituciones'].map(bundleItemCount)
    );
    const riesgo2025 = riesgo.payload?.years?.['2025']?.instituciones?.length ?? riesgo.count;
    const vehiculos = vehicleCacheSize() ?? (vehInst.payload?.catalogInstituciones || [])
        .reduce((n, i) => n + (Number(i.totalVehiculos) || 0), 0);

    let operadores = null;
    if (user.role === 'admin') {
        operadores = (await listAll(COLLECTIONS.usersRoles).catch(() => [])).filter(u => u.status === 'active').length;
    }
    let audit = [];
    if (userCanManage(user, ['audit'])) {
        audit = await listPage(COLLECTIONS.auditLogs, { field: AUDIT_FIELD, size: 500 }).catch(() => []);
    }
    return result({
        modulos: 6,
        registros: canales.count + directorio.count + tableros.count + riesgo2025 + vehiculos,
        operadoresAutorizados: operadores,
        instituciones: directorio.count,
        canales: canales.count,
        tableros: tableros.count,
        riesgo: riesgo2025,
        vehiculos,
        institucionesVehiculos: vehInst.count,
        creados: audit.filter(a => a.action === 'CREACIÓN').length,
        actualizados: audit.filter(a => a.action === 'ACTUALIZACIÓN').length,
        eliminados: audit.filter(a => a.action === 'ELIMINACIÓN').length,
        storageMode: 'firebase'
    });
}

export async function getRecentAudit({ user }) {
    if (!userCanManage(user, ['audit'])) return result([]);
    const docs = await listPage(COLLECTIONS.auditLogs, { field: AUDIT_FIELD, size: 20 });
    return result(docs.map(auditLogDocToJson));
}

/** GET /api/audit?limit=500&before=<timestamp ISO> -> { items, nextBefore } (más recientes primero). */
export async function getAudit({ query }) {
    const size = Math.max(1, Math.min(500, Number(query.get('limit')) || 500));
    const before = query.get('before') || null;
    const docs = await listPage(COLLECTIONS.auditLogs, { field: AUDIT_FIELD, size, after: before });
    const items = docs.map(auditLogDocToJson);
    return result({ items, nextBefore: docs.length === size ? docs[docs.length - 1][AUDIT_FIELD] : null });
}
