// Compila (o arranca en desarrollo) el panel.
//
//   node scripts/compilar.mjs [build|dev] [--entorno local]
//
// - Sin --entorno es una instalación real y lee PIA_ENTORNO y PIA_URL_PUBLICA (entorno.mjs).
// - Antes de compilar: catálogos de textos y miniaturas de imágenes (scripts/miniaturas.mjs).
// - build (por defecto): `next build` + postbuild.mjs (CSP por página, copia a dist-admin/).
// - dev: `next dev` en 127.0.0.1:3300, siempre `local`; pasa `/api/**` al servidor del PIA, que debe tener
//   PIA_ORIGEN_PANEL=http://127.0.0.1:3300 (solo acepta peticiones de ese origen).
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENTORNO_LOCAL, resolverEntorno } from './entorno.mjs';
import { generarMiniaturas } from './miniaturas.mjs';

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
  PIA_URL_PUBLICA: entorno.urlSitioPublico
};

// Catálogos de textos que el panel compila (textos del sitio, por idioma): siempre al día con
// apps/publico/messages antes de compilar.
const gen = spawnSync(process.execPath, [path.join(app, '..', '..', 'scripts', 'admin', 'generar-catalogos-admin.mjs')], { stdio: 'inherit' });
if (gen.status !== 0) process.exit(gen.status ?? 1);

// Miniaturas de las imágenes elegibles (el panel no puede mostrar imágenes de otro origen).
try {
  await generarMiniaturas();
} catch (e) {
  console.error(`[miniaturas] ${e instanceof Error ? e.message : e}`);
  process.exit(1);
}

console.log(`[compilar] Panel: entorno ${entorno.nombre || '(sin declarar)'}, sitio público ${entorno.urlSitioPublico || '(sin declarar)'}.`);
if (!entorno.nombre || !entorno.urlSitioPublico) {
  console.warn('[compilar] Aviso: defina PIA_ENTORNO (p. ej. produccion) y PIA_URL_PUBLICA antes de compilar una instalación real:\n' +
    '            sin ellas el panel muestra «ENTORNO SIN DECLARAR» y no enlaza al sitio público.');
}

const next = require.resolve('next/dist/bin/next');
const argsNext = modo === 'dev' ? ['dev', '--port', '3300', '--hostname', '127.0.0.1'] : ['build'];
const r = spawnSync(process.execPath, [next, ...argsNext], { cwd: app, env, stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status ?? 1);

if (modo === 'build') {
  const p = spawnSync(process.execPath, [path.join(app, 'scripts', 'postbuild.mjs')], { cwd: app, env, stdio: 'inherit' });
  process.exit(p.status ?? 1);
}
