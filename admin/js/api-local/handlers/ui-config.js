// handlers/ui-config.js - /api/admin/ui/* : KPIs, imágenes de fondo e imagen de sección por módulo.
//
// Puerto del bloque "configuración visual" de server.js. La configuración vive en tres colecciones
// (pia_modules_ui_kpis, pia_modules_ui_backgrounds, pia_modules_ui_section_images) con un documento
// por elemento y el campo module_key. Cada escritura toca solo los documentos del módulo editado
// (las reglas exigen permiso sobre el módulo dueño: uiOwnerModule). Un módulo sin documentos muestra
// los valores predeterminados; se guardan completos en la primera edición.
// La subida de archivos y la galería no existen en la versión Firebase (sin servidor ni Storage):
// las imágenes se indican por ruta del sitio (/img/...) o URL https://.

import {
    COLLECTIONS, userCanManage, uiOwnerModule, uiConfigToDocs, docsToUiConfig, docsToPortal
} from '../../../../js/firebase/model.js';
import { badRequest, notFound, forbidden, result, hashJson, assertIfMatch, hasOwn } from '../http.js';
import { loadCollections, listAll, diffDocs, mutate } from '../store.js';

const C = COLLECTIONS;
const UI_COLLECTIONS = [C.uiKpis, C.uiBackgrounds, C.uiSectionImages];
const BUNDLES = ['ui_config'];

const VALID_UI_MODULES = ['portal', 'canales', 'directorio', 'tableros', 'riesgo', 'vehiculos'];

const MODULE_KPI_AUTO_CATALOG = {
    portal: [],
    canales: [
        { key: 'totalCanales', label: 'Total de canales habilitados (dinámico)' },
        { key: 'totalInstituciones', label: 'Instituciones filtradas / registradas (dinámico)' },
        { key: 'totalProtocolos', label: 'Instituciones con protocolo de actuación (dinámico)' }
    ],
    directorio: [
        { key: 'totalInstituciones', label: 'Instituciones registradas / filtradas (dinámico)' },
        { key: 'totalCorreo', label: 'Con correo electrónico (dinámico)' },
        { key: 'totalTelefono', label: 'Con teléfono (dinámico)' },
        { key: 'totalSolicitud', label: 'Con solicitud en línea (dinámico)' },
        { key: 'totalOficio', label: 'Con información de oficio (dinámico)' }
    ],
    tableros: [
        { key: 'totalInstituciones', label: 'Instituciones registradas (dinámico)' },
        { key: 'totalTableros', label: 'Tableros disponibles (dinámico)' },
        { key: 'totalMinisterios', label: 'Ministerios (dinámico)' },
        { key: 'totalSecretarias', label: 'Secretarías (dinámico)' },
        { key: 'totalOtras', label: 'Otras dependencias (dinámico)' }
    ],
    riesgo: [
        { key: 'totalInstituciones', label: 'Instituciones evaluadas en el ciclo (dinámico)' },
        { key: 'pctCumplen', label: 'Porcentaje que cumplen (dinámico)' },
        { key: 'pctEnProceso', label: 'Porcentaje en proceso (dinámico)' },
        { key: 'pctBuenasPracticas', label: 'Buenas prácticas GRC % (dinámico)' },
        { key: 'cicloActivo', label: 'Ciclo / Año seleccionado (dinámico)' }
    ],
    vehiculos: [
        { key: 'kpiCumple', label: 'Cumple 7/7 criterios (dinámico)' },
        { key: 'kpiProceso', label: 'En proceso 1-6 criterios (dinámico)' },
        { key: 'kpiNoCumple', label: 'No cumple 0/7 criterios (dinámico)' }
    ]
};

