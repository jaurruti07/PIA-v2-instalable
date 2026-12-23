// Compila lo que usan las pruebas e2e (npm run test:e2e:compilar): el servidor, el panel y el sitio público
// dos veces, primero con un ID de medición de prueba (dist/publico-analitica) y luego sin Google Analytics
// (dist/publico). Llevan la dirección local de las pruebas: no sirven para entregar; para eso se compila sin
// `--entorno local`.
import { spawnSync } from 'node:child_process';
import { renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PIA_URL_PUBLICA = 'http://127.0.0.1:3200';

/** @param {string} script @param {string[]} [args] @param {Record<string, string>} [env] */
function npm(script, args = [], env = {}) {
  const r = spawnSync('npm', ['run', script, '--', ...args], {
    cwd: raiz, stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, PIA_URL_PUBLICA, ...env }
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const conAnalitica = path.join(raiz, 'dist', 'publico-analitica');
npm('build:publico', ['--entorno', 'local'], { PIA_GA_PRUEBA: 'G-PRUEBAE2E0' });
rmSync(conAnalitica, { recursive: true, force: true });
renameSync(path.join(raiz, 'dist', 'publico'), conAnalitica);
npm('build:publico', ['--entorno', 'local']);
npm('build:admin', ['--entorno', 'local']);
npm('build:servidor');
