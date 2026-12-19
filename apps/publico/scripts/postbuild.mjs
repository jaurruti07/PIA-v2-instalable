// Paso posterior a `next build` (exportación estática en out/):
//
// 1. CSP por página: Next genera <script> en línea (arranque y carga RSC `self.__next_f.push`).
//    Una exportación estática no puede usar nonces (requieren un servidor por petición), así que se
//    calcula el hash SHA-256 de cada script en línea de cada página y se inserta una
//    <meta http-equiv="Content-Security-Policy"> con script-src 'self' + esos hashes, sin
//    'unsafe-inline'. Las directivas que una <meta> no admite (frame-ancestors, report-to) van
//    como encabezados HTTP en firebase.json (ver docs/migracion-next.md).
// 2. Páginas puente de las rutas heredadas sin idioma (p. ej. /vehiculos/ → /es/vehiculos/), sin
//    script en línea: meta refresh + /redireccion-idioma.js (respeta el idioma guardado).
// 3. Copia el resultado a dist/publico/ en la raíz del repositorio.
//
// El emulador local de Firestore solo entra en connect-src si la compilación se hizo con
// `--entorno emulador` (PIA_EMULADOR=1, lo define scripts/compilar.mjs). Sin eso, la CSP es la de
// producción. La política está en scripts/csp.mjs.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { politicaCsp } from './csp.mjs';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(app, 'out');
const destino = path.resolve(app, '..', '..', 'dist', 'publico');

// Rutas migradas que necesitan página puente (mantener igual a PAGINAS con migrada: true en src/lib/rutas.ts).
const RUTAS_PUENTE = ['vehiculos', 'gobierno_en_numeros', 'riesgo', 'directorio', 'canales-por-la-integridad'];
// La portada (raíz '/') también tiene puente: '' → /<idioma>/. Va aparte para no tocar la lista.
const RUTA_PORTADA_PUENTE = '';
const IDIOMA_POR_DEFECTO = 'es';

const conEmulador = process.env.PIA_EMULADOR === '1';
const politica = (hashes) => politicaCsp({ hashes, emulador: conEmulador });

function archivosHtml(dir) {
  const lista = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = path.join(dir, nombre);
    if (statSync(ruta).isDirectory()) lista.push(...archivosHtml(ruta));
    else if (nombre.endsWith('.html')) lista.push(ruta);
  }
  return lista;
}

// <script> sin src: su contenido exacto es lo que el navegador compara con el hash.
const SCRIPT_EN_LINEA = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;

function aplicarCsp(archivo) {
  let html = readFileSync(archivo, 'utf8');
  if (html.includes('http-equiv="Content-Security-Policy"')) return 0;
  const hashes = new Set();
  for (const m of html.matchAll(SCRIPT_EN_LINEA)) {
    hashes.add(createHash('sha256').update(m[1], 'utf8').digest('base64'));
  }
  if (/\son[a-z]+=["']/i.test(html.replace(SCRIPT_EN_LINEA, ''))) {
    throw new Error(`${path.relative(out, archivo)} tiene un manejador de eventos en línea (on…=): la CSP lo bloquearía.`);
  }
  if (/\sstyle=["']/i.test(html.replace(SCRIPT_EN_LINEA, ''))) {
    console.warn(`Aviso: ${path.relative(out, archivo)} tiene atributos style= (la CSP style-src 'self' los bloquea).`);
  }
  const meta = `<meta http-equiv="Content-Security-Policy" content="${politica([...hashes])}"/>`;
  // Justo después de <meta charset>, antes de cualquier script.
  html = html.replace(/(<head[^>]*>\s*(?:<meta charSet="utf-8"\/>)?)/i, `$1${meta}`);
  writeFileSync(archivo, html);
  return hashes.size;
}

function paginaPuente(ruta) {
  const dir = path.join(out, ruta);
  mkdirSync(dir, { recursive: true });
  const href = ruta ? `/${IDIOMA_POR_DEFECTO}/${ruta}/` : `/${IDIOMA_POR_DEFECTO}/`;
  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"/>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; base-uri 'none'; form-action 'none'"/>
<meta name="robots" content="noindex"/>
<link rel="canonical" href="${href}"/>
<meta http-equiv="refresh" content="0; url=${href}"/>
<script src="/redireccion-idioma.js" data-ruta="${ruta}"></script>
<title>Redirigiendo…</title></head>
<body><p><a href="${href}">Continuar a ${href}</a></p></body></html>
`;
  writeFileSync(path.join(dir, 'index.html'), html);
}

if (!existsSync(out)) throw new Error('No existe out/: ejecute next build primero.');

let paginas = 0;
let totalHashes = 0;
for (const archivo of archivosHtml(out)) {
  totalHashes += aplicarCsp(archivo);
  paginas += 1;
}
for (const ruta of RUTAS_PUENTE) paginaPuente(ruta);
if (existsSync(path.join(out, 'index.html'))) throw new Error('out/index.html ya existe: la portada puente lo pisaría.');
paginaPuente(RUTA_PORTADA_PUENTE);

rmSync(destino, { recursive: true, force: true });
mkdirSync(path.dirname(destino), { recursive: true });
cpSync(out, destino, { recursive: true });

console.log(`CSP (${conEmulador ? 'con emulador' : 'producción'}) con hashes en ${paginas} páginas (${totalHashes} scripts en línea); puentes: /, ${RUTAS_PUENTE.join(', ')}; copiado a ${path.relative(path.resolve(app, '..', '..'), destino)}/`);
