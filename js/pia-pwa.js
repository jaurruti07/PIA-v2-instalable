// /js/pia-pwa.js
// Controlador global único de PWA para el Portal de Integridad Activa (PIA).
// Unifica el registro del Service Worker ('/sw.js', scope '/'), la detección de
// instalación, los botones de Home y Footer, la guía multiplataforma
// (Windows Chrome/Edge, Android Chrome, iOS Safari), el aviso controlado de
// actualizaciones y el indicador de conectividad.
(function () {
  'use strict';

  if (window.PIA_PWA && window.PIA_PWA.__initialized) return;

  const INSTALLED_STORAGE_KEY = 'pia_pwa_installed_flag';
  const SW_URL = '/sw.js';
  const SW_SCOPE = '/';
  const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000; // 30 minutos

  let deferredPrompt = null;
  let swRegistration = null;
  let waitingWorker = null;
  let isInstalled = false;
  let isStandalone = false;
  let isReloadingForUpdate = false;
  let userAcceptedUpdate = false;
  let updateToastEl = null;
  let offlineToastEl = null;
  let modalBackdropEl = null;
  let listenersBound = false;

  function detectStandaloneMode() {
    try {
      const mql = window.matchMedia('(display-mode: standalone)');
      if (mql && mql.matches) return true;
      const mqlMin = window.matchMedia('(display-mode: minimal-ui)');
      if (mqlMin && mqlMin.matches) return true;
      if (window.navigator && window.navigator.standalone === true) return true;
    } catch (_) {}
    return false;
  }

  function detectPlatform() {
    const ua = String(navigator.userAgent || '');
    const uaLower = ua.toLowerCase();
    const platform = String(navigator.platform || '').toLowerCase();

    const isIOS = /iphone|ipad|ipod/.test(uaLower) || (platform === 'macintel' && navigator.maxTouchPoints > 1);
    const isAndroid = /android/.test(uaLower);
    const isWindows = /windows/.test(uaLower);
    const isEdge = /edg\//i.test(ua);
    const isChrome = /chrome|crios/i.test(ua) && !isEdge && !/opr\//i.test(ua);
    const isSafari = /safari/i.test(ua) && !/chrome|crios|edg|fxios|android/i.test(ua);

    if (isIOS) return { os: 'ios', browser: isSafari ? 'safari' : 'other', label: 'iPhone / iPad (iOS · Safari)' };
    if (isAndroid) return { os: 'android', browser: isChrome ? 'chrome' : 'other', label: 'Android (Google Chrome)' };
    if (isWindows && isEdge) return { os: 'windows', browser: 'edge', label: 'Windows 10/11 (Microsoft Edge)' };
    if (isWindows && isChrome) return { os: 'windows', browser: 'chrome', label: 'Windows 10/11 (Google Chrome)' };
    if (isWindows) return { os: 'windows', browser: 'other', label: 'Windows 10/11' };
    return { os: 'other', browser: isChrome ? 'chrome' : (isEdge ? 'edge' : 'other'), label: 'Navegador web' };
  }

  function getStoredInstalledFlag() {
    try {
      return localStorage.getItem(INSTALLED_STORAGE_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function setStoredInstalledFlag(value) {
    try {
      if (value) {
        localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
      } else {
        localStorage.removeItem(INSTALLED_STORAGE_KEY);
      }
    } catch (_) {}
  }

  async function refreshInstalledState() {
    isStandalone = detectStandaloneMode();
    if (isStandalone) {
      isInstalled = true;
      setStoredInstalledFlag(true);
      syncInstallButtons();
      return true;
    }

    if (typeof navigator.getInstalledRelatedApps === 'function') {
      try {
        const related = await navigator.getInstalledRelatedApps();
        if (Array.isArray(related) && related.length > 0) {
          isInstalled = true;
          setStoredInstalledFlag(true);
          syncInstallButtons();
          return true;
        }
      } catch (_) {}
    }

    if (deferredPrompt) {
      // Si el navegador volvió a emitir beforeinstallprompt, significa que actualmente no está instalada
      isInstalled = false;
      setStoredInstalledFlag(false);
    } else if (getStoredInstalledFlag()) {
      isInstalled = true;
    }

    syncInstallButtons();
    return isInstalled;
  }

  function ensureFooterInstallButton() {
    const footerBottom = document.querySelector('footer.footer .footer-bottom');
    if (!footerBottom) return;
    if (footerBottom.querySelector('[data-pia-footer-install]')) return;

    const existingLogos = footerBottom.querySelector('.footer-logos');
    const wrap = document.createElement('div');
    wrap.className = 'pia-footer-install-wrap';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pia-footer-install-btn';
    btn.setAttribute('data-pia-install-trigger', 'footer');
    btn.setAttribute('data-pia-footer-install', '1');
    btn.setAttribute('aria-label', 'Instalar aplicación PIA');
    btn.innerHTML = '<i class="fas fa-download" aria-hidden="true"></i><span>Instalar aplicación PIA</span>';

    wrap.appendChild(btn);

    if (existingLogos) {
      footerBottom.insertBefore(wrap, existingLogos);
    } else {
      footerBottom.appendChild(wrap);
    }
  }

  function syncInstallButtons() {
    const triggers = document.querySelectorAll('[data-pia-install-trigger]');
    triggers.forEach((btn) => {
      const isHomeBtn = btn.getAttribute('data-pia-install-trigger') === 'home';
      const labelEl = btn.querySelector('span');
      const iconEl = btn.querySelector('i');

      if (isStandalone) {
        if (isHomeBtn) {
          btn.hidden = true;
          btn.setAttribute('aria-hidden', 'true');
        } else {
          btn.classList.add('is-installed');
          btn.disabled = true;
          btn.setAttribute('aria-label', 'Aplicación PIA instalada');
          if (iconEl) iconEl.className = 'fas fa-check-circle';
          if (labelEl) labelEl.textContent = 'PIA instalada';
        }
        return;
      }

      if (isInstalled) {
        if (isHomeBtn) {
          btn.hidden = false;
          btn.removeAttribute('aria-hidden');
          btn.classList.add('is-installed');
          if (iconEl) iconEl.className = 'fas fa-check-circle';
          if (labelEl) labelEl.textContent = 'Aplicación PIA instalada';
        } else {
          btn.classList.add('is-installed');
          btn.disabled = false;
          if (iconEl) iconEl.className = 'fas fa-check-circle';
          if (labelEl) labelEl.textContent = 'PIA instalada';
        }
        return;
      }

      btn.hidden = false;
      btn.disabled = false;
      btn.classList.remove('is-installed');
      btn.removeAttribute('aria-hidden');
      if (iconEl) iconEl.className = 'fas fa-download';
      if (labelEl) labelEl.textContent = 'Instalar aplicación PIA';
    });
  }

  function buildPlatformInstructions() {
    const info = detectPlatform();

    if (isInstalled && !isStandalone) {
      return {
        badgeIcon: 'fas fa-check-circle',
        badgeText: 'Aplicación ya instalada en este dispositivo',
        title: 'PIA ya se encuentra instalada',
        steps: [
          'Busque el ícono institucional de <strong>PIA (Portal de Integridad Activa)</strong> en su escritorio, menú Inicio o pantalla de inicio.',
          'Ábrala desde ese acceso directo para navegar por todas las páginas y módulos en ventana independiente.',
          'No es necesario instalarla nuevamente; las nuevas versiones se aplicarán automáticamente.'
        ]
      };
    }

    if (info.os === 'ios') {
      return {
        badgeIcon: 'fab fa-apple',
        badgeText: info.label,
        title: 'Instalar aplicación PIA en iPhone / iPad',
        steps: [
          'Abra el portal en <strong>Safari</strong> y toque el botón <strong>Compartir</strong> (<i class="fas fa-share-square"></i>) en la barra inferior o superior.',
          'Deslice hacia abajo y seleccione <strong>«Añadir a pantalla de inicio»</strong>.',
          'Confirme el nombre <strong>PIA</strong> y toque <strong>Añadir</strong> para acceder a todo el portal desde un único ícono institucional.'
        ]
      };
    }

    if (info.os === 'android') {
      return {
        badgeIcon: 'fab fa-android',
        badgeText: info.label,
        title: 'Instalar aplicación PIA en Android',
        steps: [
          'En <strong>Google Chrome</strong>, toque el menú de tres puntos (<strong>⋮</strong>) en la esquina superior derecha.',
          'Seleccione <strong>«Instalar aplicación»</strong> o <strong>«Añadir a pantalla de inicio»</strong>.',
          'Confirme para crear un único acceso directo con acceso a todos los módulos de PIA.'
        ]
      };
    }

    if (info.os === 'windows' && info.browser === 'edge') {
      return {
        badgeIcon: 'fab fa-edge',
        badgeText: info.label,
        title: 'Instalar aplicación PIA en Microsoft Edge',
        steps: [
          'Haga clic en el ícono de <strong>Instalar aplicación</strong> en el extremo derecho de la barra de direcciones.',
          'También puede abrir el menú (<strong>⋯</strong>) → <strong>Aplicaciones</strong> → <strong>Instalar Portal de Integridad Activa</strong>.',
          'Confirme para abrir PIA en una ventana independiente en Windows con todas sus secciones integradas.'
        ]
      };
    }

    return {
      badgeIcon: info.browser === 'chrome' ? 'fab fa-chrome' : 'fas fa-desktop',
      badgeText: info.label,
      title: 'Instalar aplicación PIA',
      steps: [
        'En <strong>Google Chrome</strong> o <strong>Microsoft Edge</strong>, haga clic en el ícono de instalación ubicado en la barra de direcciones.',
        'También puede abrir el menú del navegador y elegir <strong>«Instalar Portal de Integridad Activa»</strong> (o <em>Guardar y compartir → Instalar página como aplicación</em>).',
        'Confirme la instalación para contar con un único acceso directo a todo el portal.'
      ]
    };
  }

  function closeInstallGuideModal() {
    if (modalBackdropEl) {
      modalBackdropEl.classList.remove('is-open');
    }
  }

  function openInstallGuideModal() {
    if (!modalBackdropEl) {
      modalBackdropEl = document.createElement('div');
      modalBackdropEl.className = 'pia-pwa-modal-backdrop';
      modalBackdropEl.id = 'piaPwaInstallModal';
      modalBackdropEl.setAttribute('role', 'dialog');
      modalBackdropEl.setAttribute('aria-modal', 'true');
      modalBackdropEl.setAttribute('aria-labelledby', 'piaPwaModalTitle');
      modalBackdropEl.addEventListener('click', (e) => {
        if (e.target === modalBackdropEl) closeInstallGuideModal();
      });
      document.body.appendChild(modalBackdropEl);
    }

    const content = buildPlatformInstructions();
    const stepsHtml = content.steps
      .map(
        (step, idx) => `
          <li class="pia-pwa-step">
            <span class="pia-pwa-step-num">${idx + 1}</span>
            <span>${step}</span>
          </li>
        `
      )
      .join('');

    modalBackdropEl.innerHTML = `
      <div class="pia-pwa-modal">
        <div class="pia-pwa-modal-head">
          <div class="pia-pwa-modal-icon">
            <img src="/icons/pia-icon-192.png" alt="PIA">
          </div>
          <div class="pia-pwa-modal-head-text">
            <h3 class="pia-pwa-modal-title" id="piaPwaModalTitle">${content.title}</h3>
            <p class="pia-pwa-modal-sub">Portal de Integridad Activa · Instalación única</p>
          </div>
          <button type="button" class="pia-pwa-modal-close" data-pia-modal-close aria-label="Cerrar">
            <i class="fas fa-times" aria-hidden="true"></i>
          </button>
        </div>
        <div class="pia-pwa-modal-body">
          <div class="pia-pwa-platform-badge">
            <i class="${content.badgeIcon}" aria-hidden="true"></i>
            <span>${content.badgeText}</span>
          </div>
          <ol class="pia-pwa-steps">${stepsHtml}</ol>
          <div class="pia-pwa-security-note">
            <i class="fas fa-shield-halved" aria-hidden="true"></i>
            <span>Una sola instalación incluye todas las páginas y módulos públicos de PIA. Las denuncias y gestiones administrativas siempre se procesan de forma segura en línea.</span>
          </div>
        </div>
        <div class="pia-pwa-modal-foot">
          <button type="button" class="pia-pwa-btn-close" data-pia-modal-close>Entendido</button>
        </div>
      </div>
    `;

    modalBackdropEl.querySelectorAll('[data-pia-modal-close]').forEach((el) => {
      el.addEventListener('click', closeInstallGuideModal);
    });
    modalBackdropEl.classList.add('is-open');
  }

  function showBriefToast(message, variant) {
    const toast = document.createElement('div');
    toast.className = `pia-pwa-toast ${variant === 'success' ? 'is-success' : ''}`;
    toast.setAttribute('role', 'status');
    toast.innerHTML = `
      <i class="pia-pwa-toast-icon ${variant === 'success' ? 'fas fa-check-circle' : 'fas fa-circle-info'}" aria-hidden="true"></i>
      <div class="pia-pwa-toast-text">${message}</div>
    `;
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 4200);
  }

  function showUpdateToast(worker) {
    waitingWorker = worker;
    if (updateToastEl) updateToastEl.remove();

    updateToastEl = document.createElement('div');
    updateToastEl.className = 'pia-pwa-toast';
    updateToastEl.setAttribute('role', 'status');
    updateToastEl.innerHTML = `
      <i class="pia-pwa-toast-icon fas fa-rotate" aria-hidden="true"></i>
      <div class="pia-pwa-toast-text">Hay una nueva versión del Portal de Integridad Activa disponible.</div>
      <div class="pia-pwa-toast-actions">
        <button type="button" class="pia-pwa-toast-btn pia-pwa-toast-btn-primary" data-pia-sw-update>Actualizar</button>
        <button type="button" class="pia-pwa-toast-btn pia-pwa-toast-btn-ghost" data-pia-sw-later>Después</button>
      </div>
    `;

    updateToastEl.querySelector('[data-pia-sw-update]')?.addEventListener('click', applyUpdate);
    updateToastEl.querySelector('[data-pia-sw-later]')?.addEventListener('click', () => {
      if (updateToastEl) {
        updateToastEl.remove();
        updateToastEl = null;
      }
    });

    document.body.appendChild(updateToastEl);
  }

  function applyUpdate() {
    if (waitingWorker) {
      userAcceptedUpdate = true;
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    }
    if (updateToastEl) {
      updateToastEl.remove();
      updateToastEl = null;
    }
  }

  function syncOfflineIndicator() {
    if (!navigator.onLine) {
      if (!offlineToastEl) {
        offlineToastEl = document.createElement('div');
        offlineToastEl.className = 'pia-pwa-toast is-offline';
        offlineToastEl.setAttribute('role', 'status');
        offlineToastEl.innerHTML = `
          <i class="pia-pwa-toast-icon fas fa-wifi" aria-hidden="true"></i>
          <div class="pia-pwa-toast-text">Sin conexión. Los trámites, denuncias y datos actualizados requieren internet.</div>
        `;
        document.body.appendChild(offlineToastEl);
      }
    } else if (offlineToastEl) {
      offlineToastEl.remove();
      offlineToastEl = null;
    }
  }

  async function promptInstall() {
    if (isStandalone) {
      showBriefToast('Ya está utilizando la aplicación instalada de PIA.', 'success');
      return { outcome: 'already_installed' };
    }

    if (deferredPrompt) {
      try {
        const promptEvent = deferredPrompt;
        deferredPrompt = null;
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === 'accepted') {
          isInstalled = true;
          setStoredInstalledFlag(true);
          syncInstallButtons();
          return { outcome: 'accepted' };
        }
        syncInstallButtons();
        return { outcome: (choice && choice.outcome) || 'dismissed' };
      } catch (_) {
        openInstallGuideModal();
        return { outcome: 'guide_shown' };
      }
    }

    openInstallGuideModal();
    return { outcome: 'guide_shown' };
  }

  async function registerGlobalServiceWorker() {
    if (!('serviceWorker' in navigator)) return null;
    try {
      const reg = await navigator.serviceWorker.register(SW_URL, {
        scope: SW_SCOPE,
        updateViaCache: 'none'
      });
      swRegistration = reg;

      if (reg.waiting && navigator.serviceWorker.controller) {
        showUpdateToast(reg.waiting);
      }

      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateToast(newWorker);
          }
        });
      });

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (isReloadingForUpdate) return;
        // Solo recargar cuando fue una actualización controlada iniciada por el usuario
        if (userAcceptedUpdate) {
          isReloadingForUpdate = true;
          window.location.reload();
        }
      });

      // Verificar actualizaciones al recuperar foco y de forma periódica
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && swRegistration) {
          swRegistration.update().catch(() => {});
        }
      });

      setInterval(() => {
        if (swRegistration && navigator.onLine) {
          swRegistration.update().catch(() => {});
        }
      }, UPDATE_CHECK_INTERVAL_MS);

      return reg;
    } catch (_) {
      return null;
    }
  }

  function bindGlobalEvents() {
    if (listenersBound) return;
    listenersBound = true;

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      isInstalled = false;
      setStoredInstalledFlag(false);
      syncInstallButtons();
    });

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      isInstalled = true;
      setStoredInstalledFlag(true);
      closeInstallGuideModal();
      syncInstallButtons();
      showBriefToast('Portal de Integridad Activa instalado correctamente.', 'success');
    });

    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-pia-install-trigger]');
      if (!trigger) return;
      e.preventDefault();
      promptInstall();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeInstallGuideModal();
    });

    window.addEventListener('online', syncOfflineIndicator);
    window.addEventListener('offline', syncOfflineIndicator);
  }

  function init() {
    bindGlobalEvents();
    ensureFooterInstallButton();
    refreshInstalledState();
    syncOfflineIndicator();
    registerGlobalServiceWorker();
  }

  window.PIA_PWA = {
    __initialized: true,
    promptInstall,
    openGuide: openInstallGuideModal,
    closeGuide: closeInstallGuideModal,
    checkForUpdates: () => (swRegistration ? swRegistration.update() : Promise.resolve()),
    applyUpdate,
    getState: () => ({
      isInstalled,
      isStandalone,
      canPromptNatively: Boolean(deferredPrompt),
      platform: detectPlatform()
    })
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