// Valores predeterminados (copiados de server.js: DEFAULT_MODULES_UI_CONFIG).
const DEFAULT_MODULES_UI_CONFIG = {
    backgrounds: {
        portal: [
            { id: 1, url: '/img/wallpaper_directorio_acceso_ejecutivo.png', titulo: 'Acceso Ejecutivo', activo: true, orden: 1 },
            { id: 2, url: '/img/gobiernoNumerosWall.jpg', titulo: 'Gobierno en Números', activo: true, orden: 2 },
            { id: 3, url: '/img/wallpaperportal2.png', titulo: 'Portal Integridad 2', activo: true, orden: 3 },
            { id: 4, url: '/img/wallpaperportal3.jpg', titulo: 'Portal Integridad 3', activo: true, orden: 4 },
            { id: 5, url: '/img/numeros.png', titulo: 'Datos y Cifras', activo: true, orden: 5 }
        ],
        canales: [
            { id: 1, url: '/img/canalesfondobanner.png', titulo: 'Canales Banner Principal', activo: true, orden: 1 },
            { id: 2, url: '/img/wallpapercanales1.jpg', titulo: 'Canales Fondo 1', activo: true, orden: 2 },
            { id: 3, url: '/img/wallpapercanales4.jpg', titulo: 'Canales Fondo 4', activo: true, orden: 3 },
            { id: 4, url: '/img/wallpapercanales5.jpg', titulo: 'Canales Fondo 5', activo: true, orden: 4 },
            { id: 5, url: '/img/L2.png', titulo: 'Canales Institucional', activo: true, orden: 5 }
        ],
        directorio: [
            { id: 1, url: '/img/directoriov2.2.png', titulo: 'Directorio Principal', activo: true, orden: 1 },
            { id: 2, url: '/img/wallpaperdirectorio.jpg', titulo: 'Directorio Fondo 2', activo: true, orden: 2 },
            { id: 3, url: '/img/wallpaper_directorio_acceso_ejecutivo.png', titulo: 'Acceso Ejecutivo', activo: true, orden: 3 },
            { id: 4, url: '/img/wallpaperportal3.jpg', titulo: 'Portal 3', activo: true, orden: 4 },
            { id: 5, url: '/img/logodirectorio2.png', titulo: 'Directorio Institucional', activo: true, orden: 5 }
        ],
        tableros: [
            { id: 1, url: '/img/gobiernoNumerosWall2.jpg', titulo: 'Gobierno en Números 2', activo: true, orden: 1 },
            { id: 2, url: '/img/gobiernoNumerosWall.jpg', titulo: 'Gobierno en Números 1', activo: true, orden: 2 },
            { id: 3, url: '/img/gobiernoNumerosWall3.jpg', titulo: 'Gobierno en Números 3', activo: true, orden: 3 },
            { id: 4, url: '/img/numeros.png', titulo: 'Indicadores y Cifras', activo: true, orden: 4 }
        ],
        riesgo: [
            { id: 1, url: '/img/gestion-de-riesgo.png', titulo: 'Gestión de Riesgo Principal', activo: true, orden: 1 },
            { id: 2, url: '/img/riesgo.png', titulo: 'Riesgo en la Mira 1', activo: true, orden: 2 },
            { id: 3, url: '/img/riesgo2.png', titulo: 'Riesgo en la Mira 2', activo: true, orden: 3 },
            { id: 4, url: '/img/riesgo3.jpg', titulo: 'Riesgo en la Mira 3', activo: true, orden: 4 }
        ],
        vehiculos: [
            { id: 1, url: '/img/vehiculosOficiales.png', titulo: 'Vehículos Oficiales', activo: true, orden: 1 },
            { id: 2, url: '/img/vehiculo1.jpg', titulo: 'Vehículos Fondo 1', activo: true, orden: 2 },
            { id: 3, url: '/img/vehiculos2.jpg', titulo: 'Vehículos Fondo 2', activo: true, orden: 3 },
            { id: 4, url: '/img/vehiculos3.jpg', titulo: 'Vehículos Fondo 3', activo: true, orden: 4 },
            { id: 5, url: '/img/vehiculos4.png', titulo: 'Vehículos Fondo 4', activo: true, orden: 5 }
        ]
    },
    sectionImages: {
        portal: {
            porqueExiste: '/img/wallpaperdirectorio.jpg'
        }
    },
    kpis: {
        canales: [
            { id: 1, clave: 'totalCanales', modoValor: 'auto', autoKey: 'totalCanales', valor: '0', sufijo: '', titulo: 'Canales disponibles', descripcion: 'Total de canales habilitados por las instituciones del Organismo Ejecutivo para recepcionar denuncias administrativas.', icono: 'fas fa-phone-alt', activo: true, orden: 1 },
            { id: 2, clave: 'totalInstituciones', modoValor: 'auto', autoKey: 'totalInstituciones', valor: '0', sufijo: '', titulo: 'Instituciones', descripcion: 'Cantidad total de dependencias e instituciones del Organismo Ejecutivo registradas en este directorio.', icono: 'fas fa-building', activo: true, orden: 2 },
            { id: 3, clave: 'totalProtocolos', modoValor: 'auto', autoKey: 'totalProtocolos', valor: '0', sufijo: '', titulo: 'Instituciones con protocolo de actuación', descripcion: 'Instituciones del Organismo Ejecutivo que cuentan con un protocolo interno formalizado para tramitar denuncias administrativas.', icono: 'fas fa-file-contract', activo: true, orden: 3, requiresConfigFlag: 'showProtocolos' },
            { id: 4, clave: 'accesoContinuo', modoValor: 'manual', autoKey: null, valor: '24/7', sufijo: '', titulo: 'Acceso continuo', descripcion: 'Portal disponible en línea las 24 horas del día, los 7 días de la semana, para consultar los medios oficiales de denuncia.', icono: 'fas fa-clock', activo: true, orden: 4 },
            { id: 5, clave: 'segura', modoValor: 'manual', autoKey: null, valor: '100', sufijo: '%', titulo: 'Segura', descripcion: 'Consulta pública sin registro previo y acceso directo a los canales oficiales de cada entidad bajo resguardo confidencial.', icono: 'fas fa-shield-alt', activo: true, orden: 5 },
            { id: 6, clave: 'actualizada', modoValor: 'manual', autoKey: null, valor: '100', sufijo: '%', titulo: 'Actualizada', descripcion: 'Directorio en revisión continua conforme las instituciones reportan cambios en sus puntos y medios de atención.', icono: 'fas fa-sync-alt', activo: true, orden: 6 },
            { id: 7, clave: 'validada', modoValor: 'manual', autoKey: null, valor: 'Validada', sufijo: '', titulo: 'Datos validados por CNC', descripcion: 'Información verificada por la Comisión Nacional contra la Corrupción en coordinación con las Instancias de Asuntos de Probidad.', icono: 'fas fa-user-secret', activo: true, orden: 7 }
        ],
        directorio: [
            { id: 1, clave: 'totalInstituciones', modoValor: 'auto', autoKey: 'totalInstituciones', valor: '0', sufijo: '', titulo: 'Instituciones registradas', descripcion: 'Dependencias del Organismo Ejecutivo incluidas en el directorio', icono: 'fas fa-building', activo: true, orden: 1 },
            { id: 2, clave: 'totalCorreo', modoValor: 'auto', autoKey: 'totalCorreo', valor: '0', sufijo: '', titulo: 'Con correo electrónico', descripcion: 'Unidades con dirección electrónica oficial de contacto', icono: 'fas fa-envelope', activo: true, orden: 2 },
            { id: 3, clave: 'totalTelefono', modoValor: 'auto', autoKey: 'totalTelefono', valor: '0', sufijo: '', titulo: 'Con teléfono', descripcion: 'Instituciones con línea telefónica de atención ciudadana', icono: 'fas fa-phone-alt', activo: true, orden: 3 },
            { id: 4, clave: 'totalSolicitud', modoValor: 'auto', autoKey: 'totalSolicitud', valor: '0', sufijo: '', titulo: 'Con solicitud en línea', descripcion: 'Cuentan con portal o formulario digital de acceso', icono: 'fas fa-globe', activo: true, orden: 4 },
            { id: 5, clave: 'totalOficio', modoValor: 'auto', autoKey: 'totalOficio', valor: '0', sufijo: '', titulo: 'Con información de oficio', descripcion: 'Disponen de enlace directo a su sección de información pública', icono: 'fas fa-file-alt', activo: true, orden: 5 }
        ],
        tableros: [
            { id: 1, clave: 'totalInstituciones', modoValor: 'auto', autoKey: 'totalInstituciones', valor: '0', sufijo: '', titulo: 'Instituciones registradas', descripcion: 'Entidades públicas integradas en la plataforma', icono: 'fas fa-building', activo: true, orden: 1 },
            { id: 2, clave: 'totalTableros', modoValor: 'auto', autoKey: 'totalTableros', valor: '0', sufijo: '', titulo: 'Tableros disponibles', descripcion: 'Tableros interactivos de rendición de cuentas publicados', icono: 'fas fa-table', activo: true, orden: 2 },
            { id: 3, clave: 'totalMinisterios', modoValor: 'auto', autoKey: 'totalMinisterios', valor: '0', sufijo: '', titulo: 'Ministerios', descripcion: 'Ministerios del Organismo Ejecutivo con tablero activo', icono: 'fas fa-university', activo: true, orden: 3 },
            { id: 4, clave: 'totalSecretarias', modoValor: 'auto', autoKey: 'totalSecretarias', valor: '0', sufijo: '', titulo: 'Secretarías', descripcion: 'Secretarías de la Presidencia con publicación activa', icono: 'fas fa-file-signature', activo: true, orden: 4 },
            { id: 5, clave: 'totalOtras', modoValor: 'auto', autoKey: 'totalOtras', valor: '0', sufijo: '', titulo: 'Otras dependencias', descripcion: 'Gobernaciones y dependencias descentralizadas', icono: 'fas fa-sitemap', activo: true, orden: 5 }
        ],
        riesgo: [
            { id: 1, clave: 'totalInstituciones', modoValor: 'auto', autoKey: 'totalInstituciones', valor: '0', sufijo: '', titulo: 'Instituciones', descripcion: 'Instituciones evaluadas en el ciclo de gestión de riesgos', icono: 'fas fa-building', activo: true, orden: 1 },
            { id: 2, clave: 'pctCumplen', modoValor: 'auto', autoKey: 'pctCumplen', valor: '0', sufijo: '%', titulo: 'Cumplen', descripcion: 'Instituciones que cumplen el lineamiento completo', icono: 'fas fa-check-circle', activo: true, orden: 2 },
            { id: 3, clave: 'pctEnProceso', modoValor: 'auto', autoKey: 'pctEnProceso', valor: '0', sufijo: '%', titulo: 'En proceso', descripcion: 'Instituciones en fase de implementación o cumplimiento parcial', icono: 'fas fa-spinner', activo: true, orden: 3 },
            { id: 4, clave: 'pctBuenasPracticas', modoValor: 'auto', autoKey: 'pctBuenasPracticas', valor: '0', sufijo: '%', titulo: 'Buenas prácticas GRC', descripcion: 'Adopción voluntaria de buenas prácticas de gestión de riesgos', icono: 'fas fa-star', activo: true, orden: 4 },
            { id: 5, clave: 'cicloActivo', modoValor: 'auto', autoKey: 'cicloActivo', valor: '2025', sufijo: '', titulo: 'Ciclo activo', descripcion: 'Año de evaluación seleccionado en la consulta', icono: 'fas fa-clock', activo: true, orden: 5 }
        ],
        vehiculos: [
            { id: 1, clave: 'kpiCumple', modoValor: 'auto', autoKey: 'kpiCumple', valor: '0', sufijo: '', titulo: 'Cumple (7/7)', descripcion: 'Instituciones que cumplen los 7 criterios evaluados', icono: 'fas fa-check-circle', activo: true, orden: 1 },
            { id: 2, clave: 'kpiProceso', modoValor: 'auto', autoKey: 'kpiProceso', valor: '0', sufijo: '', titulo: 'En proceso (1-6)', descripcion: 'Instituciones con cumplimiento parcial de criterios', icono: 'fas fa-clock', activo: true, orden: 2 },
            { id: 3, clave: 'kpiNoCumple', modoValor: 'auto', autoKey: 'kpiNoCumple', valor: '0', sufijo: '', titulo: 'No cumple (0/7)', descripcion: 'Instituciones sin criterios cumplidos registrados', icono: 'fas fa-times-circle', activo: true, orden: 3 }
        ]
    }
};

