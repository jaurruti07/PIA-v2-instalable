// http.js - Utilidades HTTP del adaptador local: errores, respuestas JSON y ETag.

export const STORAGE_SOURCE = 'firebase';

/** Error con código HTTP y cuerpo JSON; el enrutador lo convierte en Response. */
export class ApiError extends Error {
    constructor(status, message, extra = {}) {
        super(message);
        this.status = status;
        this.body = { error: message, ...extra };
    }
}

export const badRequest = (msg, extra) => new ApiError(400, msg, extra);
export const notFound = (msg = 'Registro no encontrado', extra) => new ApiError(404, msg, extra);
export const forbidden = (msg = 'No posee permisos para esta operación.') => new ApiError(403, msg);
export const conflict = (msg = 'Los datos fueron modificados por otro operador. Recargue y vuelva a intentar.') =>
    new ApiError(409, msg, { code: 'CONCURRENCY_CONFLICT' });

/** Resultado de un manejador: cuerpo + estado + cabeceras extra. */
export function result(body, { status = 200, etag = null, headers = {}, publishPending = [] } = {}) {
    return { body, status, etag, headers, publishPending };
}

export function toResponse({ body, status = 200, etag = null, headers = {} }) {
    const h = new Headers({
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-PIA-Storage-Source': STORAGE_SOURCE,
        ...headers
    });
    if (etag) h.set('ETag', `"${etag}"`);
    return new Response(JSON.stringify(body ?? null), { status, headers: h });
}

/** SHA-256 (hex) del JSON de un valor: ETag del módulo para el control de concurrencia. */
export async function hashJson(value) {
    const bytes = new TextEncoder().encode(JSON.stringify(value ?? null));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export function cleanEtag(raw) {
    return String(raw || '').replace(/^W\//, '').replace(/"/g, '').trim();
}

/** Lanza 409 si la solicitud trae If-Match distinto del ETag actual. Sin If-Match no se verifica. */
export async function assertIfMatch(req, currentValue) {
    const expected = cleanEtag(req.headers.get('if-match'));
    if (!expected) return;
    const current = await hashJson(currentValue);
    if (expected !== current) throw conflict();
}

export function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj || {}, key);
}

export function todayIso() {
    return new Date().toISOString().slice(0, 10);
}
