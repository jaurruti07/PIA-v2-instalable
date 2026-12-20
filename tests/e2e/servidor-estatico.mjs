// Servidor estático mínimo para las pruebas e2e: sirve dist/publico como lo haría Firebase Hosting
// (index.html por carpeta, barra final obligatoria, 404.html y los encabezados `headers` del sitio
// `publico` de firebase.json, entre ellos la CSP del worker de tesseract). Solo escucha en 127.0.0.1.
// Uso: node tests/e2e/servidor-estatico.mjs [puerto]
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist', 'publico');
const puerto = Number(process.argv[2] ?? process.env.PUERTO ?? 3200);

// Encabezados del sitio `publico` de firebase.json (glob con path.matchesGlob o regex). Como en
// Firebase Hosting, si varias reglas fijan el mismo encabezado gana la última.
const firebase = JSON.parse(readFileSync(path.resolve(raiz, '..', '..', 'firebase.json'), 'utf8'));
const sitio = [firebase.hosting].flat().find((h) => h.target === 'publico') ?? {};
const reglas = (sitio.headers ?? []).map((r) => ({
  coincide: r.regex ? ((p) => new RegExp(r.regex).test(p)) : ((p) => path.matchesGlob(p, r.source)),
  encabezados: r.headers ?? []
}));

function encabezadosDe(rutaUrl) {
  const out = {};
  for (const r of reglas) if (r.coincide(rutaUrl)) for (const h of r.encabezados) out[h.key] = h.value;
  // Las pruebas no deben depender de la caché del navegador.
  out['Cache-Control'] = 'no-store';
  return out;
}

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.gz': 'application/gzip'
};

function enviar(res, archivo, estado = 200, rutaUrl = '/') {
  res.writeHead(estado, {
    ...encabezadosDe(rutaUrl),
    'Content-Type': TIPOS[path.extname(archivo)] ?? 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff'
  });
  createReadStream(archivo).pipe(res);
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  let ruta;
  try { ruta = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end(); return; }
  const archivo = path.normalize(path.join(raiz, ruta));
  if (!archivo.startsWith(raiz)) { res.writeHead(403).end(); return; }
  if (existsSync(archivo) && statSync(archivo).isDirectory()) {
    if (!ruta.endsWith('/')) { res.writeHead(301, { Location: `${ruta}/${url.search}` }).end(); return; }
    const indice = path.join(archivo, 'index.html');
    if (existsSync(indice)) { enviar(res, indice, 200, url.pathname); return; }
  } else if (existsSync(archivo)) { enviar(res, archivo, 200, url.pathname); return; }
  enviar(res, path.join(raiz, '404.html'), 404, url.pathname);
}).listen(puerto, '127.0.0.1', () => console.log(`dist/publico en http://127.0.0.1:${puerto}/`));