const clone = v => JSON.parse(JSON.stringify(v));

// ---------------------------------------------------------------------------
// Validación y normalización (idénticas a server.js)
// ---------------------------------------------------------------------------

const PORTAL_ICON_REGEX = /^fa(?:s|r|b|l|d|ss|sr)?\s+fa-[a-z0-9-]+$/i;

function normalizePortalIconClass(rawIcon, fallback = 'fas fa-chart-line') {
    const cleaned = String(rawIcon || '').trim().replace(/\s+/g, ' ');
    if (!cleaned) return fallback;
    if (PORTAL_ICON_REGEX.test(cleaned)) return cleaned.toLowerCase();
    if (/^fa-[a-z0-9-]+$/i.test(cleaned)) return `fas ${cleaned.toLowerCase()}`;
    return fallback;
}

function isValidPortalIconInput(rawIcon) {
    const cleaned = String(rawIcon || '').trim().replace(/\s+/g, ' ');
    return PORTAL_ICON_REGEX.test(cleaned) || /^fa-[a-z0-9-]+$/i.test(cleaned);
}

/** Ruta del sitio (/img/... o /uploads/backgrounds/... heredadas) o URL https://. */
function isValidBackgroundImageUrl(rawUrl) {
    const val = String(rawUrl || '').trim();
    if (!val || val.length > 500 || /[\s"'`<>()\\;]/.test(val) || val.includes('..')) return false;
    if (/^\/(?:img|uploads\/backgrounds)\/[a-zA-Z0-9._-]+\.(?:png|jpe?g|webp)$/i.test(val)) return true;
    try {
        return new URL(val).protocol === 'https:';
    } catch (_) {
        return false;
    }
}

function normalizeUiKpiList(moduleKey, rawList) {
    const defaults = DEFAULT_MODULES_UI_CONFIG.kpis[moduleKey] || [];
    const source = (Array.isArray(rawList) && rawList.length > 0) ? rawList : defaults;
    const allowedAuto = new Set((MODULE_KPI_AUTO_CATALOG[moduleKey] || []).map(a => a.key));
    const seenIds = new Set();
    let maxId = source.reduce((acc, item) => Math.max(acc, Number(item?.id) || 0), 0);

    return source
        .map((item, idx) => {
            const m = (item && typeof item === 'object') ? item : {};
            let id = Number.isFinite(Number(m.id)) && Number(m.id) > 0 ? Math.round(Number(m.id)) : (idx + 1);
            if (seenIds.has(id)) {
                maxId += 1;
                id = maxId;
            }
            seenIds.add(id);
            const requestedAutoKey = m.autoKey && allowedAuto.has(String(m.autoKey)) ? String(m.autoKey) : null;
            const modoValor = (m.modoValor === 'auto' && requestedAutoKey) ? 'auto' : 'manual';
            const valStr = m.valor !== undefined && m.valor !== null ? String(m.valor).trim().slice(0, 40) : '0';
            const normalized = {
                id,
                clave: String(m.clave || `kpi_${id}`).trim().slice(0, 60),
                modoValor,
                autoKey: modoValor === 'auto' ? requestedAutoKey : null,
                valor: valStr === '' ? '0' : valStr,
                sufijo: String(m.sufijo ?? '').trim().slice(0, 12),
                titulo: String(m.titulo || `Indicador ${idx + 1}`).trim().slice(0, 120),
                descripcion: String(m.descripcion ?? '').trim().slice(0, 240),
                icono: normalizePortalIconClass(m.icono, 'fas fa-chart-line'),
                activo: m.activo !== false,
                orden: Number.isFinite(Number(m.orden)) ? Number(m.orden) : (idx + 1)
            };
            if (m.requiresConfigFlag) normalized.requiresConfigFlag = String(m.requiresConfigFlag).slice(0, 40);
            return normalized;
        })
        .sort((a, b) => (a.orden - b.orden) || (a.id - b.id))
        .map((m, idx) => ({ ...m, orden: idx + 1 }));
}

function normalizeBackgroundList(moduleKey, rawList) {
    const defaults = DEFAULT_MODULES_UI_CONFIG.backgrounds[moduleKey] || [];
    const source = (Array.isArray(rawList) && rawList.length > 0) ? rawList : defaults;
    const seenIds = new Set();
    let maxId = source.reduce((acc, item) => Math.max(acc, Number(item?.id) || 0), 0);

    return source
        .map((item, idx) => {
            const b = (item && typeof item === 'object') ? item : {};
            let id = Number.isFinite(Number(b.id)) && Number(b.id) > 0 ? Math.round(Number(b.id)) : (idx + 1);
            if (seenIds.has(id)) {
                maxId += 1;
                id = maxId;
            }
            seenIds.add(id);
            const url = isValidBackgroundImageUrl(b.url) ? String(b.url).trim() : (defaults[0]?.url || '/img/wallpaperportal2.png');
            return {
                id,
                url,
                titulo: String(b.titulo || `Fondo ${idx + 1}`).trim().slice(0, 100),
                activo: b.activo !== false,
                orden: Number.isFinite(Number(b.orden)) ? Number(b.orden) : (idx + 1)
            };
        })
        .sort((a, b) => (a.orden - b.orden) || (a.id - b.id))
        .map((b, idx) => ({ ...b, orden: idx + 1 }));
}

function normalizeSectionImages(moduleKey, raw) {
    if (moduleKey !== 'portal') return {};
    const val = raw?.porqueExiste;
    return {
        porqueExiste: isValidBackgroundImageUrl(val) ? String(val).trim() : DEFAULT_MODULES_UI_CONFIG.sectionImages.portal.porqueExiste
    };
}

function validateModuleKpiPayload(moduleKey, body = {}, isPartial = false) {
    const errors = [];
    if (!isPartial || hasOwn(body, 'titulo')) {
        const titulo = String(body.titulo || '').trim();
        if (titulo.length < 2 || titulo.length > 120) errors.push('El título del KPI es obligatorio (entre 2 y 120 caracteres).');
    }
    const allowedAuto = new Set((MODULE_KPI_AUTO_CATALOG[moduleKey] || []).map(a => a.key));
    const modoValor = hasOwn(body, 'modoValor') ? body.modoValor : null;
    if (modoValor !== null && modoValor !== 'auto' && modoValor !== 'manual') {
        errors.push('El modo de valor debe ser "auto" o "manual".');
    }
    if (modoValor === 'auto') {
        if (!allowedAuto.has(String(body.autoKey || '').trim())) {
            errors.push('La fuente dinámica (autoKey) seleccionada no pertenece a este módulo.');
        }
    } else if (!isPartial || hasOwn(body, 'valor')) {
        const valStr = String(body.valor ?? '').trim();
        if (!valStr || valStr.length > 40) errors.push('El valor del KPI es obligatorio (máximo 40 caracteres).');
    }
    if (hasOwn(body, 'descripcion') && String(body.descripcion || '').trim().length > 240) {
        errors.push('El texto debajo del KPI no puede exceder los 240 caracteres.');
    }
    if (hasOwn(body, 'sufijo') && String(body.sufijo || '').trim().length > 12) {
        errors.push('El sufijo no puede exceder los 12 caracteres.');
    }
    if (hasOwn(body, 'icono') && !isValidPortalIconInput(body.icono)) {
        errors.push('El ícono debe ser una clase FontAwesome válida (ejemplo: "fas fa-chart-line").');
    }
    if (hasOwn(body, 'activo') && typeof body.activo !== 'boolean') {
        errors.push('El estado "activo" debe ser booleano.');
    }
    return errors;
}

function validateBackgroundSlidePayload(body = {}, isPartial = false) {
    const errors = [];
    if ((!isPartial || hasOwn(body, 'url')) && !isValidBackgroundImageUrl(body.url)) {
        errors.push('La ruta o URL de la imagen de fondo no es válida. Debe ser una imagen del sitio (/img/...) o una URL https:// válida.');
    }
    if (hasOwn(body, 'titulo') && String(body.titulo || '').trim().length > 100) {
        errors.push('El título descriptivo del fondo no puede exceder los 100 caracteres.');
    }
    if (hasOwn(body, 'activo') && typeof body.activo !== 'boolean') {
        errors.push('El estado "activo" debe ser booleano.');
    }
    return errors;
}

function throwIfErrors(errors) {
    if (errors.length > 0) throw badRequest(errors.join(' '));
}

// ---------------------------------------------------------------------------
// Lectura y escritura por módulo
// ---------------------------------------------------------------------------

/** Valida el módulo y el permiso del operador (checkUiModuleAccess de server.js). */
function moduleKeyOf(user, rawKey) {
    const mod = String(rawKey || '').trim().toLowerCase();
    if (!VALID_UI_MODULES.includes(mod)) throw badRequest('Módulo de interfaz no reconocido.');
    if (!userCanManage(user, [uiOwnerModule(mod)])) {
        throw forbidden(`No posee permisos asignados para configurar el módulo "${mod}".`);
    }
    return mod;
}

/** Documentos de las tres colecciones de UI: { colección: [data] }. */
function loadUiDocs() {
    return loadCollections(UI_COLLECTIONS);
}

/** Configuración normalizada de un módulo a partir de los documentos. */
function moduleView(mod, docs) {
    const forMod = col => (docs[col] || []).filter(d => d.module_key === mod);
    const cfg = docsToUiConfig(forMod(C.uiKpis), forMod(C.uiBackgrounds), forMod(C.uiSectionImages));
    return {
        kpis: mod === 'portal' ? [] : normalizeUiKpiList(mod, cfg.kpis[mod]),
        backgrounds: normalizeBackgroundList(mod, cfg.backgrounds[mod]),
        sectionImages: normalizeSectionImages(mod, cfg.sectionImages[mod])
    };
}

async function loadModule(mod) {
    const docs = await loadUiDocs();
    const view = moduleView(mod, docs);
    return { docs, view, etag: await hashJson(view) };
}

/**
 * Reemplaza la parte `part` ('kpis' | 'backgrounds' | 'sectionImages') de un módulo y escribe solo
 * los documentos que cambian. Devuelve la vista nueva, su ETag y los paquetes pendientes.
 */
async function writeModule({ user, mod, docs, next, parts, audit }) {
    const colOf = { kpis: C.uiKpis, backgrounds: C.uiBackgrounds, sectionImages: C.uiSectionImages };
    const collections = parts.map(p => colOf[p]);
    const desired = uiConfigToDocs({
        kpis: parts.includes('kpis') ? { [mod]: next.kpis } : {},
        backgrounds: parts.includes('backgrounds') ? { [mod]: next.backgrounds } : {},
        sectionImages: parts.includes('sectionImages') ? { [mod]: next.sectionImages } : {},
        updatedBy: user.email
    });
    const current = Object.fromEntries(collections.map(c => [c, (docs[c] || []).filter(d => d.module_key === mod)]));
    const ops = diffDocs(current, desired, collections);
    const { publishPending } = await mutate({
        user,
        ops,
        bundles: ops.length ? BUNDLES : [],
        audit: { ...audit, module: mod }
    });

    // Vista resultante: documentos de otros módulos intactos + los deseados de este módulo.
    const after = { ...docs };
    for (const c of collections) {
        after[c] = [
            ...(docs[c] || []).filter(d => d.module_key !== mod),
            ...desired.filter(d => d.collection === c).map(d => d.data)
        ];
    }
    const view = moduleView(mod, after);
    return { view, etag: await hashJson(view), publishPending };
}

function reorderList(list, orderedIds) {
    const byId = new Map(list.map(k => [String(k.id), k]));
    const reordered = [];
    const used = new Set();
    orderedIds.forEach(rawId => {
        const key = String(rawId);
        if (byId.has(key) && !used.has(key)) {
            used.add(key);
            reordered.push({ ...byId.get(key), orden: reordered.length + 1 });
        }
    });
    list.forEach(k => {
        if (!used.has(String(k.id))) reordered.push({ ...k, orden: reordered.length + 1 });
    });
    return reordered;
}

function parseId(raw, msg) {
    const id = Number(raw);
    if (!Number.isFinite(id) || id <= 0) throw badRequest(msg);
    return id;
}

function rejectPortalKpis(mod, msg) {
    if (mod === 'portal') throw badRequest(msg);
}

// ---------------------------------------------------------------------------
// Manejadores
// ---------------------------------------------------------------------------

export async function get({ params, user }) {
    const mod = moduleKeyOf(user, params.module);
    const { view, etag } = await loadModule(mod);
    let kpis = view.kpis;
    if (mod === 'portal') {
        kpis = docsToPortal(await listAll(C.portalMetricas)).metricas;
    }
    return result({
        success: true,
        module: mod,
        kpis,
        backgrounds: view.backgrounds,
        sectionImages: view.sectionImages,
        autoKeysCatalog: MODULE_KPI_AUTO_CATALOG[mod] || [],
        updatedAt: null,
        updatedBy: null
    }, { etag });
}

export async function createKpi(ctx) {
    const { params, user, req } = ctx;
    const mod = moduleKeyOf(user, params.module);
    rejectPortalKpis(mod, 'Para el Portal Principal utilice /api/admin/portal/metricas.');
    const body = (await ctx.body()) || {};
    throwIfErrors(validateModuleKpiPayload(mod, body, false));

    const { docs, view } = await loadModule(mod);
    await assertIfMatch(req, view);
    const list = view.kpis;
    const nextId = list.reduce((max, k) => Math.max(max, Number(k.id) || 0), 0) + 1;
    const modoValor = body.modoValor === 'auto' ? 'auto' : 'manual';
    const newKpi = {
        id: nextId,
        clave: `custom_${nextId}`,
        modoValor,
        autoKey: modoValor === 'auto' ? String(body.autoKey).trim() : null,
        valor: modoValor === 'auto' ? '0' : String(body.valor).trim().slice(0, 40),
        sufijo: String(body.sufijo ?? '').trim().slice(0, 12),
        titulo: String(body.titulo).trim().slice(0, 120),
        descripcion: String(body.descripcion ?? '').trim().slice(0, 240),
        icono: normalizePortalIconClass(body.icono, 'fas fa-chart-line'),
        activo: body.activo !== undefined ? Boolean(body.activo) : true,
        orden: Number.isFinite(Number(body.orden)) && Number(body.orden) > 0 ? Number(body.orden) : (list.length + 1)
    };
    const next = { ...view, kpis: normalizeUiKpiList(mod, [...list, newKpi]) };
    const saved = next.kpis.find(k => k.id === nextId) || newKpi;
    const w = await writeModule({
        user, mod, docs, next, parts: ['kpis'],
        audit: { action: 'CREACIÓN', recordId: String(nextId), details: `Nuevo KPI creado en módulo '${mod}': '${saved.titulo}'` }
    });
    return result({ success: true, kpi: saved, kpis: w.view.kpis }, { status: 201, etag: w.etag, publishPending: w.publishPending });
}

export async function reorderKpis(ctx) {
    const { params, user, req } = ctx;
    const mod = moduleKeyOf(user, params.module);
    rejectPortalKpis(mod, 'Para el Portal Principal utilice /api/admin/portal/metricas/reorder.');
    const orderedIds = (await ctx.body())?.orderedIds;
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) throw badRequest('Debe enviar el arreglo "orderedIds".');

    const { docs, view } = await loadModule(mod);
    await assertIfMatch(req, view);
    const next = { ...view, kpis: normalizeUiKpiList(mod, reorderList(view.kpis, orderedIds)) };
    const w = await writeModule({
        user, mod, docs, next, parts: ['kpis'],
        audit: { action: 'ACTUALIZACIÓN', recordId: 'kpis_reorder', details: `Orden de KPIs del módulo '${mod}' actualizado` }
    });
    return result({ success: true, kpis: w.view.kpis }, { etag: w.etag, publishPending: w.publishPending });
}

export async function updateKpi(ctx) {
    const { params, user, req } = ctx;
    const mod = moduleKeyOf(user, params.module);
    rejectPortalKpis(mod, 'Para el Portal Principal utilice /api/admin/portal/metricas/:id.');
    const kpiId = parseId(params.id, 'ID de KPI inválido.');
    const body = (await ctx.body()) || {};
    throwIfErrors(validateModuleKpiPayload(mod, body, true));

    const { docs, view } = await loadModule(mod);
    await assertIfMatch(req, view);
    const list = view.kpis;
    const idx = list.findIndex(k => Number(k.id) === kpiId);
    if (idx === -1) throw notFound('KPI no encontrado.');
    const prev = list[idx];
    const nextModo = hasOwn(body, 'modoValor') ? body.modoValor : prev.modoValor;
    const nextAutoKey = nextModo === 'auto'
        ? (hasOwn(body, 'autoKey') ? String(body.autoKey).trim() : prev.autoKey)
        : null;
    const updated = {
        ...prev,
        modoValor: nextModo,
        autoKey: nextAutoKey,
        valor: hasOwn(body, 'valor') ? String(body.valor).trim().slice(0, 40) : prev.valor,
        sufijo: hasOwn(body, 'sufijo') ? String(body.sufijo || '').trim().slice(0, 12) : prev.sufijo,
        titulo: hasOwn(body, 'titulo') ? String(body.titulo).trim().slice(0, 120) : prev.titulo,
        descripcion: hasOwn(body, 'descripcion') ? String(body.descripcion || '').trim().slice(0, 240) : prev.descripcion,
        icono: hasOwn(body, 'icono') ? normalizePortalIconClass(body.icono, prev.icono) : prev.icono,
        activo: hasOwn(body, 'activo') ? Boolean(body.activo) : prev.activo,
        orden: hasOwn(body, 'orden') && Number.isFinite(Number(body.orden)) ? Number(body.orden) : prev.orden
    };
    const nextList = [...list];
    nextList[idx] = updated;
    const next = { ...view, kpis: normalizeUiKpiList(mod, nextList) };
    const saved = next.kpis.find(k => Number(k.id) === kpiId) || updated;
    const w = await writeModule({
        user, mod, docs, next, parts: ['kpis'],
        audit: { action: 'ACTUALIZACIÓN', recordId: String(kpiId), details: `KPI #${kpiId} ('${saved.titulo}') actualizado en módulo '${mod}'` }
    });
    return result({ success: true, kpi: saved, kpis: w.view.kpis }, { etag: w.etag, publishPending: w.publishPending });
}

export async function deleteKpi({ params, user, req }) {
    const mod = moduleKeyOf(user, params.module);
    rejectPortalKpis(mod, 'Para el Portal Principal utilice /api/admin/portal/metricas/:id.');
    const kpiId = parseId(params.id, 'ID de KPI inválido.');

    const { docs, view } = await loadModule(mod);
    await assertIfMatch(req, view);
    const target = view.kpis.find(k => Number(k.id) === kpiId);
    if (!target) throw notFound('KPI no encontrado.');
    if (view.kpis.length <= 1) throw badRequest('Debe permanecer al menos un KPI registrado en el módulo.');
    const next = { ...view, kpis: normalizeUiKpiList(mod, view.kpis.filter(k => Number(k.id) !== kpiId)) };
    const w = await writeModule({
        user, mod, docs, next, parts: ['kpis'],
        audit: { action: 'ELIMINACIÓN', recordId: String(kpiId), details: `KPI #${kpiId} ('${target.titulo}') eliminado del módulo '${mod}'` }
    });
    return result({ success: true, kpis: w.view.kpis }, { etag: w.etag, publishPending: w.publishPending });
}

export async function createBackground(ctx) {
    const { params, user, req } = ctx;
    const mod = moduleKeyOf(user, params.module);
    const body = (await ctx.body()) || {};
    throwIfErrors(validateBackgroundSlidePayload(body, false));

    const { docs, view } = await loadModule(mod);
    await assertIfMatch(req, view);
    const list = view.backgrounds;
    const nextId = list.reduce((max, b) => Math.max(max, Number(b.id) || 0), 0) + 1;
    const newSlide = {
        id: nextId,
        url: String(body.url).trim(),
        titulo: String(body.titulo || `Fondo ${nextId}`).trim().slice(0, 100),
        activo: body.activo !== undefined ? Boolean(body.activo) : true,
        orden: Number.isFinite(Number(body.orden)) && Number(body.orden) > 0 ? Number(body.orden) : (list.length + 1)
    };
    const next = { ...view, backgrounds: normalizeBackgroundList(mod, [...list, newSlide]) };
    const saved = next.backgrounds.find(b => b.id === nextId) || newSlide;
    const w = await writeModule({
        user, mod, docs, next, parts: ['backgrounds'],
        audit: { action: 'CREACIÓN', recordId: String(nextId), details: `Imagen de fondo agregada en '${mod}': ${saved.url}` }
    });
    return result({ success: true, background: saved, backgrounds: w.view.backgrounds }, { status: 201, etag: w.etag, publishPending: w.publishPending });
}

export async function reorderBackgrounds(ctx) {
    const { params, user, req } = ctx;
    const mod = moduleKeyOf(user, params.module);
    const orderedIds = (await ctx.body())?.orderedIds;
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) throw badRequest('Debe enviar el arreglo "orderedIds".');

    const { docs, view } = await loadModule(mod);
    await assertIfMatch(req, view);
    const next = { ...view, backgrounds: normalizeBackgroundList(mod, reorderList(view.backgrounds, orderedIds)) };
    const w = await writeModule({
        user, mod, docs, next, parts: ['backgrounds'],
        audit: { action: 'ACTUALIZACIÓN', recordId: 'backgrounds_reorder', details: `Orden de imágenes de fondo actualizado en '${mod}'` }
    });
    return result({ success: true, backgrounds: w.view.backgrounds }, { etag: w.etag, publishPending: w.publishPending });
}

