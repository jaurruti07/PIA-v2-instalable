// Servidor estático del panel para las pruebas e2e: sirve dist-admin/ como lo haría el hosting
// (index.html por carpeta, barra final, 404.html) con los encabezados de seguridad del sitio `admin`
// de firebase.json (regla "**"), para que las pruebas corran con la misma CSP de encabezado que el
// hosting (incluida upgrade-insecure-requests). Solo escucha en 127.0.0.1. /__salud responde 200 aunque dist-admin/ no exista,
// para que Playwright pueda arrancar el resto de proyectos sin compilar el panel.
// Uso: node tests/e2e/admin/servidor-admin.mjs [puerto]
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'dist-admin');
const puerto = Number(process.argv[2] ?? process.env.PUERTO ?? 3400);

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2'
};

const firebase = JSON.parse(readFileSync(path.resolve(raiz, '..', 'firebase.json'), 'utf8'));
const sitioAdmin = firebase.hosting.find(h => h.target === 'admin');
const reglaGeneral = sitioAdmin.headers.find(r => r.source === '**');
if (!reglaGeneral) throw new Error('firebase.json: el sitio admin no tiene la regla de encabezados "**".');
const SEGURIDAD = {
  ...Object.fromEntries(reglaGeneral.headers.map(h => [h.key, h.value])),
  // Las pruebas nunca deben ver una copia en caché.
  'Cache-Control': 'no-store'
};

function enviar(res, archivo, estado = 200) {
  res.writeHead(estado, { 'Content-Type': TIPOS[path.extname(archivo)] ?? 'application/octet-stream', ...SEGURIDAD });
  createReadStream(archivo).pipe(res);
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  if (url.pathname === '/__salud') { res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok'); return; }
  let ruta;
  try { ruta = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end(); return; }
  const archivo = path.normalize(path.join(raiz, ruta));
  if (!archivo.startsWith(raiz)) { res.writeHead(403).end(); return; }
  if (existsSync(archivo) && statSync(archivo).isDirectory()) {
    if (!ruta.endsWith('/')) { res.writeHead(301, { Location: `${ruta}/${url.search}` }).end(); return; }
    const indice = path.join(archivo, 'index.html');
    if (existsSync(indice)) { enviar(res, indice); return; }
  } else if (existsSync(archivo)) { enviar(res, archivo); return; }
  const noEncontrada = path.join(raiz, '404.html');
  if (existsSync(noEncontrada)) enviar(res, noEncontrada, 404);
  else res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('dist-admin/ no existe: npm run build:admin -- --entorno emulador');
}).listen(puerto, '127.0.0.1', () => console.log(`dist-admin/ en http://127.0.0.1:${puerto}/`));
