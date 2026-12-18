// user-manager.js - Usuarios, roles y permisos del panel (rama Firebase).
// Las cuentas viven en Firebase Authentication (correo y contraseña); el rol, el estado y los módulos
// de cada cuenta viven en el documento pia_users_roles/{uid}. Solo los administradores entran aquí.

import { getSessionUser } from './auth.js';

let cachedUsers = [];
let activeTab = 'operators';
let selfUid = '';

// Módulos asignables (deben existir en MODULE_KEYS de js/firebase/model.js).
const AVAILABLE_MODULES = [
  { id: 'canales', label: 'Canales por la Integridad', icon: 'fa-shield-alt' },
  { id: 'directorio', label: 'Directorio Acceso al Ejecutivo', icon: 'fa-address-book' },
  { id: 'tableros', label: 'Tu Gobierno en Números', icon: 'fa-chart-pie' },
  { id: 'riesgo', label: 'Riesgo en la Mira', icon: 'fa-triangle-exclamation' },
  { id: 'vehiculos', label: 'Transparencia Vehicular', icon: 'fa-car' },
  { id: 'page-visibility', label: 'Páginas del Portal (Visibilidad)', icon: 'fa-eye' },
  { id: 'portal', label: 'Métricas y Textos del Portal Principal', icon: 'fa-tachometer-alt' },
  { id: 'audit', label: 'Bitácora de Auditoría', icon: 'fa-history' },
  { id: 'multilingual-guide', label: 'Guía Multilingüe', icon: 'fa-language' },
  { id: 'guide', label: 'Guía Técnica del Sistema', icon: 'fa-book-open' }
];

const AUTH_NOTE = 'La cuenta de acceso (Firebase Authentication) solo se puede borrar desde la consola de Firebase; al quitarla del panel ya no puede entrar.';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function toast(msg, type = 'info') {
  if (typeof window.showToast === 'function') window.showToast(msg, type);
}

function headers() {
  return { 'Content-Type': 'application/json' };
}