export async function updateBackground(ctx) {
    const { params, user, req } = ctx;
    const mod = moduleKeyOf(user, params.module);
    const bgId = parseId(params.id, 'ID de fondo inválido.');
    const body = (await ctx.body()) || {};
    throwIfErrors(validateBackgroundSlidePayload(body, true));

    const { docs, view } = await loadModule(mod);
    await assertIfMatch(req, view);
    const list = view.backgrounds;
    const idx = list.findIndex(b => Number(b.id) === bgId);
    if (idx === -1) throw notFound('Imagen de fondo no encontrada.');
    const prev = list[idx];
    const updated = {
        ...prev,
        url: hasOwn(body, 'url') ? String(body.url).trim() : prev.url,
        titulo: hasOwn(body, 'titulo') ? String(body.titulo || '').trim().slice(0, 100) : prev.titulo,
        activo: hasOwn(body, 'activo') ? Boolean(body.activo) : prev.activo,
        orden: hasOwn(body, 'orden') && Number.isFinite(Number(body.orden)) ? Number(body.orden) : prev.orden
    };
    const nextList = [...list];
    nextList[idx] = updated;
    const next = { ...view, backgrounds: normalizeBackgroundList(mod, nextList) };
    const saved = next.backgrounds.find(b => Number(b.id) === bgId) || updated;
    const w = await writeModule({
        user, mod, docs, next, parts: ['backgrounds'],
        audit: { action: 'ACTUALIZACIÓN', recordId: String(bgId), details: `Imagen de fondo #${bgId} actualizada en '${mod}'` }
    });
    return result({ success: true, background: saved, backgrounds: w.view.backgrounds }, { etag: w.etag, publishPending: w.publishPending });
}

