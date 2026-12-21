// Compila (o arranca en desarrollo) el panel para un entorno de Firebase.
//
//   node scripts/compilar.mjs [build|dev] [--entorno <nombre>]
//
// - Antes de compilar: catálogos de textos y miniaturas de imágenes (scripts/miniaturas.mjs).
// - build (por defecto): `next build` + postbuild.mjs (CSP por página, copia a dist-admin/).
// - dev: `next dev` en 127.0.0.1:3300; sin --entorno usa `emulador`.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolverEntorno } from './entorno.mjs';
import { generarMiniaturas } from './miniaturas.mjs';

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
  // Alta de usuarios (función crearUsuario): región y origen; '' = sin función en este entorno.
  PIA_FUNCIONES_REGION: entorno.funciones?.region ?? '',
  PIA_FUNCIONES_ORIGEN: entorno.funciones?.origen ?? ''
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

if (!entorno.nombre) {
  console.warn('[compilar] Sin --entorno: configuración ficticia demo-pia, sin emuladores y con CSP de producción.\n' +
    '            El panel compilado no puede iniciar sesión. Use --entorno emulador (local) o --entorno <nombre>.');
} else {
  console.log(`[compilar] Entorno "${entorno.nombre}": proyecto ${entorno.firebaseConfig.projectId}${entorno.emulador ? ' + emuladores locales' : ''}.`);
}

const next = require.resolve('next/dist/bin/next');
const argsNext = modo === 'dev' ? ['dev', '--port', '3300', '--hostname', '127.0.0.1'] : ['build'];
const r = spawnSync(process.execPath, [next, ...argsNext], { cwd: app, env, stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status ?? 1);

if (modo === 'build') {
  const p = spawnSync(process.execPath, [path.join(app, 'scripts', 'postbuild.mjs')], { cwd: app, env, stdio: 'inherit' });
  process.exit(p.status ?? 1);
}
