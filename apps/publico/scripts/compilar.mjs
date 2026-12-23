// Compila (o arranca en desarrollo) el sitio público.
//
//   node scripts/compilar.mjs [build|dev] [--entorno local]
//
// - build (por defecto): `next build` + postbuild.mjs (CSP por página, puentes, copia a dist/publico).
//   Sin --entorno es una instalación real y lee PIA_ENTORNO, PIA_URL_PUBLICA y PIA_GA_ID (entorno.mjs).
// - dev: `next dev` en 127.0.0.1:3100, siempre `local`; pasa `/api/**` al servidor del PIA (next.config.ts).
//
// La elección llega a Next por variables de proceso (PIA_ENTORNO, PIA_URL_PUBLICA, PIA_GA_ID) que
// next.config.ts copia a `env` (se incrustan en el JavaScript al compilar). No hay archivos .env.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENTORNO_LOCAL, resolverEntorno } from './entorno.mjs';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

const args = process.argv.slice(2);
const modo = args[0] === 'dev' || args[0] === 'build' ? args.shift() : 'build';
let pedido = modo === 'dev' ? ENTORNO_LOCAL : '';
const i = args.indexOf('--entorno');
if (i !== -1) {
  pedido = String(args[i + 1] ?? '');
  if (!pedido) { console.error('Falta el nombre después de --entorno.'); process.exit(1); }
  args.splice(i, 2);
}
if (args.length > 0) { console.error(`Argumentos no reconocidos: ${args.join(' ')}`); process.exit(1); }

let entorno;
try {
  entorno = resolverEntorno(pedido);
} catch (e) {
  console.error(`[compilar] ${e instanceof Error ? e.message : e}`);
  process.exit(1);
}

const env = {
  ...process.env,
  PIA_ENTORNO: entorno.nombre,
  PIA_URL_PUBLICA: entorno.urlSitioPublico,
  PIA_GA_ID: entorno.idMedicion
};

console.log(`[compilar] Sitio público: entorno ${entorno.nombre || '(sin declarar)'}, ${entorno.urlSitioPublico || 'sin origen público'}, ` +
  `${entorno.idMedicion ? `Google Analytics ${entorno.idMedicion}` : 'sin Google Analytics'}.`);
if (!entorno.urlSitioPublico) {
  console.warn('[compilar] Aviso: sin PIA_URL_PUBLICA los metadatos de las páginas (canonical, idiomas, vista previa al compartir)\n' +
    '            no llevan la dirección del sitio. Defínala antes de compilar una instalación real.');
}

const next = require.resolve('next/dist/bin/next');
const argsNext = modo === 'dev' ? ['dev', '--port', '3100', '--hostname', '127.0.0.1'] : ['build'];
const r = spawnSync(process.execPath, [next, ...argsNext], { cwd: app, env, stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status ?? 1);

if (modo === 'build') {
  const p = spawnSync(process.execPath, [path.join(app, 'scripts', 'postbuild.mjs')], { cwd: app, env, stdio: 'inherit' });
  process.exit(p.status ?? 1);
}
