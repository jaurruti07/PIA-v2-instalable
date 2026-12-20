// Aplicación instalable del sitio público (apps/publico/scripts/pwa.mjs): el service worker no toca
// Firestore ni otros orígenes, no guarda HTML, sirve la página «Sin conexión» del idioma sin red y
// versiona su caché por compilación; las páginas «Sin conexión» cumplen la CSP (sin scripts ni estilos
// en línea) y escapan los textos.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { RECURSOS_PWA, codigoServiceWorker, paginaSinConexion, versionCompilacion } from '../../apps/publico/scripts/pwa.mjs';

const IDIOMAS = ['es', 'en', 'quc'];
const ORIGEN = 'https://pia.example';

/** Ejecuta el service worker en un entorno simulado y devuelve sus manejadores y la caché. */
function cargarWorker({ red }) {
  const manejadores = {};
  const caches = new Map();
  const abrir = (nombre) => {
    if (!caches.has(nombre)) caches.set(nombre, new Map());
    const c = caches.get(nombre);
    return {
      match: async (p) => c.get(typeof p === 'string' ? p : new URL(p.url).pathname),
      put: async (p, r) => { c.set(new URL(p.url).pathname, r); },
      addAll: async (ps) => { for (const p of ps) c.set(new URL(p.url, ORIGEN).pathname, { cuerpo: `copia ${new URL(p.url).pathname}` }); }
    };
  };
  const contexto = {
    self: {
      location: { origin: ORIGEN },
      addEventListener: (tipo, fn) => { manejadores[tipo] = fn; },
      skipWaiting: async () => undefined,
      clients: { claim: async () => undefined }
    },
    caches: {
      open: async (n) => abrir(n),
      keys: async () => [...caches.keys()],
      delete: async (n) => caches.delete(n),
      match: async (url, { cacheName }) => abrir(cacheName).match(url)
    },
    fetch: async (p) => red(p),
    Request: class { constructor(url) { this.url = new URL(url, ORIGEN).href; } },
    URL,
    Set,
    Promise
  };
  vm.runInNewContext(codigoServiceWorker({ version: 'abc123', idiomas: IDIOMAS, idiomaPorDefecto: 'es' }), contexto);
  return { manejadores, caches };
}

function evento(url, { method = 'GET', mode = 'cors' } = {}) {
  const e = { request: { url, method, mode }, respuesta: null, respondWith(p) { this.respuesta = p; } };
  return e;
}

test('el service worker compila y lleva la versión, las páginas sin conexión y los recursos', () => {
  const codigo = codigoServiceWorker({ version: 'abc123', idiomas: IDIOMAS, idiomaPorDefecto: 'es' });
  new vm.Script(codigo);
  assert.ok(codigo.includes("'pia-publico-abc123'"));
  for (const i of IDIOMAS) assert.ok(codigo.includes(`/sin-conexion/${i}.html`));
  for (const r of RECURSOS_PWA) assert.ok(codigo.includes(r));
  assert.throws(() => codigoServiceWorker({ version: "x'; alert(1); '", idiomas: IDIOMAS, idiomaPorDefecto: 'es' }), /no válida/);
});

test('la versión cambia con el contenido de la compilación', () => {
  assert.equal(versionCompilacion(['a', 'b']), versionCompilacion(['a', 'b']));
  assert.notEqual(versionCompilacion(['a', 'b']), versionCompilacion(['a', 'c']));
});

test('no intercepta otros orígenes, peticiones que no son GET, JSON ni consultas', () => {
  const { manejadores } = cargarWorker({ red: async () => ({ ok: true, type: 'basic', clone() { return this; } }) });
  for (const e of [
    evento('https://firestore.googleapis.com/v1/projects/x/databases/(default)/documents/published_data/portal'),
    evento('http://127.0.0.1:8085/v1/projects/demo-pia/databases/(default)/documents:batchGet', { method: 'POST' }),
    evento('https://identitytoolkit.googleapis.com/v1/accounts:lookup', { method: 'POST' }),
    evento(`${ORIGEN}/es/`, { method: 'POST', mode: 'navigate' }),
    evento(`${ORIGEN}/datos.json`),
    evento(`${ORIGEN}/img/L1.webp`),
    evento(`${ORIGEN}/_next/static/chunks/a.js?v=1`),
    evento(`${ORIGEN}/vendor/tesseract/worker.min.js`)
  ]) {
    manejadores.fetch(e);
    assert.equal(e.respuesta, null, e.request.url);
  }
});

test('navegación: siempre la red; sin red, la página «Sin conexión» del idioma; el HTML no se guarda', async () => {
  let conRed = true;
  const { manejadores, caches } = cargarWorker({
    red: async (p) => {
      if (!conRed) throw new TypeError('Failed to fetch');
      return { ok: true, type: 'basic', cuerpo: `red ${p.url}`, clone() { return this; } };
    }
  });
  const instalar = { waitUntil(p) { this.p = p; } };
  manejadores.install(instalar);
  await instalar.p;
  const cache = caches.get('pia-publico-abc123');
  assert.ok(cache.has('/sin-conexion/en.html') && cache.has('/manifest.webmanifest'));

  const e1 = evento(`${ORIGEN}/en/vehiculos/`, { mode: 'navigate' });
  manejadores.fetch(e1);
  assert.equal((await e1.respuesta).cuerpo, `red ${ORIGEN}/en/vehiculos/`);
  assert.ok(![...cache.keys()].some((k) => k.startsWith('/en/')), 'el HTML no se guarda');

  conRed = false;
  const e2 = evento(`${ORIGEN}/en/vehiculos/`, { mode: 'navigate' });
  manejadores.fetch(e2);
  assert.equal((await e2.respuesta).cuerpo, 'copia /sin-conexion/en.html');
  const e3 = evento(`${ORIGEN}/directorio/`, { mode: 'navigate' });
  manejadores.fetch(e3);
  assert.equal((await e3.respuesta).cuerpo, 'copia /sin-conexion/es.html');
});

test('al activarse borra las cachés de otras versiones', async () => {
  const { manejadores, caches } = cargarWorker({ red: async () => ({ ok: true }) });
  caches.set('pia-publico-viejo', new Map());
  caches.set('pia-publico-abc123', new Map());
  const activar = { waitUntil(p) { this.p = p; } };
  manejadores.activate(activar);
  await activar.p;
  assert.deepEqual([...caches.keys()], ['pia-publico-abc123']);
});

test('página «Sin conexión»: CSP sin scripts ni estilos en línea y textos escapados', () => {
  const html = paginaSinConexion({
    idioma: 'en',
    lang: 'en',
    textos: { titulo: 'Offline <b>', texto: 'a & b', nota: '"n"', reintentar: 'Retry', inicio: 'Home', logo: 'PIA' }
  });
  assert.ok(html.includes("script-src 'self'") && html.includes("style-src 'self'"));
  assert.ok(!/<script(?![^>]*\bsrc=)/.test(html), 'sin scripts en línea');
  assert.ok(!/\sstyle=|\son[a-z]+=/.test(html), 'sin estilos ni manejadores en línea');
  assert.ok(html.includes('Offline &lt;b&gt;') && html.includes('a &amp; b') && html.includes('&quot;n&quot;'));
  assert.ok(html.includes('href="/en/"') && html.includes('lang="en"'));
});
