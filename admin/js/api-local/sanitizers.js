// sanitizers.js - Validación de los datos que envía el panel antes de escribir en Firestore.
// Portado de server.js (sanitizeDirectorioMutationPayload, sanitizeTableroMutationPayload,
// sanitizeVehiculoMutationPayload) con los mismos mensajes. Lanza ApiError 400.

import { badRequest, todayIso } from './http.js';
import { normalizeSector } from '../../../js/firebase/model.js';

const URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

function text(v) {
    return String(v ?? '').trim();
}

export function sanitizeDirectorio(src = {}, { isCreate = false } = {}) {
    const out = {};
    if (isCreate || src.nombre_institucion !== undefined) {
        const nombre = text(src.nombre_institucion);
        if (nombre.length < 3) throw badRequest('El nombre de la institución es obligatorio (mínimo 3 caracteres).');
        if (nombre.length > 300) throw badRequest('El nombre de la institución excede el máximo de 300 caracteres.');
        out.nombre_institucion = nombre;
    }
    if (isCreate || src.siglas !== undefined) {
        const siglas = text(src.siglas);
        if (isCreate && !siglas) throw badRequest('Las siglas de la institución son obligatorias.');
        out.siglas = siglas.slice(0, 80);
    }
    if (isCreate || src.sector !== undefined) out.sector = normalizeSector(src.sector);
    if (isCreate || src.correo !== undefined) out.correo = text(src.correo).slice(0, 255);
    if (isCreate || src.telefono !== undefined) out.telefono = text(src.telefono).slice(0, 150);
    if (isCreate || src.direccion !== undefined) out.direccion = text(src.direccion).slice(0, 500);
    if (isCreate || src.horario_atencion !== undefined) out.horario_atencion = text(src.horario_atencion).slice(0, 255);
    if (isCreate || src.sitio_web !== undefined) {
        const web = text(src.sitio_web);
        if (web && !URL_RE.test(web)) throw badRequest('El sitio web institucional debe iniciar con http:// o https://.');
        if (web.length > 500) throw badRequest('El sitio web institucional excede el máximo de 500 caracteres.');
        out.sitio_web = web;
    }
    if (isCreate || src.latitud !== undefined) out.latitud = Number.isFinite(Number(src.latitud)) ? Number(src.latitud) : 0;
    if (isCreate || src.longitud !== undefined) out.longitud = Number.isFinite(Number(src.longitud)) ? Number(src.longitud) : 0;

    const links = (list, label) => {
        const clean = (Array.isArray(list) ? list : []).map(text).filter(Boolean).slice(0, 5);
        for (const url of clean) {
            if (!URL_RE.test(url)) throw badRequest(`El enlace de ${label} '${url}' debe iniciar con http:// o https://.`);
        }
        return clean;
    };
    if (isCreate || src.enlaces_solicitud !== undefined) out.enlaces_solicitud = links(src.enlaces_solicitud, 'solicitud en línea');
    if (isCreate || src.enlaces_oficio !== undefined) out.enlaces_oficio = links(src.enlaces_oficio, 'información de oficio');
    if (isCreate || src.solicitud_en_linea !== undefined || src.enlaces_solicitud !== undefined) {
        out.solicitud_en_linea = Boolean(src.solicitud_en_linea) || (out.enlaces_solicitud?.length > 0);
    }
    if (isCreate || src.informacion_publica_oficio !== undefined || src.enlaces_oficio !== undefined) {
        out.informacion_publica_oficio = Boolean(src.informacion_publica_oficio) || (out.enlaces_oficio?.length > 0);
    }
    out.ultima_actualizacion = todayIso();
    return out;
}

export function sanitizeTablero(src = {}, { isCreate = false } = {}) {
    const out = {};
    if (isCreate || src.nombre_institucion !== undefined) {
        const nombre = text(src.nombre_institucion);
        if (nombre.length < 3) throw badRequest('El nombre de la institución es obligatorio (mínimo 3 caracteres).');
        if (nombre.length > 300) throw badRequest('El nombre de la institución excede el máximo de 300 caracteres.');
        out.nombre_institucion = nombre;
    }
    if (isCreate || src.siglas !== undefined) out.siglas = text(src.siglas).slice(0, 80);
    if (isCreate || src.tipo_dependencia !== undefined) {
        out.tipo_dependencia = text(src.tipo_dependencia || 'Otras dependencias').slice(0, 150) || 'Otras dependencias';
    }
    if (isCreate || src.dependencia !== undefined) {
        const dep = text(src.dependencia);
        if (dep.length > 300) throw badRequest('La dependencia excede el máximo de 300 caracteres.');
        out.dependencia = dep;
    }
    if (isCreate || src.link_tablero !== undefined) {
        const link = text(src.link_tablero);
        if (isCreate && !link) throw badRequest('La URL del tablero es obligatoria.');
        if (link && !URL_RE.test(link)) throw badRequest('La URL del tablero debe iniciar con http:// o https://.');
        if (link.length > 600) throw badRequest('La URL del tablero excede el máximo de 600 caracteres.');
        out.link_tablero = link;
    }
    if (isCreate || src.descripcion !== undefined) out.descripcion = text(src.descripcion);
    if (isCreate || src.estado !== undefined) out.estado = text(src.estado || 'Disponible').slice(0, 60) || 'Disponible';
    out.fecha_actualizacion = todayIso();
    return out;
}

export function sanitizeVehiculo(src = {}, { isCreate = false } = {}) {
    const out = {};
    if (isCreate || src.plate !== undefined) {
        const plate = text(src.plate).toUpperCase();
        if (plate.length < 4) throw badRequest('El número de placa es obligatorio (mínimo 4 caracteres).');
        if (plate.length > 40) throw badRequest('El número de placa excede el máximo de 40 caracteres.');
        out.plate = plate;
    }
    if (isCreate || src.plateType !== undefined) out.plateType = text(src.plateType || 'O').toUpperCase().slice(0, 20) || 'O';
    if (isCreate || src.department !== undefined) {
        const dept = text(src.department);
        if (dept.length < 2) throw badRequest('El nombre de la institución es obligatorio.');
        if (dept.length > 300) throw badRequest('El nombre de la institución excede el máximo de 300 caracteres.');
        out.department = dept;
    }
    if (isCreate || src.tipoInst !== undefined) out.tipoInst = text(src.tipoInst || 'Ministerio').slice(0, 120) || 'Ministerio';
    if (isCreate || src.brand !== undefined) out.brand = text(src.brand).slice(0, 120);
    if (isCreate || src.model !== undefined) out.model = text(src.model).slice(0, 120);
    if (isCreate || src.color !== undefined) out.color = text(src.color).slice(0, 80);
    if (isCreate || src.year !== undefined) {
        const raw = src.year;
        if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
            const y = Number(raw);
            if (!Number.isFinite(y) || y < 1900 || y > 2035) throw badRequest('El año del vehículo debe estar comprendido entre 1900 y 2035.');
            out.year = Math.trunc(y);
        } else if (isCreate) {
            out.year = new Date().getFullYear();
        }
    }
    if (isCreate || src.authorizedUse !== undefined) out.authorizedUse = text(src.authorizedUse).slice(0, 300);
    out.lastUpdate = new Date().toISOString();
    return out;
}

/** Copia sin claves de control ni claves peligrosas. */
export function plainPayload(src = {}) {
    const out = {};
    for (const [k, v] of Object.entries(src && typeof src === 'object' && !Array.isArray(src) ? src : {})) {
        if (['id', '_expectedHash', '__proto__', 'constructor', 'prototype'].includes(k)) continue;
        out[k] = v;
    }
    return out;
}