export async function deleteBackground({ params, user, req }) {
    const mod = moduleKeyOf(user, params.module);
    const bgId = parseId(params.id, 'ID de fondo inválido.');

    const { docs, view } = await loadModule(mod);
    await assertIfMatch(req, view);
    const target = view.backgrounds.find(b => Number(b.id) === bgId);
    if (!target) throw notFound('Imagen de fondo no encontrada.');
    if (view.backgrounds.length <= 1) throw badRequest('Debe permanecer al menos una imagen de fondo configurada.');
    const next = { ...view, backgrounds: normalizeBackgroundList(mod, view.backgrounds.filter(b => Number(b.id) !== bgId)) };
    const w = await writeModule({
        user, mod, docs, next, parts: ['backgrounds'],
        audit: { action: 'ELIMINACIÓN', recordId: String(bgId), details: `Imagen de fondo #${bgId} (${target.url}) eliminada de '${mod}'` }
    });
    return result({ success: true, backgrounds: w.view.backgrounds }, { etag: w.etag, publishPending: w.publishPending });
}

/** PUT /api/admin/ui/portal/section-images { porqueExiste } (solo el Portal Principal la tiene). */
export async function putSectionImages(ctx) {
    const { user, req } = ctx;
    const mod = moduleKeyOf(user, 'portal');
    const porqueExiste = (await ctx.body())?.porqueExiste;
    if (!isValidBackgroundImageUrl(porqueExiste)) throw badRequest('Ruta o URL de imagen inválida.');

    const { docs, view } = await loadModule(mod);
    await assertIfMatch(req, view);
    const url = String(porqueExiste).trim();
    const next = { ...view, sectionImages: { porqueExiste: url } };
    const w = await writeModule({
        user, mod, docs, next, parts: ['sectionImages'],
        audit: { action: 'ACTUALIZACIÓN', recordId: 'porqueExiste', details: `Imagen de sección "¿Por qué existe?" actualizada a ${url}` }
    });
    return result({ success: true, sectionImages: w.view.sectionImages }, { etag: w.etag, publishPending: w.publishPending });
}

