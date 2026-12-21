// Paso posterior a `next build` del panel (exportación estática en out/):
//
// 1. CSP por página con los hashes SHA-256 de los <script> en línea que genera Next (una
//    exportación estática no puede usar nonces). Sin 'unsafe-inline' ni 'unsafe-eval'.
// 2. Falla si encuentra manejadores en línea (on…=) o atributos style= (la CSP los bloquearía y el
//    proyecto no los admite).
// 3. Verifica que cada página lleve <meta name="robots" content="noindex, nofollow"> y que el
//    JavaScript no contenga claves privadas, la configuración de la semilla ni el proyecto personal.
// 4. Copia el resultado a dist-admin/ en la raíz del repositorio. NO va dentro de dist/: dist/publico
//    es el sitio público (otro sitio de Hosting) y el panel no debe publicarse por accidente en él.
//
// Las directivas que una <meta> no admite (frame-ancestors) y los demás encabezados van en la
// configuración del hosting (docs/admin-next.md).
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { politicaCsp } from './csp.mjs';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(app, 'out');
const destino = path.resolve(app, '..', '..', 'dist-admin');
const conEmulador = process.env.PIA_EMULADOR === '1';
// Origen de la base de visitas (Realtime Database) del entorno, exacto ('' = sin base).
const baseVisitas = process.env.PIA_VISITAS_URL ?? '';
const origenFunciones = process.env.PIA_FUNCIONES_ORIGEN ?? '';

function archivos(dir, ext) {
  const lista = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = path.join(dir, nombre);
    if (statSync(ruta).isDirectory()) lista.push(...archivos(ruta, ext));
    else if (nombre.endsWith(ext)) lista.push(ruta);
  }
  return lista;
}

const SCRIPT_EN_LINEA = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;

function aplicarCsp(archivo) {
  let html = readFileSync(archivo, 'utf8');
  const rel = path.relative(out, archivo);
  if (html.includes('http-equiv="Content-Security-Policy"')) return 0;
  const hashes = new Set();
  for (const m of html.matchAll(SCRIPT_EN_LINEA)) hashes.add(createHash('sha256').update(m[1], 'utf8').digest('base64'));
  const sinScripts = html.replace(SCRIPT_EN_LINEA, '');
  if (/\son[a-z]+=["']/i.test(sinScripts)) throw new Error(`${rel} tiene un manejador de eventos en línea (on…=).`);
  if (/\sstyle=["']/i.test(sinScripts)) throw new Error(`${rel} tiene atributos style= (la CSP style-src 'self' los bloquea).`);
  if (!/<meta name="robots" content="noindex, ?nofollow\b/i.test(html)) throw new Error(`${rel} no tiene <meta name="robots" content="noindex, nofollow">.`);
  const meta = `<meta http-equiv="Content-Security-Policy" content="${politicaCsp({ hashes: [...hashes], emulador: conEmulador, baseVisitas, origenFunciones })}"/>`;
  html = html.replace(/(<head[^>]*>\s*(?:<meta charSet="utf-8"\/>)?)/i, `$1${meta}`);
  writeFileSync(archivo, html);
  return hashes.size;
}

// Textos que nunca deben quedar en el JavaScript publicado. (El SDK de Auth trae como constantes las
// direcciones de gapi/reCAPTCHA aunque no las use; no se revisan aquí: la CSP script-src 'self' impide
// cargarlas.)
const PROHIBIDOS = [
  { re: /pia-portal-integridad/, motivo: 'proyecto personal pia-portal-integridad' },
  { re: /seed\.config|PIA_SEED_/, motivo: 'referencia a la configuración de la semilla' },
  { re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/, motivo: 'clave privada' }
];

function revisarJs() {
  for (const archivo of archivos(out, '.js')) {
    const js = readFileSync(archivo, 'utf8');
    for (const { re, motivo } of PROHIBIDOS) {
      if (re.test(js)) throw new Error(`${path.relative(out, archivo)} contiene ${motivo}.`);
    }
    if (!conEmulador && /127\.0\.0\.1:(8085|9099|9000)/.test(js)) throw new Error(`${path.relative(out, archivo)} apunta a los emuladores en una compilación sin --entorno emulador.`);
  }
}

if (!existsSync(out)) throw new Error('No existe out/: ejecute next build primero.');

let paginas = 0;
let totalHashes = 0;
for (const archivo of archivos(out, '.html')) {
  totalHashes += aplicarCsp(archivo);
  paginas += 1;
}
revisarJs();

rmSync(destino, { recursive: true, force: true });
mkdirSync(path.dirname(destino), { recursive: true });
cpSync(out, destino, { recursive: true });

console.log(`Panel: CSP (${conEmulador ? 'con emuladores' : 'producción'}) en ${paginas} páginas (${totalHashes} scripts en línea); copiado a dist-admin/`);
