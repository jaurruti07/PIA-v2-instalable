// sw.js — Service Worker Global Único · Portal de Integridad Activa (PIA)
// Alcance: '/' (cubre todas las rutas públicas del portal en una sola PWA)
// Política de seguridad: NO almacena denuncias, credenciales, datos personales,
// respuestas privadas del backend, ni módulos administrativos.

const SW_VERSION = 'pia-pwa-v1.1.0';
const STATIC_CACHE = `${SW_VERSION}-static`;
const FONT_CACHE = `${SW_VERSION}-fonts`;

// Únicamente recursos estáticos públicos y la página de respaldo sin conexión
const PRECACHE_ASSETS = [
  '/offline.html',
  '/manifest.json',
  '/icons/pia-icon-192.png',
  '/icons/pia-icon-512.png',
  '/icons/pia-maskable-192.png',
  '/icons/pia-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/icons/pia-icon.svg',
  '/css/pia-pwa.css',
  '/js/pia-pwa.js',
  '/css/pia-tour.css',
  '/js/pia-tour.js',
  '/img/logoPIA.png',
  '/img/L1.png'
];

// Prefijos estrictamente excluidos de cualquier caché (confidencialidad y administración)
const BLOCKED_PATH_PREFIXES = [
  '/api/',
  '/admin',
  '/auth',
  '/data/',
  '/uploads/',
  '/sql/',
  '/docs/',
  '/db/'
];

// Extensiones de recursos estáticos públicos elegibles para caché controlada
const STATIC_ASSET_RE = /\.(?:css|js|png|jpg|jpeg|webp|svg|ico|woff|woff2|ttf|otf)$/i;

// Dominios externos de solo lectura permitidos (fuentes e íconos públicos)
const ALLOWED_EXTERNAL_HOSTS = new Set([
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdnjs.cloudflare.com',
  'cdn.jsdelivr.net'
]);

function isSensitiveRequest(request, url) {
  if (!request || request.method !== 'GET') return true;
  if (request.headers && request.headers.has('authorization')) return true;
  if (request.headers && request.headers.has('x-pia-admin-token')) return true;

  if (url.origin === self.location.origin) {
    const p = url.pathname.toLowerCase();
    for (let i = 0; i < BLOCKED_PATH_PREFIXES.length; i++) {
      if (p === BLOCKED_PATH_PREFIXES[i] || p.startsWith(BLOCKED_PATH_PREFIXES[i])) {
        return true;
      }
    }
    // Nunca cachear archivos JSON (pueden contener datos dinámicos o institucionales)
    if (p.endsWith('.json') && p !== '/manifest.json') {
      return true;
    }
    // Nunca cachear parámetros sensibles o de autenticación
    if (url.search && /(?:token|auth|session|key|code|secret|email|uid)/i.test(url.search)) {
      return true;
    }
    return false;
  }

  // En otros orígenes solo se permiten fuentes/CDN de solo lectura
  return !ALLOWED_EXTERNAL_HOSTS.has(url.hostname);
}

function isCacheableStaticResponse(response, allowOpaque) {
  if (!response) return false;
  if (allowOpaque && response.type === 'opaque') return true;
  if (!response.ok || response.status !== 200) return false;

  const cc = (response.headers.get('cache-control') || '').toLowerCase();
  // Nunca persistir respuestas marcadas como privadas
  if (cc.includes('private')) return false;
  return true;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(async (cache) => {
      // Cachear cada recurso de forma tolerante para que un fallo puntual no aborte la instalación
      await Promise.allSettled(
        PRECACHE_ASSETS.map(async (assetUrl) => {
          try {
            const req = new Request(assetUrl, { cache: 'reload' });
            const res = await fetch(req);
            if (res && res.ok) {
              await cache.put(assetUrl, res);
            }
          } catch (_) {
            // Ignorar fallos individuales durante el precache
          }
        })
      );
    })
  );
  // Si no hay un worker previo activo (primera instalación), activar de inmediato.
  // Si ya existe una versión previa, esperar confirmación controlada del usuario (SKIP_WAITING).
  if (!self.registration.active) {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE && key !== FONT_CACHE)
          .map((oldKey) => caches.delete(oldKey))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const data = event && event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'GET_VERSION' && event.ports && event.ports[0]) {
    event.ports[0].postMessage({ version: SW_VERSION });
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  let url;
  try {
    url = new URL(request.url);
  } catch (_) {
    return;
  }

  // Solo manejar http/https
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Bloqueo estricto: denuncias, APIs, admin, auth, JSON dinámicos y orígenes no autorizados pasan directo a red
  if (isSensitiveRequest(request, url)) {
    return;
  }

  // Navegaciones HTML públicas: Network-First sin almacenar HTML privado/dinámico en caché
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const offlineFallback = await caches.match('/offline.html');
        if (offlineFallback) return offlineFallback;
        return new Response(
          '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Sin conexión · PIA</title></head><body><h1>Sin conexión</h1><p>Verifique su conexión a internet e intente nuevamente.</p></body></html>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      })
    );
    return;
  }

  // Fuentes e íconos públicos externos: Cache-First con actualización controlada
  if (url.origin !== self.location.origin && ALLOWED_EXTERNAL_HOSTS.has(url.hostname)) {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (isCacheableStaticResponse(response, true)) {
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        } catch (_) {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Manifest: siempre Network-First para reflejar actualizaciones de identidad inmediatamente
  if (url.pathname === '/manifest.json') {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((c) => c.put('/manifest.json', copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match('/manifest.json'))
    );
    return;
  }

  // Recursos estáticos propios (CSS, JS, íconos, imágenes públicas): Network-First con respaldo en caché
  // Garantiza que las nuevas versiones publicadas se reflejen inmediatamente sin desinstalar la app.
  if (url.origin === self.location.origin && STATIC_ASSET_RE.test(url.pathname)) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          if (isCacheableStaticResponse(response, false)) {
            const cc = (response.headers.get('cache-control') || '').toLowerCase();
            // Permitir caché controlada de estáticos públicos conocidos (no almacenar nada privado)
            if (
              !cc.includes('no-store') ||
              url.pathname.startsWith('/icons/') ||
              url.pathname.startsWith('/css/') ||
              url.pathname.startsWith('/img/') ||
              url.pathname === '/js/pia-pwa.js'
            ) {
              const copy = response.clone();
              caches.open(STATIC_CACHE).then((c) => c.put(request, copy)).catch(() => {});
            }
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || Response.error();
        })
    );
  }
});
