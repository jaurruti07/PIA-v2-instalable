// Compila (o arranca en desarrollo) el sitio público para un entorno de Firebase.
//
//   node scripts/compilar.mjs [build|dev] [--entorno <nombre>]
//
// - build (por defecto): `next build` + postbuild.mjs (CSP por página, puentes, copia a dist/publico).
//   Sin --entorno la compilación es segura para producción pero sin proyecto real (ver entorno.mjs).
// - dev: `next dev` en 127.0.0.1:3100; sin --entorno usa `emulador`.
//
// La elección llega a Next por variables de proceso (PIA_ENTORNO, PIA_EMULADOR,
// PIA_FIREBASE_CONFIG_JSON, PIA_URL_PUBLICA, PIA_VISITAS_*, PIA_GA_ID) que next.config.ts copia a `env` (se incrustan en el JavaScript al
// compilar). No hay archivos .env.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolverEntorno } from './entorno.mjs';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

const args = process.argv.slice(2);
const modo = args[0] === 'dev' || args[0] === 'build' ? args.shift() : 'build';
let nombre = modo === 'dev' ? 'emulador' : '';
const i = args.indexOf('--entorno');
if (i !== -1) {
  nombre = String(args[i + 1] ?? '');
  if (!nombre) { console.error('Falta el nombre después de --entorno.'); process.exit(1); }
  args.splice(i, 2);
}
if (args.length > 0) { console.error(`Argumentos no reconocidos: ${args.join(' ')}`); process.exit(1); }
if (process.env.PIA_CSP_EMULADOR !== undefined) {
  console.error('PIA_CSP_EMULADOR ya no se usa: el emulador se elige con --entorno emulador.');
  process.exit(1);
}

let entorno;
try {
  entorno = await resolverEntorno(nombre);
} catch (e) {
  console.error(`[compilar] ${e instanceof Error ? e.message : e}`);
  process.exit(1);
}

const env = {
  ...process.env,
  PIA_ENTORNO: entorno.nombre,
  PIA_EMULADOR: entorno.emulador ? '1' : '0',
  PIA_FIREBASE_CONFIG_JSON: JSON.stringify(entorno.firebaseConfig),
  PIA_URL_PUBLICA: entorno.urlSitioPublico,
  // Auditoría de visitas (Realtime Database): '' = sin base, no se registra ni se lee.
  PIA_VISITAS_URL: entorno.baseVisitas?.url ?? '',
  PIA_VISITAS_NS: entorno.baseVisitas?.ns ?? '',
  // Google Analytics 4 (measurementId del entorno): '' = el sitio no lo carga. docs/google-analytics.md
  PIA_GA_ID: entorno.idMedicion
};

if (!entorno.nombre) {
  console.warn('[compilar] Sin --entorno: configuración ficticia demo-pia, sin emuladores y con CSP de producción.\n' +
    '            El sitio compilado no lee datos. Use --entorno emulador (local) o --entorno <nombre> (proyecto real).');
} else {
  console.log(`[compilar] Entorno "${entorno.nombre}": proyecto ${entorno.firebaseConfig.projectId}${entorno.emulador ? ' + emuladores locales' : ''}.`);
}
if (entorno.idMedicion) {
  console.log(`[compilar] Google Analytics: ${entorno.idMedicion}${entorno.emulador ? ' (ID de prueba: las e2e interceptan Google)' : ''}.`);
} else if (entorno.nombre && !entorno.emulador) {
  console.warn(`[compilar] Aviso: el entorno "${entorno.nombre}" no tiene firebaseConfig.measurementId: el sitio se compila SIN Google Analytics\n` +
    '            (la auditoría de visitas propia sigue igual). Ver docs/google-analytics.md.');
}

const next = require.resolve('next/dist/bin/next');
const argsNext = modo === 'dev' ? ['dev', '--port', '3100', '--hostname', '127.0.0.1'] : ['build'];
const r = spawnSync(process.execPath, [next, ...argsNext], { cwd: app, env, stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status ?? 1);

if (modo === 'build') {
  const p = spawnSync(process.execPath, [path.join(app, 'scripts', 'postbuild.mjs')], { cwd: app, env, stdio: 'inherit' });
  process.exit(p.status ?? 1);
}