/** POST /api/admin/ui/:module/reset-defaults { scope: 'kpis' | 'backgrounds' } */
export async function resetDefaults(ctx) {
    const { params, user, req } = ctx;
    const mod = moduleKeyOf(user, params.module);
    const scope = (await ctx.body())?.scope === 'kpis' ? 'kpis' : 'backgrounds';
    if (scope === 'kpis' && mod === 'portal') {
        throw badRequest('Los KPIs del Portal Principal se gestionan directamente desde Métricas Portal.');
    }

    const { docs, view } = await loadModule(mod);
    await assertIfMatch(req, view);
    const next = { ...view };
    const parts = [];
    if (scope === 'backgrounds') {
        next.backgrounds = normalizeBackgroundList(mod, clone(DEFAULT_MODULES_UI_CONFIG.backgrounds[mod] || []));
        parts.push('backgrounds');
        if (mod === 'portal') {
            next.sectionImages = clone(DEFAULT_MODULES_UI_CONFIG.sectionImages.portal);
            parts.push('sectionImages');
        }
    } else {
        next.kpis = normalizeUiKpiList(mod, clone(DEFAULT_MODULES_UI_CONFIG.kpis[mod] || []));
        parts.push('kpis');
    }
    const w = await writeModule({
        user, mod, docs, next, parts,
        audit: {
            action: 'RESTAURACIÓN',
            recordId: scope,
            details: `Valores predeterminados de ${scope === 'kpis' ? 'KPIs' : 'imágenes de fondo'} restaurados para '${mod}'`
        }
    });
    return result({
        success: true,
        kpis: w.view.kpis,
        backgrounds: w.view.backgrounds,
        sectionImages: w.view.sectionImages
    }, { etag: w.etag, publishPending: w.publishPending });
}
