// Archivos de los dos sitios y sus encabezados (los que tenía el hospedaje de Firebase).
import assert from 'node:assert/strict';
import { connect } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { prepararEntorno, type Entorno } from './apoyo';

let e: Entorno;
before(async () => { e = await prepararEntorno(); });
after(async () => { await e.cerrar(); });

const COMUNES = {
  'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff', 'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin', 'strict-transport-security': 'max-age=31536000; includeSubDomains'
};
const PUBLICO = {
  ...COMUNES, 'referrer-policy': 'strict-origin-when-cross-origin', 'x-robots-tag': null,
  'permissions-policy': 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=()',
  'content-security-policy': "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests"
};
const PANEL = {
  ...COMUNES, 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'content-security-policy': "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests"
};
const TESSERACT = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const REVISAR = 'public, max-age=0, must-revalidate';
const SEMANA = 'public, max-age=604800';
const SIEMPRE = 'public, max-age=31536000, immutable';

function comprobar(encabezados: Headers, esperados: Record<string, string | null>, ruta: string): void {
  for (const [k, v] of Object.entries(esperados)) assert.equal(encabezados.get(k), v, `${ruta}: ${k}`);
}

describe('archivos estáticos', () => {
  it('el sitio público: cada archivo con sus encabezados', async () => {
    const casos: [string, Record<string, string | null>][] = [
      ['/', { 'cache-control': REVISAR }], ['/es/', { 'cache-control': REVISAR }], ['/img/logo.png', { 'cache-control': SEMANA }],
      ['/_next/static/a1b2.js', { 'cache-control': SIEMPRE }], ['/sw.js', { 'cache-control': 'no-cache' }],
      ['/manifest.webmanifest', { 'cache-control': 'no-cache', 'content-type': 'application/manifest+json; charset=utf-8' }],
      ['/vendor/tesseract/worker.min.js', { 'cache-control': SEMANA, 'content-security-policy': TESSERACT }]
    ];
    for (const [ruta, propios] of casos) {
      const r = await e.pedirPublico(ruta);
      assert.equal(r.estado, 200, ruta);
      comprobar(r.encabezados, { ...PUBLICO, ...propios }, ruta);
    }
  });

  it('el panel: nada queda guardado salvo los archivos con huella', async () => {
    for (const ruta of ['/', '/es/', '/img/logo.png', '/sw.js']) comprobar((await e.pedirPanel(ruta)).encabezados, { ...PANEL, 'cache-control': 'no-store' }, ruta);
    comprobar((await e.pedirPanel('/_next/static/a1b2.js')).encabezados, { ...PANEL, 'cache-control': SIEMPRE }, 'con huella');
  });

  it('una carpeta sin barra final redirige dentro del sitio', async () => {
    const r = await e.pedirPublico('/es');
    assert.equal(r.estado, 301);
    assert.equal(r.encabezados.get('location'), '/es/');
    for (const ruta of ['//otro.invalid', '//otro.invalid/', '/%2f%2fotro.invalid', '//es']) {
      assert.doesNotMatch((await e.pedirPublico(ruta)).encabezados.get('location') ?? '/', /^(\/\/|https?:)/, ruta);
    }
  });

  it('lo que no está: 404 con la página del sitio y los mismos encabezados', async () => {
    for (const pedir of [e.pedirPublico, e.pedirPanel]) {
      const r = await pedir('/no/existe/');
      assert.equal(r.estado, 404);
      assert.match(r.texto, /no está/);
      assert.equal(r.encabezados.get('cache-control'), 'no-cache');
      comprobar(r.encabezados, pedir === e.pedirPublico ? PUBLICO : PANEL, '404');
    }
    assert.equal((await e.pedirPublico('/', { metodo: 'POST' })).estado, 404);
  });

  it('no sirve archivos que empiezan con punto', async () => {
    for (const ruta of ['/.oculto', '/.carpeta/dato.txt', '/%2eoculto', '/es/../.oculto', '/.carpeta/']) {
      const r = await e.pedirPublico(ruta);
      assert.equal(r.estado, 404, ruta);
      assert.ok(!r.texto.includes('contenido-oculto'));
    }
  });

  it('no se puede salir de la carpeta', async () => {
    // A mano: fetch resuelve los «..» antes de enviar.
    const crudo = (puerto: number, ruta: string) => new Promise<string>((listo, falla) => {
      const s = connect(puerto, '127.0.0.1', () => { s.write(`GET ${ruta} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`); });
      let texto = '';
      s.on('data', (d: Buffer) => { texto += d.toString('latin1'); }).on('end', () => { listo(texto); }).on('error', falla);
    });
    const rutas = ['/../../../../../../etc/hosts', '/..%2f..%2f..%2f..%2f..%2f..%2fetc%2fhosts', '/%2e%2e/%2e%2e/%2e%2e/%2e%2e/%2e%2e/etc/hosts', '/es/..%5c..%5c..%5cetc%5chosts', '/es/%00', '//etc/hosts'];
    for (const base of [e.publico, e.panel]) {
      for (const ruta of rutas) {
        const r = await crudo(Number(new URL(base).port), ruta);
        assert.match(r, /^HTTP\/1\.1 (400|403|404) /, `${ruta}: ${r.slice(0, 60)}`);
        assert.doesNotMatch(r, /localhost|broadcasthost/, ruta);
      }
    }
  });

  it('sin TLS (pruebas locales) no manda HSTS ni upgrade-insecure-requests, y la cookie no lleva Secure', async () => {
    await e.cerrar();
    e = await prepararEntorno({ config: { sinTls: true } });
    const r = await e.pedirPublico('/');
    assert.equal(r.encabezados.get('strict-transport-security'), null);
    assert.doesNotMatch(r.encabezados.get('content-security-policy') ?? '', /upgrade/);
    const u = await e.usuario();
    const s = await e.pedirPanel('/api/admin/sesion', { metodo: 'POST', cuerpo: { correo: u.correo, contrasena: u.contrasena } });
    assert.match(s.encabezados.getSetCookie()[0] ?? '', /^pia_sesion=[A-Za-z0-9_-]{43}; Path=\/; HttpOnly; SameSite=Strict$/);
  });
});
