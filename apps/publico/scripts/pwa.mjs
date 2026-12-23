// Aplicación instalable (PWA) del sitio público: service worker y páginas «Sin conexión», generados por
// postbuild.mjs. Módulo aparte para poder probarlo (tests/unit/pwa-publico.test.mjs).
//
// Política del service worker (sw.js, alcance '/'; port de sw.js del heredado, commit 94fd931, más
// estricto):
// - Solo cubre el cascarón estático del propio sitio. Nunca intercepta la API (`/api/**`),
//   otros orígenes (Google Analytics, el panel —que tiene su propio origen—), ni peticiones que no sean
//   GET, ni JSON.
// - Navegación (HTML): siempre la red (network-first); el HTML no se guarda. Sin red, la página
//   «Sin conexión» del idioma de la URL. Así nunca se muestra una página vieja y los textos y datos
//   siguen llegando por la caché propia de @pia/datos (stale-while-revalidate de 60 s).
// - `/_next/static/**` (nombres con huella, inmutables): de la caché si está, si no de la red.
// - Íconos y manifiesto: de la red, con la copia guardada como respaldo sin conexión.
// - La caché lleva la versión de la compilación: al activarse una versión nueva se borran las demás.
//   La versión nueva se activa enseguida (skipWaiting + clients.claim): como el HTML nunca sale de la
//   caché, no hace falta pedir al usuario que recargue.
import { createHash } from 'node:crypto';

export const RUTA_SIN_CONEXION = '/sin-conexion/';

/** Archivos estáticos de la página «Sin conexión» y del manifiesto que se guardan al instalar. */
export const RECURSOS_PWA = [
  '/manifest.webmanifest',
  '/icons/pia-icon-192.png',
  '/icons/pia-icon-512.png',
  '/icons/pia-maskable-192.png',
  '/icons/pia-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/icons/pia-icon.svg',
  `${RUTA_SIN_CONEXION}sin-conexion.css`,
  `${RUTA_SIN_CONEXION}reintentar.js`
];

/** Versión de la caché: huella del contenido de la compilación (cambia con cualquier archivo publicado). */
export function versionCompilacion(contenidos) {
  const h = createHash('sha256');
  for (const c of contenidos) h.update(c);
  return h.digest('hex').slice(0, 16);
}

/**
 * Código del service worker.
 * @param {{ version: string, idiomas: string[], idiomaPorDefecto: string }} opciones
 */
export function codigoServiceWorker({ version, idiomas, idiomaPorDefecto }) {
  if (!/^[a-z0-9]+$/.test(version)) throw new Error('Versión de caché no válida');
  const paginas = idiomas.map((i) => `${RUTA_SIN_CONEXION}${i}.html`);
  const precarga = [...paginas, ...RECURSOS_PWA];
  return `// Service worker del Portal de Integridad Activa (generado por apps/publico/scripts/pwa.mjs).
// No editar a mano: la política está explicada en ese archivo.
'use strict';
const CACHE = 'pia-publico-${version}';
const PRECARGA = ${JSON.stringify(precarga)};
const IDIOMAS = ${JSON.stringify(idiomas)};
const IDIOMA_POR_DEFECTO = ${JSON.stringify(idiomaPorDefecto)};
const RESPALDO = new Set(${JSON.stringify(RECURSOS_PWA)});

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECARGA.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

function idiomaDe(url) {
  const primero = url.pathname.split('/')[1] || '';
  return IDIOMAS.includes(primero) ? primero : IDIOMA_POR_DEFECTO;
}

async function navegar(peticion, url) {
  try {
    return await fetch(peticion);
  } catch (error) {
    const respaldo = await caches.match('${RUTA_SIN_CONEXION}' + idiomaDe(url) + '.html', { cacheName: CACHE });
    if (respaldo) return respaldo;
    throw error;
  }
}

async function inmutable(peticion) {
  const cache = await caches.open(CACHE);
  const guardada = await cache.match(peticion);
  if (guardada) return guardada;
  const respuesta = await fetch(peticion);
  if (respuesta.ok && respuesta.type === 'basic') await cache.put(peticion, respuesta.clone());
  return respuesta;
}

async function redPrimero(peticion) {
  const cache = await caches.open(CACHE);
  try {
    const respuesta = await fetch(peticion);
    if (respuesta.ok && respuesta.type === 'basic') await cache.put(peticion, respuesta.clone());
    return respuesta;
  } catch (error) {
    const guardada = await cache.match(peticion);
    if (guardada) return guardada;
    throw error;
  }
}

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  if (peticion.method !== 'GET') return;
  const url = new URL(peticion.url);
  // Otros orígenes (Google Analytics, redes sociales…): ni se tocan ni se guardan.
  if (url.origin !== self.location.origin) return;
  if (peticion.mode === 'navigate') {
    evento.respondWith(navegar(peticion, url));
    return;
  }
  if (url.search) return;
  if (url.pathname.startsWith('/_next/static/')) {
    evento.respondWith(inmutable(peticion));
    return;
  }
  if (RESPALDO.has(url.pathname)) evento.respondWith(redPrimero(peticion));
  // Todo lo demás (la API, imágenes de contenido, OCR, JSON…) va directo a la red, sin caché del worker.
});
`;
}

const escapar = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * Página «Sin conexión» de un idioma (HTML estático, sin scripts en línea ni estilos en línea).
 * @param {{ idioma: string, lang: string, textos: { titulo: string, texto: string, nota: string, reintentar: string, inicio: string, logo: string } }} opciones
 */
export function paginaSinConexion({ idioma, lang, textos }) {
  const csp = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'";
  return `<!DOCTYPE html>
<html lang="${escapar(lang)}"><head><meta charset="utf-8"/>
<meta http-equiv="Content-Security-Policy" content="${csp}"/>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/>
<meta name="theme-color" content="#05111F"/>
<meta name="robots" content="noindex"/>
<title>${escapar(textos.titulo)} · PIA</title>
<link rel="icon" type="image/png" href="/icons/pia-icon-192.png"/>
<link rel="stylesheet" href="${RUTA_SIN_CONEXION}sin-conexion.css"/>
<script src="${RUTA_SIN_CONEXION}reintentar.js" defer></script>
</head>
<body>
<main class="tarjeta">
<img class="marca" src="/icons/pia-icon-192.png" alt="${escapar(textos.logo)}" width="68" height="68"/>
<h1>${escapar(textos.titulo)}</h1>
<p>${escapar(textos.texto)}</p>
<p class="nota">${escapar(textos.nota)}</p>
<div class="acciones">
<button type="button" class="boton boton-primario" id="reintentar">${escapar(textos.reintentar)}</button>
<a class="boton boton-secundario" href="/${escapar(idioma)}/">${escapar(textos.inicio)}</a>
</div>
</main>
</body></html>
`;
}
