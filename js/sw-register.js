// Service Worker Cleanup & Cache Purge (conserva el Service Worker global /sw.js de PIA PWA)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach(r => {
      const scriptUrl = (r.active && r.active.scriptURL) || (r.waiting && r.waiting.scriptURL) || (r.installing && r.installing.scriptURL) || '';
      if (scriptUrl.endsWith('/sw.js')) return;
      r.unregister().then(() => {
        console.log('Obsolete ServiceWorker unregistered:', r.scope);
      }).catch(() => {});
    });
  }).catch(() => {});
}

// Clear only legacy caches outside pia-pwa-*
if (typeof caches !== 'undefined') {
  caches.keys().then((names) => {
    names.forEach(name => {
      if (name.startsWith('pia-pwa-')) return;
      caches.delete(name);
    });
  }).catch(() => {});
}

// Transición Suave entre Páginas (View Transitions & Anti-Flicker)
(function() {
  document.addEventListener('click', function(e) {
    const link = e.target.closest('a');
    if (!link) return;

    const href = link.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:') || link.target === '_blank' || link.hasAttribute('download')) {
      return;
    }

    try {
      const destination = new URL(link.href, window.location.href);
      if (destination.origin === window.location.origin && (destination.pathname !== window.location.pathname || destination.search !== window.location.search)) {
        if (CSS.supports && CSS.supports('view-transition-name', 'root')) {
          return; // Native cross-document view transition handled by browser engine
        }
        
        e.preventDefault();
        document.body.classList.add('page-exiting');
        setTimeout(function() {
          window.location.href = destination.href;
        }, 180);
      }
    } catch (err) {
      // Ignore invalid URLs
    }
  });

  window.addEventListener('pageshow', function(event) {
    if (event.persisted) {
      document.body.classList.remove('page-exiting');
    }
  });
})();