async function api(url, method = 'GET', body) {
  const res = await fetch(url, { method, headers: headers(), cache: 'no-store', body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `No se pudo completar la operación (HTTP ${res.status}).`);
  return data;
}

function currentUid() {
  return selfUid;
}

export async function initUserManager(initialTab = 'operators') {
  activeTab = (initialTab === 'security' || initialTab === 'security_policies') ? 'security' : 'operators';
  selfUid = (await getSessionUser())?.uid || '';
  await fetchUsers();
  renderUserManagerView();
}

async function fetchUsers() {
  try {
    const data = await api('/api/users');
    cachedUsers = data.users || [];
  } catch (err) {
    cachedUsers = [];
    toast(err.message || 'No se pudo cargar la lista de usuarios.', 'error');
  }
}

async function reload() {
  await fetchUsers();
  renderUserManagerView();
}

export function renderUserManagerView() {
  const contentArea = document.getElementById('contentArea');
  if (!contentArea) return;
  const users = cachedUsers;

  contentArea.innerHTML = `
    <div style="max-width: 1200px; margin: 0 auto;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 2rem; flex-wrap: wrap; gap: 1rem;">
        <div>
          <div style="display: inline-flex; align-items: center; gap: 8px; background: rgba(0,194,224,0.12); color: var(--cyan); padding: 0.35rem 0.85rem; border-radius: 20px; font-size: 0.8rem; font-weight: 700; margin-bottom: 0.75rem;">
            <i class="fas fa-shield-alt"></i> Seguridad y acceso
          </div>
          <h1 style="color: var(--navy); font-size: 1.85rem; font-weight: 800; margin-bottom: 0.35rem;">Gestión de Usuarios, Roles y Permisos</h1>
          <p style="color: #5E7A8E; font-size: 0.95rem; max-width: 820px;">
            Cree cuentas con correo y contraseña, asigne el rol y los módulos de cada persona, desactive el acceso o envíe un correo para restablecer la contraseña.
          </p>
        </div>
        <div style="display: flex; gap: 0.65rem; flex-wrap: wrap;">
          <button id="btnOpenCreateUserModal" style="padding: 0.65rem 1.25rem; background: linear-gradient(135deg, #00C2E0, #2B82C9); color: #fff; border: none; border-radius: 10px; font-weight: 700; font-size: 0.88rem; cursor: pointer; display: flex; align-items: center; gap: 8px;">
            <i class="fas fa-user-plus"></i> Agregar usuario
          </button>
          <button id="btnRefreshStatus" style="padding: 0.65rem 1.1rem; background: #fff; border: 1px solid var(--border); border-radius: 10px; color: var(--navy); font-weight: 700; font-size: 0.88rem; cursor: pointer; display: flex; align-items: center; gap: 8px;">
            <i class="fas fa-sync-alt"></i> Actualizar
          </button>
        </div>
      </div>

      <div style="display: flex; gap: 0.5rem; border-bottom: 2px solid var(--border); margin-bottom: 2rem;">
        <button id="tabOperatorsBtn" style="padding: 0.75rem 1.25rem; font-weight: 700; font-size: 0.92rem; background: none; border: none; border-bottom: 3px solid ${activeTab === 'operators' ? 'var(--cyan)' : 'transparent'}; color: ${activeTab === 'operators' ? 'var(--navy)' : '#5E7A8E'}; cursor: pointer; display: flex; align-items: center; gap: 8px;">
          <i class="fas fa-users-cog"></i> Usuarios y permisos (${users.length})
        </button>
        <button id="tabSecurityBtn" style="padding: 0.75rem 1.25rem; font-weight: 700; font-size: 0.92rem; background: none; border: none; border-bottom: 3px solid ${activeTab === 'security' ? 'var(--cyan)' : 'transparent'}; color: ${activeTab === 'security' ? 'var(--navy)' : '#5E7A8E'}; cursor: pointer; display: flex; align-items: center; gap: 8px;">
          <i class="fas fa-lock"></i> Cómo se protege el acceso
        </button>
      </div>

      ${activeTab === 'operators' ? renderOperatorsTab(users) : renderSecurityTab()}
    </div>

    <div id="modalCreateUser" style="display:none; position:fixed; inset:0; background:rgba(5,17,31,0.65); backdrop-filter:blur(4px); z-index:9999; align-items:center; justify-content:center; padding:1.5rem; overflow-y:auto;">
      <form id="formCreateUser" autocomplete="off" style="background:#fff; border-radius:18px; max-width:540px; width:100%; box-shadow:0 20px 40px rgba(0,0,0,0.25); overflow:hidden; border:1px solid rgba(0,194,224,0.3); margin:auto;">
        <div style="background:var(--navy); color:#fff; padding:1.25rem 1.5rem; display:flex; justify-content:space-between; align-items:center;">
          <h3 style="margin:0; font-size:1.15rem; font-weight:800;"><i class="fas fa-user-plus" style="color:var(--cyan);"></i> Agregar usuario</h3>
          <button type="button" data-close-create style="background:none; border:none; color:rgba(255,255,255,0.7); font-size:1.2rem; cursor:pointer;" aria-label="Cerrar"><i class="fas fa-times"></i></button>
        </div>
        <div style="padding:1.5rem; max-height:calc(85vh - 70px); overflow-y:auto;">
          <p style="font-size:0.88rem; color:#5E7A8E; margin-bottom:1.25rem; line-height:1.45;">
            Se crea la cuenta de acceso con la contraseña inicial y se le asigna el rol. Comparta la contraseña por un canal seguro; la persona puede cambiarla luego desde "Cambiar contraseña".
          </p>
          <label style="display:block; font-size:0.8rem; font-weight:700; color:var(--navy); margin-bottom:0.4rem;" for="inputCreateUserEmail">Correo electrónico <span style="color:#DC2626;">*</span></label>
          <input type="email" id="inputCreateUserEmail" required placeholder="usuario@dominio.gob.gt" style="width:100%; padding:0.75rem 1rem; border:1px solid var(--border); border-radius:10px; font-size:0.92rem; box-sizing:border-box; margin-bottom:1.15rem;">
          <label style="display:block; font-size:0.8rem; font-weight:700; color:var(--navy); margin-bottom:0.4rem;" for="inputCreateUserName">Nombre o dependencia <span style="color:#DC2626;">*</span></label>
          <input type="text" id="inputCreateUserName" required placeholder="Ej. Unidad de Transparencia" style="width:100%; padding:0.75rem 1rem; border:1px solid var(--border); border-radius:10px; font-size:0.92rem; box-sizing:border-box; margin-bottom:1.15rem;">
          <label style="display:block; font-size:0.8rem; font-weight:700; color:var(--navy); margin-bottom:0.4rem;" for="selectCreateUserRole">Rol</label>
          <select id="selectCreateUserRole" style="width:100%; padding:0.75rem 1rem; border:1px solid var(--border); border-radius:10px; font-size:0.92rem; box-sizing:border-box; background:#fff; font-weight:700; color:var(--navy); margin-bottom:1.15rem;">
            <option value="data_operator">Operador(a) de datos (solo los módulos marcados)</option>
            <option value="admin">Administrador(a) (acceso total, incluye usuarios)</option>
          </select>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:1rem; margin-bottom:1.25rem;">
            <div>
              <label style="display:block; font-size:0.8rem; font-weight:700; color:var(--navy); margin-bottom:0.4rem;" for="inputCreateUserPwd">Contraseña inicial <span style="color:#DC2626;">*</span></label>
              <input type="password" id="inputCreateUserPwd" required minlength="6" autocomplete="new-password" placeholder="Mínimo 6 caracteres" style="width:100%; padding:0.75rem 1rem; border:1px solid var(--border); border-radius:10px; font-size:0.92rem; box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block; font-size:0.8rem; font-weight:700; color:var(--navy); margin-bottom:0.4rem;" for="inputCreateUserPwdConfirm">Confirmar <span style="color:#DC2626;">*</span></label>
              <input type="password" id="inputCreateUserPwdConfirm" required minlength="6" autocomplete="new-password" placeholder="Repetir contraseña" style="width:100%; padding:0.75rem 1rem; border:1px solid var(--border); border-radius:10px; font-size:0.92rem; box-sizing:border-box;">
            </div>
          </div>
          <div id="createModulesBlock" style="margin-bottom:1.5rem;">
            <div style="font-size:0.8rem; font-weight:700; color:var(--navy); margin-bottom:0.6rem;">Módulos que puede administrar</div>
            <div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap:0.5rem; background:#FAFBFD; padding:0.85rem; border-radius:12px; border:1px solid var(--border); max-height:190px; overflow-y:auto;">
              ${AVAILABLE_MODULES.map(m => `
                <label style="display:flex; align-items:center; gap:8px; font-size:0.8rem; color:var(--navy); font-weight:600; cursor:pointer; padding:3px 5px;">
                  <input type="checkbox" class="create-mod-checkbox" value="${m.id}" style="width:15px; height:15px; accent-color:var(--cyan); cursor:pointer;">
                  <i class="fas ${m.icon}" style="color:var(--cyan); width:14px; text-align:center;"></i>
                  <span>${m.label}</span>
                </label>`).join('')}
            </div>
          </div>
          <div id="modalCreateUserError" role="alert" style="display:none; padding:0.65rem 0.85rem; border-radius:8px; background:rgba(239,68,68,0.12); color:#DC2626; font-size:0.82rem; margin-bottom:1.25rem;"></div>
          <div style="display:flex; justify-content:flex-end; gap:0.75rem;">
            <button type="button" data-close-create style="padding:0.65rem 1.15rem; border:1px solid var(--border); background:#fff; border-radius:10px; font-weight:700; cursor:pointer;">Cancelar</button>
            <button type="submit" id="btnSaveCreateUser" style="padding:0.65rem 1.35rem; background:linear-gradient(135deg, #00C2E0, #2B82C9); color:#fff; border:none; border-radius:10px; font-weight:700; cursor:pointer;">
              <i class="fas fa-user-check"></i> Crear usuario
            </button>
          </div>
        </div>
      </form>
    </div>

    <div id="modalConfirmUserAction" style="display:none; position:fixed; inset:0; background:rgba(5,17,31,0.65); backdrop-filter:blur(4px); z-index:9999; align-items:center; justify-content:center; padding:1.5rem;">
      <div style="background:#fff; border-radius:18px; max-width:460px; width:100%; box-shadow:0 20px 40px rgba(0,0,0,0.25); overflow:hidden;">
        <div style="background:#05111F; color:#fff; padding:1.15rem 1.4rem;">
          <h3 id="confirmUserActionTitle" style="margin:0; font-size:1.05rem; font-weight:800;"></h3>
        </div>
        <div style="padding:1.4rem;">
          <p id="confirmUserActionMsg" style="font-size:0.9rem; color:#334155; line-height:1.5; margin:0 0 1.25rem;"></p>
          <div style="display:flex; justify-content:flex-end; gap:0.75rem;">
            <button type="button" id="btnCancelUserAction" style="padding:0.6rem 1.1rem; border:1px solid var(--border); background:#fff; border-radius:10px; font-weight:700; cursor:pointer;">Cancelar</button>
            <button type="button" id="btnConfirmUserAction" style="padding:0.6rem 1.25rem; background:#EF4444; color:#fff; border:none; border-radius:10px; font-weight:700; cursor:pointer;"></button>
          </div>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btnRefreshStatus')?.addEventListener('click', async (ev) => {
    ev.currentTarget.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Actualizando...';
    await reload();
  });
  document.getElementById('tabOperatorsBtn')?.addEventListener('click', () => { activeTab = 'operators'; renderUserManagerView(); });
  document.getElementById('tabSecurityBtn')?.addEventListener('click', () => { activeTab = 'security'; renderUserManagerView(); });
  setupCreateUserModal();
  if (activeTab === 'operators') users.forEach(attachUserCardEvents);
}

function renderOperatorsTab(users) {
  if (!users.length) {
    return `<div style="background:#fff; border-radius:16px; padding:2rem; text-align:center; color:#5E7A8E;">No hay usuarios con rol asignado.</div>`;
  }
  return `
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(440px, 1fr)); gap: 1.75rem; margin-bottom: 2.5rem;">
      ${users.map(renderUserCard).join('')}
    </div>
  `;
}

function renderUserCard(user) {
  const uid = esc(user.uid);
  const isSelf = user.uid === currentUid();
  const active = user.status === 'active';
  const userModules = Array.isArray(user.modules) ? user.modules : [];
  const isAdmin = user.role === 'admin';

  return `
    <div style="background: #fff; border-radius: 18px; border: 2px solid var(--border); padding: 1.6rem; box-shadow: 0 6px 20px rgba(0,0,0,0.04); position: relative; overflow: hidden; ${active ? '' : 'opacity:0.8;'}">
      <div style="position: absolute; top: 0; left: 0; right: 0; height: 6px; background: ${active ? 'linear-gradient(90deg, #00C2E0, #2B82C9)' : '#CBD5E1'};"></div>
      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1.1rem; gap: 0.75rem; flex-wrap: wrap;">
        <div style="display: flex; align-items: center; gap: 14px; min-width: 0;">
          <div style="width: 50px; height: 50px; border-radius: 14px; background: var(--navy); color: var(--cyan); display: flex; align-items: center; justify-content: center; font-size: 1.2rem; font-weight: 800; flex-shrink: 0;">
            #${esc(user.operatorIndex || '?')}
          </div>
          <div style="min-width: 0;">
            <h3 style="color: var(--navy); font-size: 1.1rem; font-weight: 800; margin: 0;">${esc(user.displayName || user.email)}${isSelf ? ' <small style="color:#5E7A8E; font-weight:600;">(usted)</small>' : ''}</h3>
            <span style="font-size: 0.82rem; color: #5E7A8E; word-break: break-all;"><i class="fas fa-envelope" style="color: var(--cyan); margin-right: 5px;"></i>${esc(user.email)}</span>
          </div>
        </div>
        <span style="display: inline-flex; align-items: center; gap: 6px; padding: 0.3rem 0.75rem; border-radius: 20px; font-weight: 700; font-size: 0.78rem; ${active ? 'background: rgba(34,197,94,0.15); color: #16A34A;' : 'background: #F1F5F9; color: #64748B;'}">
          <i class="fas ${active ? 'fa-check-circle' : 'fa-ban'}"></i> ${active ? 'Activo' : 'Desactivado'}
        </span>
      </div>

      <div style="background: var(--surface); border-radius: 12px; padding: 0.9rem 1.1rem; margin-bottom: 1.25rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
        <div>
          <span style="font-size: 0.72rem; text-transform: uppercase; font-weight: 800; letter-spacing: 0.05em; color: #5E7A8E; display: block; margin-bottom: 4px;">Rol</span>
          <select class="user-role-select" data-uid="${uid}" ${isSelf ? 'disabled title="No puede cambiar su propio rol"' : ''} style="padding: 0.4rem 0.75rem; border: 1px solid var(--border); border-radius: 8px; font-weight: 700; font-size: 0.88rem; color: var(--navy); background: #fff;">
            <option value="admin" ${isAdmin ? 'selected' : ''}>Administrador(a)</option>
            <option value="data_operator" ${!isAdmin ? 'selected' : ''}>Operador(a) de datos</option>
          </select>
        </div>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
          <button class="btn-reset-password" data-uid="${uid}" style="padding: 0.5rem 0.9rem; background: var(--navy); color: #fff; border: none; border-radius: 10px; font-size: 0.8rem; font-weight: 700; cursor: pointer;">
            <i class="fas fa-paper-plane" style="color: var(--cyan);"></i> Enviar correo de restablecimiento
          </button>
          ${isSelf ? '' : `
          <button class="btn-toggle-status" data-uid="${uid}" style="padding: 0.5rem 0.9rem; background: ${active ? '#FEF3C7' : '#DCFCE7'}; color: ${active ? '#92400E' : '#166534'}; border: none; border-radius: 10px; font-size: 0.8rem; font-weight: 700; cursor: pointer;">
            <i class="fas ${active ? 'fa-user-lock' : 'fa-user-check'}"></i> ${active ? 'Desactivar' : 'Activar'}
          </button>
          <button class="btn-delete-user" data-uid="${uid}" style="padding: 0.5rem 0.9rem; background: rgba(239,68,68,0.1); color: #DC2626; border: 1px solid rgba(239,68,68,0.25); border-radius: 10px; font-size: 0.8rem; font-weight: 700; cursor: pointer;">
            <i class="fas fa-trash-alt"></i> Quitar del panel
          </button>`}
        </div>
      </div>

      <div style="margin-bottom: 1.25rem;">
        <h4 style="font-size: 0.82rem; text-transform: uppercase; font-weight: 800; color: var(--navy); margin: 0 0 0.7rem; letter-spacing: 0.04em;">Módulos que puede administrar</h4>
        ${isAdmin ? '<p style="font-size:0.84rem; color:#5E7A8E; margin:0;">Los administradores tienen acceso a todos los módulos.</p>' : `
        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 0.45rem; background: #FAFBFD; padding: 0.8rem; border-radius: 12px; border: 1px solid var(--border);">
          ${AVAILABLE_MODULES.map(mod => `
            <label style="display: flex; align-items: center; gap: 8px; font-size: 0.82rem; color: var(--navy); font-weight: 600; cursor: pointer; padding: 3px 5px;">
              <input type="checkbox" class="mod-checkbox" data-uid="${uid}" value="${mod.id}" ${userModules.length === 0 || userModules.includes(mod.id) ? 'checked' : ''} style="width: 16px; height: 16px; accent-color: var(--cyan); cursor: pointer;">
              <i class="fas ${mod.icon}" style="color: var(--cyan); width: 14px; text-align: center;"></i>
              <span>${mod.label}</span>
            </label>`).join('')}
        </div>
        <div style="display: flex; justify-content: flex-end; margin-top: 0.85rem;">
          <button class="btn-save-permissions" data-uid="${uid}" style="padding: 0.6rem 1.2rem; background: linear-gradient(135deg, #00C2E0, #2B82C9); color: #fff; border: none; border-radius: 10px; font-size: 0.86rem; font-weight: 700; cursor: pointer;">
            <i class="fas fa-save"></i> Guardar módulos
          </button>
        </div>`}
      </div>
    </div>
  `;
}

function confirmAction({ title, message, confirmLabel }) {
  return new Promise((resolve) => {
    const modal = document.getElementById('modalConfirmUserAction');
    if (!modal) return resolve(false);
    document.getElementById('confirmUserActionTitle').textContent = title;
    document.getElementById('confirmUserActionMsg').textContent = message;
    const ok = document.getElementById('btnConfirmUserAction');
    const cancel = document.getElementById('btnCancelUserAction');
    ok.textContent = confirmLabel;
    const done = (value) => { modal.style.display = 'none'; ok.onclick = null; cancel.onclick = null; resolve(value); };
    ok.onclick = () => done(true);
    cancel.onclick = () => done(false);
    modal.onclick = (ev) => { if (ev.target === modal) done(false); };
    modal.style.display = 'flex';
  });
}

function attachUserCardEvents(user) {
  const sel = (cls) => document.querySelector(`.${cls}[data-uid="${CSS.escape(user.uid)}"]`);
  const path = `/api/admin/users/${encodeURIComponent(user.email)}`;

  sel('user-role-select')?.addEventListener('change', async (e) => {
    try {
      const data = await api(`${path}/role`, 'PUT', { role: e.target.value });
      toast(data.message || 'Rol actualizado.', 'success');
      await reload();
    } catch (err) {
      toast(err.message, 'error');
      e.target.value = user.role;
    }
  });

  const saveBtn = sel('btn-save-permissions');
  saveBtn?.addEventListener('click', async () => {
    const modules = Array.from(document.querySelectorAll(`.mod-checkbox[data-uid="${CSS.escape(user.uid)}"]:checked`)).map(cb => cb.value);
    if (modules.length === 0) {
      toast('Marque al menos un módulo, o desactive la cuenta si ya no debe entrar.', 'warning');
      return;
    }
    saveBtn.disabled = true;
    try {
      const data = await api(`${path}/permissions`, 'PUT', { modules });
      toast(data.message || 'Módulos guardados.', 'success');
      await reload();
    } catch (err) {
      toast(err.message, 'error');
      saveBtn.disabled = false;
    }
  });

  const resetBtn = sel('btn-reset-password');
  resetBtn?.addEventListener('click', async () => {
    resetBtn.disabled = true;
    try {
      const data = await api(`${path}/password`, 'PUT', {});
      toast(data.message || 'Correo de restablecimiento enviado.', 'success');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      resetBtn.disabled = false;
    }
  });

  sel('btn-toggle-status')?.addEventListener('click', async () => {
    const next = user.status === 'active' ? 'inactive' : 'active';
    if (next === 'inactive') {
      const ok = await confirmAction({
        title: 'Desactivar usuario',
        message: `${user.email} ya no podrá entrar al panel hasta que se reactive. Si tiene una sesión abierta, la base de datos rechazará sus siguientes cambios.`,
        confirmLabel: 'Sí, desactivar'
      });
      if (!ok) return;
    }
    try {
      const data = await api(`${path}/status`, 'PUT', { status: next });
      toast(data.message, 'success');
      await reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  sel('btn-delete-user')?.addEventListener('click', async () => {
    const ok = await confirmAction({
      title: 'Quitar usuario del panel',
      message: `Se borra el rol de ${user.email}: deja de tener acceso al panel. ${AUTH_NOTE}`,
      confirmLabel: 'Sí, quitar'
    });
    if (!ok) return;
    try {
      const data = await api(path, 'DELETE');
      toast(data.message, 'success');
      await reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  });
}

function setupCreateUserModal() {
  const modal = document.getElementById('modalCreateUser');
  const form = document.getElementById('formCreateUser');
  const roleSel = document.getElementById('selectCreateUserRole');
  const modsBlock = document.getElementById('createModulesBlock');
  const errDiv = document.getElementById('modalCreateUserError');
  if (!modal || !form) return;

  const syncModsBlock = () => { modsBlock.style.display = roleSel.value === 'admin' ? 'none' : 'block'; };
  const close = () => { modal.style.display = 'none'; };
  const showErr = (msg) => { errDiv.textContent = msg; errDiv.style.display = 'block'; };

  document.getElementById('btnOpenCreateUserModal')?.addEventListener('click', () => {
    form.reset();
    errDiv.style.display = 'none';
    syncModsBlock();
    modal.style.display = 'flex';
    document.getElementById('inputCreateUserEmail')?.focus();
  });
  modal.querySelectorAll('[data-close-create]').forEach(b => b.addEventListener('click', close));
  roleSel.addEventListener('change', syncModsBlock);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errDiv.style.display = 'none';
    const email = document.getElementById('inputCreateUserEmail').value.trim();
    const displayName = document.getElementById('inputCreateUserName').value.trim();
    const password = document.getElementById('inputCreateUserPwd').value;
    const confirm = document.getElementById('inputCreateUserPwdConfirm').value;
    const role = roleSel.value;
    const modules = role === 'admin' ? [] : Array.from(form.querySelectorAll('.create-mod-checkbox:checked')).map(cb => cb.value);

    if (password.length < 6) return showErr('La contraseña debe tener al menos 6 caracteres.');
    if (password !== confirm) return showErr('Las contraseñas no coinciden.');
    if (role !== 'admin' && modules.length === 0) return showErr('Marque al menos un módulo para el operador.');

    const btn = document.getElementById('btnSaveCreateUser');
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creando...';
    try {
      const data = await api('/api/admin/users', 'POST', { email, displayName, password, role, modules });
      close();
      toast(data.message || `Usuario ${email} creado.`, 'success');
      await reload();
    } catch (err) {
      showErr(err.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-user-check"></i> Crear usuario';
    }
  });
}

function renderSecurityTab() {
  const card = (icon, color, title, text) => `
    <div style="background: #fff; border-radius: 16px; border: 1px solid var(--border); padding: 1.5rem; box-shadow: 0 4px 16px rgba(0,0,0,0.03);">
      <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 0.85rem;">
        <div style="width: 44px; height: 44px; border-radius: 10px; background: ${color}22; color: ${color}; display: flex; align-items: center; justify-content: center; font-size: 1.2rem;"><i class="fas ${icon}"></i></div>
        <h3 style="font-size: 1.05rem; font-weight: 800; color: var(--navy); margin: 0;">${title}</h3>
      </div>
      <p style="font-size: 0.88rem; color: #5E7A8E; line-height: 1.5; margin: 0;">${text}</p>
    </div>`;
  return `
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 1.5rem; margin-bottom: 2.5rem;">
      ${card('fa-key', '#00C2E0', 'Cuentas con correo y contraseña', 'Las cuentas y contraseñas las guarda Firebase Authentication; el panel nunca las almacena. Cada persona puede cambiar su contraseña o pedir un correo de restablecimiento.')}
      ${card('fa-user-shield', '#22C55E', 'Permisos aplicados por la base de datos', 'El rol, el estado y los módulos de cada cuenta están en la colección de roles. Las reglas de seguridad de Firestore los revisan en cada lectura y escritura, aunque alguien modifique el navegador.')}
      ${card('fa-exchange-alt', '#2B82C9', 'Ediciones simultáneas', 'Si dos operadores editan el mismo módulo a la vez, el segundo recibe un aviso de conflicto y debe recargar antes de guardar, para no sobrescribir el cambio del otro.')}
      ${card('fa-fingerprint', '#F59E0B', 'Bitácora inmutable', 'Cada creación, edición, eliminación o cambio de permisos queda registrada con el correo de quien lo hizo y la hora. Las reglas no permiten editar ni borrar entradas de la bitácora.')}
      ${card('fa-clock', '#EF4444', 'Cierre de sesión automático', 'La sesión dura mientras la pestaña esté abierta y se cierra tras 30 minutos sin actividad.')}
    </div>
  `;
}
