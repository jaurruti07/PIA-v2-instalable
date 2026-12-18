// utils.js - Utilidades comunes del panel de administración (rama Firebase).
// Las llamadas a /api/ las atiende el adaptador local (js/api-local/), que trabaja contra Firestore.

function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}

function formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleString('es-GT', { dateStyle: 'medium', timeStyle: 'short' });
}

function getApiBase() {
    return '/api';
}

// La sesión la lleva Firebase Authentication; el adaptador local no necesita token en cabeceras.
function getHeaders() {
    return { 'Content-Type': 'application/json' };
}

async function getMutationHeaders(extraHeaders = {}) {
    return { ...getHeaders(), ...extraHeaders };
}

window.getMutationHeaders = getMutationHeaders;

function handleSessionExpiredError(message = 'Tu sesión ha expirado o es inválida. Inicia sesión nuevamente.') {
    if (typeof window !== 'undefined' && typeof window.logout === 'function') {
        window.logout(message);
    }
    return new Error(message);
}

async function readApiError(res, fallback) {
    const err = await res.json().catch(() => ({}));
    return new Error(err.error || fallback);
}

// ========================================================
// MOTOR DE DATOS DEL PANEL
// ========================================================

window.PiaDataEngine = {
    moduleETags: {},

    async fetchModuleRecords(module) {
        const res = await fetch(`${getApiBase()}/${encodeURIComponent(module)}`, { headers: getHeaders(), cache: 'no-store' });
        if (res.status === 401) throw handleSessionExpiredError();
        if (!res.ok) throw await readApiError(res, `Error al cargar el módulo '${module}' (HTTP ${res.status}).`);
        const etag = res.headers.get('ETag');
        if (etag) this.moduleETags[module] = etag;
        const data = await res.json();
        return Array.isArray(data) ? data : [data];
    },

    async refreshModuleEtag(module) {
        try {
            const res = await fetch(`${getApiBase()}/${encodeURIComponent(module)}`, { headers: getHeaders(), cache: 'no-store' });
            if (res.ok) {
                const etag = res.headers.get('ETag');
                if (etag) this.moduleETags[module] = etag;
            }
        } catch (_) {}
    },

    /** Envía una mutación con If-Match; ante 409 relee el ETag y reintenta una vez. */
    async sendWithEtag(module, url, method, body) {
        const send = (etag) => {
            const headers = getHeaders();
            if (etag) headers['If-Match'] = etag;
            return fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
        };
        // Sin reintento automático: reenviar con el ETag nuevo sobrescribiría el cambio del otro operador.
        const res = await send(this.moduleETags[module]);
        if (res.status === 409) {
            await this.refreshModuleEtag(module);
            throw await readApiError(res, 'Conflicto de concurrencia: otro operador modificó estos datos. Recargue el módulo y vuelva a intentarlo.');
        }
        if (res.status === 401) throw handleSessionExpiredError();
        if (!res.ok) {
            throw await readApiError(res, `No se pudo completar la operación (HTTP ${res.status}).`);
        }
        const newEtag = res.headers.get('ETag');
        if (newEtag) this.moduleETags[module] = newEtag;
        return res.json();
    },

    async saveRecord(module, recordData, id = null) {
        let url = `${getApiBase()}/${encodeURIComponent(module)}`;
        let method = 'POST';
        if (id !== null && id !== undefined && id !== '') {
            url += `/${encodeURIComponent(id)}`;
            method = 'PUT';
        }
        return this.sendWithEtag(module, url, method, recordData);
    },

    async deleteRecord(module, id) {
        await this.sendWithEtag(module, `${getApiBase()}/${encodeURIComponent(module)}/${encodeURIComponent(id)}`, 'DELETE');
        return true;
    },

    async fetchDashboardStats() {
        const res = await fetch('/api/dashboard/stats', { headers: getHeaders(), cache: 'no-store' });
        if (res.status === 401) throw handleSessionExpiredError();
        if (!res.ok) throw await readApiError(res, 'No se pudieron cargar las estadísticas.');
        return res.json();
    },

    async fetchAuditData() {
        const res = await fetch('/api/dashboard/audit', { headers: getHeaders(), cache: 'no-store' });
        if (res.status === 401) throw handleSessionExpiredError();
        if (res.status === 403) return [];
        if (!res.ok) throw await readApiError(res, 'No se pudo cargar la bitácora.');
        return res.json();
    },

    async createUser(userData) {
        const res = await fetch('/api/admin/users', { method: 'POST', headers: getHeaders(), body: JSON.stringify(userData), cache: 'no-store' });
        if (res.status === 401) throw handleSessionExpiredError();
        if (!res.ok) throw await readApiError(res, 'Error al crear el usuario.');
        return (await res.json()).user;
    },

    async deleteUser(email) {
        const res = await fetch(`/api/admin/users/${encodeURIComponent(String(email || '').trim().toLowerCase())}`, { method: 'DELETE', headers: getHeaders(), cache: 'no-store' });
        if (res.status === 401) throw handleSessionExpiredError();
        if (!res.ok) throw await readApiError(res, 'Error al eliminar el usuario.');
        return res.json();
    },

    /** Descarga los registros del módulo como JSON (misma forma que usan las páginas). */
    async downloadModuleJson(module) {
        const names = {
            canales: 'data_directorio.json', directorio: 'data_acceso.json', tableros: 'data_tableros.json',
            riesgo: 'riesgo_instituciones.json', vehiculos: 'vehiculos.json', vehiculos_instituciones: 'vehiculos_instituciones.json'
        };
        const filename = names[module] || `${module}.json`;
        try {
            const records = await this.fetchModuleRecords(module);
            downloadJsonFile(filename, records);
            window.showToast(`Archivo '${filename}' descargado exitosamente`, 'success');
        } catch (err) {
            window.showToast(err.message || `No se pudo descargar '${filename}'`, 'error');
        }
    }
};

