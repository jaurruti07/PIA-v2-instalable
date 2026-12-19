// /js/pia-tour.js
// Recorrido guiado interactivo unificado para todas las páginas públicas de PIA.
// - Ícono flotante discreto (esquina inferior izquierda) para activarlo cuando el usuario desee.
// - Se activa automáticamente la primera vez que visita cada página (persistido en localStorage).
// - El usuario puede salir en cualquier momento (botón Salir, ×, clic afuera o tecla Escape).
(function () {
  'use strict';

  if (window.PIA_TOUR && window.PIA_TOUR.__initialized) return;

  const STORAGE_PREFIX = 'pia_tour_seen_v1_';

  function detectPageKey() {
    const p = String(window.location.pathname || '/').toLowerCase();
    if (p.includes('/directorio')) return 'directorio';
    if (p.includes('/canales-por-la-integridad')) return 'canales';
    if (p.includes('/gobierno_en_numeros')) return 'tableros';
    if (p.includes('/riesgo')) return 'riesgo';
    if (p.includes('/vehiculos')) return 'vehiculos';
    if (p === '/' || p === '/index.html') return 'portal';
    return null;
  }

  const TOUR_CONFIGS = {
    portal: {
      label: 'Inicio',
      steps: [
        {
          selectors: ['#navMenu', '#siteHeader'],
          icon: 'fas fa-compass',
          title: 'Menú de navegación',
          description: 'Accede a todos los módulos organizados en cuatro áreas: Accede a la información, Explora datos, Aprende y Reporta irregularidades.'
        },
        {
          selectors: ['.hero-actions'],
          icon: 'fas fa-bolt',
          title: 'Acciones principales',
          description: 'Explora las plataformas del ecosistema, presenta una denuncia administrativa o instala la aplicación PIA directamente en tu dispositivo.'
        },
        {
          selectors: ['.stats-ribbon'],
          icon: 'fas fa-chart-line',
          title: 'Ecosistema en cifras',
          description: 'Consulta un resumen actualizado con los principales indicadores de transparencia, integridad y canales activos.'
        },
        {
          selectors: ['#platSwiper', '#depthStage', '#plataformas'],
          icon: 'fas fa-layer-group',
          title: 'Plataformas integradas',
          description: 'Desliza y selecciona cualquier módulo para consultar directorios, tableros de rendición de cuentas, gestión de riesgos y canales de denuncia.'
        },
        {
          selectors: ['.pia-chatbot-trigger'],
          icon: 'fas fa-comments',
          title: 'Asistente virtual PIA',
          description: 'Haz clic en este botón desde cualquier página si necesitas orientación rápida o resolver dudas sobre el portal.'
        },
        {
          selectors: ['[data-pia-footer-install]', 'footer.footer .footer-bottom'],
          icon: 'fas fa-download',
          title: 'Instalar aplicación PIA',
          description: 'Desde el pie de página también puedes instalar el portal completo como aplicación una sola vez para Windows, Android o iPhone.'
        }
      ]
    },
    directorio: {
      label: 'Directorio',
      steps: [
        {
          selectors: ['#heroCTA'],
          icon: 'fas fa-search',
          title: 'Consulta rápida',
          description: 'Usa este botón para ir directamente al listado de Unidades de Información Pública (UIP) del Organismo Ejecutivo.'
        },
        {
          selectors: ['#directorioStatsContainer'],
          icon: 'fas fa-chart-bar',
          title: 'Cobertura del directorio',
          description: 'Revisa cuántas instituciones cuentan con correo oficial, teléfono, solicitud en línea e información pública de oficio.'
        },
        {
          selectors: ['.filter-bar', '#sectorFilter', '#searchInput'],
          icon: 'fas fa-sliders-h',
          title: 'Filtros y búsqueda por voz',
          description: 'Filtra por tipo de dependencia o institución, busca por texto o utiliza el micrófono para dictar tu consulta.'
        },
        {
          selectors: ['#viewListBtn', '#themeToggleBtn'],
          closest: '.view-toggle, div',
          icon: 'fas fa-table-list',
          title: 'Vista y tema',
          description: 'Alterna entre vista de lista o tarjetas según tu preferencia para explorar los datos de contacto y enlaces directos.'
        },
        {
          selectors: ['#exportPdfBtn'],
          icon: 'fas fa-file-pdf',
          title: 'Exportar listado',
          description: 'Descarga en formato PDF los resultados visibles del directorio cuando necesites conservar una referencia.'
        }
      ]
    },
    canales: {
      label: 'Canales',
      steps: [
        {
          selectors: ['#heroCTA'],
          icon: 'fas fa-bullhorn',
          title: 'Acceso a canales oficiales',
          description: 'Desplázate directamente al listado de vías oficiales de denuncia y probidad del Organismo Ejecutivo.'
        },
        {
          selectors: ['#canalesStatsContainer'],
          icon: 'fas fa-chart-pie',
          title: 'Resumen de canales',
          description: 'Consulta el total de canales habilitados y de instituciones registradas en el módulo.'
        },
        {
          selectors: ['.filter-bar', '#tipoFilter', '#searchInput'],
          icon: 'fas fa-sliders-h',
          title: 'Filtros y búsqueda inteligente',
          description: 'Filtra por tipo de entidad o institución, escribe lo que buscas o usa la búsqueda por voz; luego presiona Buscar o Restablecer filtros.'
        },
        {
          selectors: ['#viewCardsBtn', '#viewListBtn'],
          closest: '.view-toggle, div',
          icon: 'fas fa-grip',
          title: 'Cambiar visualización',
          description: 'Visualiza los canales en tarjetas detalladas o en una tabla compacta, y haz clic en cualquier institución para ver todos sus datos.'
        },
        {
          selectors: ['.export-row', '#exportPdfBtn'],
          icon: 'fas fa-download',
          title: 'Descargar directorio',
          description: 'Exporta los canales filtrados en formato PDF o Excel para compartir o consultar fácilmente.'
        }
      ]
    },
    tableros: {
      label: 'Tableros',
      steps: [
        {
          selectors: ['#heroCTA'],
          icon: 'fas fa-chart-simple',
          title: 'Ir a los tableros',
          description: 'Salta directamente al catálogo de tableros de rendición de cuentas publicados por las instituciones.'
        },
        {
          selectors: ['.filter-bar', '#tipoFilter', '#searchInput'],
          icon: 'fas fa-filter',
          title: 'Buscar y filtrar tableros',
          description: 'Filtra por tipo de institución, entidad específica o busca por siglas, nombre o descripción incluso usando voz.'
        },
        {
          selectors: ['#cardsContainer', '#directorio'],
          icon: 'fas fa-th-large',
          title: 'Explorar cada tablero',
          description: 'Selecciona cualquier tarjeta para abrir el detalle de la institución y acceder al enlace oficial de su tablero.'
        },
        {
          selectors: ['.export-row', '#exportPdfBtn'],
          icon: 'fas fa-file-export',
          title: 'Exportar resultados',
          description: 'Descarga el catálogo filtrado en PDF o Excel para análisis o consulta.'
        },
        {
          selectors: ['#glosario'],
          icon: 'fas fa-book-open',
          title: 'Glosario informativo',
          description: 'Consulta definiciones y conceptos clave para interpretar mejor la información de rendición de cuentas.'
        }
      ]
    },
    riesgo: {
      label: 'Riesgos',
      steps: [
        {
          selectors: ['#yearButtonsContainer'],
          icon: 'fas fa-calendar-alt',
          title: 'Seleccionar ciclo',
          description: 'Elige el año de evaluación para actualizar los indicadores y el listado institucional.'
        },
        {
          selectors: ['#riesgoStatsContainer'],
          icon: 'fas fa-shield-halved',
          title: 'Indicadores de cumplimiento',
          description: 'Visualiza rápidamente el panorama general de instituciones evaluadas y sus avances en gestión de riesgos.'
        },
        {
          selectors: ['#catalogo'],
          icon: 'fas fa-table',
          title: 'Catálogo institucional',
          description: 'Busca por nombre o siglas, filtra por tipo de dependencia o estado de cumplimiento y exporta la tabla a Excel o PDF.'
        },
        {
          selectors: ['#cumplimiento'],
          icon: 'fas fa-chart-column',
          title: 'Gráficas y comparativa',
          description: 'Explora visualmente los resultados institucionales y compara la evolución entre ciclos de evaluación.'
        }
      ]
    },
    vehiculos: {
      label: 'Vehículos',
      steps: [
        {
          selectors: ['.search-box-main', '#plateInput'],
          icon: 'fas fa-car-side',
          title: 'Consulta por número de placa',
          description: 'Ingresa el número de placa oficial y presiona Consultar para verificar la información pública del vehículo.'
        },
        {
          selectors: ['.search-actions', '#cameraBtn'],
          icon: 'fas fa-camera',
          title: 'Cámara, imagen o voz',
          description: 'Toma una fotografía encuadrando la placa, sube una imagen desde tu dispositivo o dicta la placa con el micrófono.'
        },
        {
          selectors: ['#semaphoreKPIs', '#complianceSection'],
          icon: 'fas fa-traffic-light',
          title: 'Semáforo de cumplimiento',
          description: 'Revisa cuántas instituciones cumplen los criterios de transparencia vehicular en tiempo real.'
        },
        {
          selectors: ['#catalogSection'],
          icon: 'fas fa-list-check',
          title: 'Catálogo institucional',
          description: 'Filtra por tipo de institución, estado o criterio evaluado para consultar el detalle de cumplimiento.'
        }
      ]
    }
  };

  let pageKey = null;
  let activeSteps = [];
  let currentIndex = 0;
  let isActive = false;
  let fabEl = null;
  let rootEl = null;
  let spotlightEl = null;
  let popoverEl = null;
  let currentTargetEl = null;
  let repositionTimer = null;

  function storageKey(key) {
    return `${STORAGE_PREFIX}${key}`;
  }

  function hasSeenTour(key) {
    try {
      return localStorage.getItem(storageKey(key)) === '1';
    } catch (_) {
      return true;
    }
  }

  function markTourSeen(key) {
    try {
      localStorage.setItem(storageKey(key), '1');
    } catch (_) {}
  }

  function isElementVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function resolveStepTarget(step) {
    const selectors = Array.isArray(step.selectors) ? step.selectors : [];
    for (let i = 0; i < selectors.length; i++) {
      const candidate = document.querySelector(selectors[i]);
      if (!candidate) continue;
      let target = candidate;
      if (step.closest && candidate.closest) {
        const parent = candidate.closest(step.closest);
        if (parent && isElementVisible(parent)) {
          target = parent;
        }
      }
      if (isElementVisible(target)) {
        return target;
      }
    }
    return null;
  }

  function collectValidSteps() {
    const config = TOUR_CONFIGS[pageKey];
    if (!config) return [];
    const list = [];
    for (let i = 0; i < config.steps.length; i++) {
      const step = config.steps[i];
      const target = resolveStepTarget(step);
      if (target) {
        list.push({ ...step, _el: target });
      }
    }
    return list;
  }

  function ensureFab() {
    if (fabEl || !pageKey || !TOUR_CONFIGS[pageKey]) return;
    fabEl = document.createElement('button');
    fabEl.type = 'button';
    fabEl.className = 'pia-tour-fab';
    fabEl.id = 'piaTourTrigger';
    fabEl.setAttribute('aria-label', 'Iniciar recorrido guiado');
    fabEl.setAttribute('title', 'Recorrido guiado');
    fabEl.innerHTML = '<i class="fas fa-compass" aria-hidden="true"></i><span class="pia-tour-fab-label">Recorrido guiado</span>';
    fabEl.addEventListener('click', () => startTour());
    document.body.appendChild(fabEl);
  }

  function ensureOverlay() {
    if (rootEl) return;
    rootEl = document.createElement('div');
    rootEl.className = 'pia-tour-root';
    rootEl.id = 'piaTourRoot';
    rootEl.setAttribute('role', 'dialog');
    rootEl.setAttribute('aria-modal', 'true');
    rootEl.setAttribute('aria-label', 'Recorrido guiado del portal');

    const backdrop = document.createElement('div');
    backdrop.className = 'pia-tour-backdrop';
    backdrop.addEventListener('click', () => stopTour(true));

    spotlightEl = document.createElement('div');
    spotlightEl.className = 'pia-tour-spotlight';

    popoverEl = document.createElement('div');
    popoverEl.className = 'pia-tour-popover';

    rootEl.appendChild(backdrop);
    rootEl.appendChild(spotlightEl);
    rootEl.appendChild(popoverEl);
    document.body.appendChild(rootEl);
  }

  function positionElements() {
    if (!isActive || !currentTargetEl || !spotlightEl || !popoverEl) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = currentTargetEl.getBoundingClientRect();
    const pad = 8;

    const isHuge = rect.height > vh * 0.78;
    const clampedTop = Math.max(8, rect.top - pad);
    const clampedLeft = Math.max(8, rect.left - pad);
    const clampedHeight = isHuge ? Math.min(vh - clampedTop - 16, 260) : Math.min(vh - clampedTop - 8, rect.height + pad * 2);
    const clampedWidth = Math.min(vw - clampedLeft - 8, rect.width + pad * 2);

    spotlightEl.classList.remove('is-centered');
    spotlightEl.style.top = `${Math.max(0, clampedTop)}px`;
    spotlightEl.style.left = `${Math.max(0, clampedLeft)}px`;
    spotlightEl.style.width = `${Math.max(24, clampedWidth)}px`;
    spotlightEl.style.height = `${Math.max(24, clampedHeight)}px`;

    if (vw <= 640) {
      return; // CSS coloca la tarjeta fijada en la parte inferior en móviles
    }

    const popRect = popoverEl.getBoundingClientRect();
    const popW = popRect.width || 356;
    const popH = popRect.height || 210;
    const gap = 14;

    const spaceBelow = vh - (clampedTop + clampedHeight);
    const spaceAbove = clampedTop;
    const spaceRight = vw - (clampedLeft + clampedWidth);
    const spaceLeft = clampedLeft;

    let top;
    let left;

    if (spaceBelow >= popH + gap + 10) {
      top = clampedTop + clampedHeight + gap;
      left = clampedLeft + clampedWidth / 2 - popW / 2;
    } else if (spaceAbove >= popH + gap + 10) {
      top = clampedTop - popH - gap;
      left = clampedLeft + clampedWidth / 2 - popW / 2;
    } else if (spaceLeft >= popW + gap + 10) {
      top = clampedTop + clampedHeight / 2 - popH / 2;
      left = clampedLeft - popW - gap;
    } else if (spaceRight >= popW + gap + 10) {
      top = clampedTop + clampedHeight / 2 - popH / 2;
      left = clampedLeft + clampedWidth + gap;
    } else {
      top = Math.max(16, (vh - popH) / 2);
      left = Math.max(16, (vw - popW) / 2);
    }

    top = Math.max(14, Math.min(vh - popH - 14, top));
    left = Math.max(14, Math.min(vw - popW - 14, left));

    popoverEl.style.top = `${top}px`;
    popoverEl.style.left = `${left}px`;
  }

  function renderStep(index) {
    if (!activeSteps.length) {
      stopTour(true);
      return;
    }
    currentIndex = Math.max(0, Math.min(activeSteps.length - 1, index));
    const step = activeSteps[currentIndex];
    const target = resolveStepTarget(step) || step._el;
    currentTargetEl = target;

    const total = activeSteps.length;
    const isFirst = currentIndex === 0;
    const isLast = currentIndex === total - 1;
    const pct = ((currentIndex + 1) / total) * 100;
    const pageLabel = (TOUR_CONFIGS[pageKey] && TOUR_CONFIGS[pageKey].label) || 'PIA';

    const dotsHtml = activeSteps
      .map((_, i) => `<span class="pia-tour-dot${i === currentIndex ? ' is-active' : ''}"></span>`)
      .join('');

    popoverEl.innerHTML = `
      <div class="pia-tour-progress-bar">
        <div class="pia-tour-progress-fill" style="width:${pct}%"></div>
      </div>
      <div class="pia-tour-head">
        <div class="pia-tour-meta">
          <span>${pageLabel}</span>
          <span class="pia-tour-meta-sep">·</span>
          <span class="pia-tour-meta-step">Paso ${currentIndex + 1} de ${total}</span>
        </div>
        <button type="button" class="pia-tour-close" data-tour-action="exit" aria-label="Salir del recorrido" title="Salir">
          <i class="fas fa-times" aria-hidden="true"></i>
        </button>
      </div>
      <div class="pia-tour-body">
        <div class="pia-tour-title-row">
          <span class="pia-tour-icon"><i class="${step.icon || 'fas fa-circle-info'}" aria-hidden="true"></i></span>
          <h3 class="pia-tour-title">${step.title}</h3>
        </div>
        <p class="pia-tour-desc">${step.description}</p>
      </div>
      <div class="pia-tour-foot">
        <div class="pia-tour-dots" aria-hidden="true">${dotsHtml}</div>
        <div class="pia-tour-actions">
          <button type="button" class="pia-tour-btn pia-tour-btn-skip" data-tour-action="exit">Salir</button>
          ${isFirst ? '' : '<button type="button" class="pia-tour-btn pia-tour-btn-prev" data-tour-action="prev">Anterior</button>'}
          <button type="button" class="pia-tour-btn pia-tour-btn-next" data-tour-action="${isLast ? 'finish' : 'next'}">${isLast ? 'Finalizar' : 'Siguiente'}</button>
        </div>
      </div>
    `;

    popoverEl.querySelectorAll('[data-tour-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-tour-action');
        if (action === 'next') renderStep(currentIndex + 1);
        else if (action === 'prev') renderStep(currentIndex - 1);
        else stopTour(true);
      });
    });

    // Asegurar que el elemento objetivo esté visible antes de medir su posición
    try {
      const rect = target.getBoundingClientRect();
      const computedPos = window.getComputedStyle(target).position;
      const outOfView = rect.top < 70 || rect.bottom > window.innerHeight - 70;
      if (outOfView && computedPos !== 'fixed') {
        target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
    } catch (_) {}

    positionElements();
    clearTimeout(repositionTimer);
    repositionTimer = setTimeout(positionElements, 320);
  }

  function startTour() {
    if (!pageKey || !TOUR_CONFIGS[pageKey]) return false;
    activeSteps = collectValidSteps();
    if (!activeSteps.length) return false;

    ensureOverlay();
    isActive = true;
    rootEl.classList.add('is-active');
    rootEl.style.display = 'block';
    if (fabEl) fabEl.classList.add('is-hidden');

    renderStep(0);
    return true;
  }

  function stopTour(markSeen) {
    isActive = false;
    currentTargetEl = null;
    clearTimeout(repositionTimer);
    if (rootEl) {
      rootEl.classList.remove('is-active');
      rootEl.style.display = 'none';
    }
    if (fabEl) fabEl.classList.remove('is-hidden');
    if (markSeen && pageKey) {
      markTourSeen(pageKey);
    }
  }

  function isBlockingUiOpen() {
    const pwaModal = document.getElementById('piaPwaInstallModal');
    if (pwaModal && pwaModal.classList.contains('is-open')) return true;
    const cbWin = document.querySelector('.pia-chatbot-window.open, .pia-chatbot-window.is-open');
    if (cbWin) return true;
    return false;
  }

  function handleKeyDown(e) {
    if (!isActive) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      stopTour(true);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (currentIndex < activeSteps.length - 1) renderStep(currentIndex + 1);
      else stopTour(true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (currentIndex > 0) renderStep(currentIndex - 1);
    }
  }

  function init() {
    pageKey = detectPageKey();
    if (!pageKey || !TOUR_CONFIGS[pageKey]) return;

    ensureFab();
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', () => { if (isActive) positionElements(); }, { passive: true });
    window.addEventListener('scroll', () => { if (isActive) positionElements(); }, { passive: true });

    // Activación automática únicamente en la primera visita a esta página
    if (!hasSeenTour(pageKey)) {
      setTimeout(() => {
        if (!isActive && !isBlockingUiOpen() && !hasSeenTour(pageKey)) {
          startTour();
        }
      }, 900);
    }
  }

  window.PIA_TOUR = {
    __initialized: true,
    start: startTour,
    stop: () => stopTour(true),
    resetSeen: (key) => {
      try {
        localStorage.removeItem(storageKey(key || pageKey));
      } catch (_) {}
    },
    getPageKey: () => pageKey
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