function downloadJsonFile(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
window.downloadJsonFile = downloadJsonFile;

// Enriched Toasts & Skeleton Loader utilities
function getToastContainer() {
    let container = document.getElementById('toastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toastContainer';
        document.body.appendChild(container);
    }
    return container;
}

window.showToast = function(message, type = 'info', undoCallback = null, duration = 4000) {
    const container = getToastContainer();
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const icons = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        warning: 'fa-exclamation-triangle',
        info: 'fa-info-circle'
    };

    const iconClass = icons[type] || icons.info;

    let undoBtnHtml = '';
    if (typeof undoCallback === 'function') {
        undoBtnHtml = `<button class="toast-undo-btn"><i class="fas fa-undo-alt"></i> Deshacer</button>`;
    }

    toast.innerHTML = `
        <div class="toast-icon"><i class="fas ${iconClass}"></i></div>
        <div class="toast-content">
            <div class="toast-title">${type.toUpperCase()}</div>
            <div>${message}</div>
        </div>
        ${undoBtnHtml}
        <div class="toast-progress" style="animation-duration: ${duration}ms;"></div>
    `;

    if (undoCallback) {
        const btn = toast.querySelector('.toast-undo-btn');
        if (btn) {
            btn.addEventListener('click', () => {
                undoCallback();
                toast.classList.add('toast-exiting');
                setTimeout(() => toast.remove(), 250);
            });
        }
    }

    container.appendChild(toast);

    const timer = setTimeout(() => {
        toast.classList.add('toast-exiting');
        setTimeout(() => toast.remove(), 250);
    }, duration);

    toast.addEventListener('mouseenter', () => {
        const progress = toast.querySelector('.toast-progress');
        if (progress) progress.style.animationPlayState = 'paused';
    });
    toast.addEventListener('mouseleave', () => {
        const progress = toast.querySelector('.toast-progress');
        if (progress) progress.style.animationPlayState = 'running';
    });
};

function showToast(message, type = 'info', undoCallback = null, duration = 4000) {
    window.showToast(message, type, undoCallback, duration);
}

// Generador universal de tablas esqueletizadas (Skeleton Table Loader)
window.renderSkeletonTable = function(target, cols = 5, rows = 5) {
    let el = typeof target === 'string' ? document.getElementById(target) : target;
    if (!el) return;

    // Si el elemento recibido es un contenedor o la tabla misma
    let table = el.tagName === 'TABLE' ? el : el.querySelector('table');
    if (!table && el.tagName !== 'TABLE') {
        el.innerHTML = `<table style="width:100%; border-collapse:collapse;"><thead></thead><tbody></tbody></table>`;
        table = el.querySelector('table');
    }

    if (!table) return;

    let headersHtml = '<tr>';
    for (let c = 0; c < cols; c++) {
        headersHtml += `<th style="padding: 0.85rem 1rem;"><div class="skeleton-loader" style="width: ${60 + (c % 3) * 15}%;"></div></th>`;
    }
    headersHtml += '</tr>';

    let bodyHtml = '';
    const widths = [85, 65, 45, 90, 70, 50, 75, 60, 40];
    for (let r = 0; r < rows; r++) {
        bodyHtml += `<tr class="skeleton-row" style="border-bottom: 1px solid var(--border);">`;
        for (let c = 0; c < cols; c++) {
            const w = widths[(r + c) % widths.length];
            bodyHtml += `<td style="padding: 0.85rem 1rem;"><div class="skeleton-loader" style="width: ${w}%;"></div></td>`;
        }
        bodyHtml += `</tr>`;
    }

    table.innerHTML = `<thead>${headersHtml}</thead><tbody>${bodyHtml}</tbody>`;
};


const toastStyles = document.createElement('style');
toastStyles.textContent = `
    .toast {
        position: fixed;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: #05111F;
        color: #fff;
        padding: 10px 24px;
        border-radius: 50px;
        font-weight: 600;
        box-shadow: 0 8px 30px rgba(0,0,0,0.2);
        z-index: 9999;
        animation: slideUp 0.3s ease;
    }
    .toast-success { background: #22C55E; }
    .toast-error { background: #EF4444; }
    .toast-info { background: #2B82C9; }
    @keyframes slideUp {
        from { opacity: 0; transform: translateX(-50%) translateY(20px); }
        to { opacity: 1; transform: translateX(-50%) translateY(0); }
    }
`;
document.head.appendChild(toastStyles);
