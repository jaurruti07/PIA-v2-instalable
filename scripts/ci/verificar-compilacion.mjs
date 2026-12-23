// Revisa una compilación de publicación (sitio público en dist/publico y panel en dist-admin) antes
// de desplegarla o de darla por buena en la CI. Termina con código 1 y la lista de problemas.
//
//   node scripts/ci/verificar-compilacion.mjs [--entorno <nombre>]
//
// Comprueba:
//   - que existan dist/publico/ y dist-admin/ con páginas HTML;
//   - que cada página HTML traiga su <meta http-equiv="Content-Security-Policy"> (la pone postbuild)
//     sin 'unsafe-inline' / 'unsafe-eval' en script-src;
//   - que ningún archivo mencione un origen de emulador (127.0.0.1 / localhost en 8085, 9099, 4000,
//     4400, 9150): una compilación de publicación no puede hablar con un emulador;
//   - que no se publiquen archivos internos (.env, reglas, configuración de la semilla, credenciales,
//     registros, mapas de fuente);
//   - que nunca aparezca el proyecto personal pia-portal-integridad;
//   - que el panel no cargue Google Analytics y que nada lleve el ID de medición de prueba de las e2e;
//   - con --entorno <nombre>: que aparezca el projectId de scripts/firebase/entornos/<nombre>.config.js
//     (la compilación apunta al proyecto correcto). El ficticio demo-pia sí puede aparecer: es el valor
//     de respaldo de src/config/firebase.ts cuando no se inyecta configuración.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const i = args.indexOf('--entorno');
const entorno = i >= 0 ? String(args[i + 1] ?? '') : '';
if (i >= 0 && !/^[a-z0-9-]+$/.test(entorno)) {
  console.error('verificar-compilacion: nombre de entorno no válido.');
  process.exit(2);
}

const SALIDAS = [path.join(raiz, 'dist', 'publico'), path.join(raiz, 'dist-admin')];
const EMULADOR = /(?:127\.0\.0\.1|localhost|\[::1\]):(?:8085|9099|4000|4400|9150)\b/;
const PROHIBIDOS = [
  /(^|\/)\.env/, /\.rules$/, /seed\.config/, /service-account/i, /gha-creds-/, /\.log$/, /\.map$/,
  /(^|\/)firebase\.json$/, /(^|\/)\.firebaserc$/
];
// ID de medición de prueba de las e2e (package.json → test:e2e, PIA_GA_PRUEBA).
const ID_GA_PRUEBA = 'G-PRUEBAE2E0';
const TEXTO = /\.(html?|js|mjs|css|json|txt|xml|webmanifest|svg)$/i;

const problemas = [];
const avisar = (m) => problemas.push(m);

function archivos(dir) {
  const lista = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = path.join(dir, nombre);
    if (statSync(ruta).isDirectory()) lista.push(...archivos(ruta));
    else lista.push(ruta);
  }
  return lista;
}

let projectIdEsperado = '';
if (entorno && entorno !== 'emulador') {
  const archivo = path.join(raiz, 'scripts', 'firebase', 'entornos', `${entorno}.config.js`);
  if (!existsSync(archivo)) {
    console.error(`verificar-compilacion: no existe ${path.relative(raiz, archivo)}.`);
    process.exit(2);
  }
  projectIdEsperado = String((await import(pathToFileURL(archivo).href)).firebaseConfig?.projectId ?? '');
}

const resumen = [];
for (const salida of SALIDAS) {
  const rel = path.relative(raiz, salida);
  if (!existsSync(salida)) { avisar(`${rel}/ no existe: compile antes (build:publico / build:admin).`); continue; }
  const todos = archivos(salida);
  const html = todos.filter((f) => f.endsWith('.html'));
  if (!html.length) avisar(`${rel}/ no tiene páginas HTML.`);
  let conProyecto = false;
  for (const f of todos) {
    const r = path.relative(salida, f).split(path.sep).join('/');
    if (PROHIBIDOS.some((p) => p.test(r))) avisar(`${rel}/${r}: archivo interno que no debe publicarse.`);
    if (!TEXTO.test(f)) continue;
    const contenido = readFileSync(f, 'utf8');
    const emu = EMULADOR.exec(contenido);
    if (emu) avisar(`${rel}/${r}: menciona el emulador (${emu[0]}).`);
    if (contenido.includes('pia-portal-integridad')) avisar(`${rel}/${r}: menciona el proyecto pia-portal-integridad.`);
    // Google Analytics: solo el sitio público, nunca el panel; y nunca el ID de prueba de las e2e. El SDK de
    // Firebase trae la dirección sin «?id=» en una lista fija: eso no lo carga, y la CSP de la página no lo permite.
    const cargaAnalitica = f.endsWith('.html') ? 'googletagmanager.com' : 'googletagmanager.com/gtag/js?id=';
    if (salida.endsWith('dist-admin') && contenido.includes(cargaAnalitica)) avisar(`${rel}/${r}: el panel no debe cargar Google Analytics.`);
    if (contenido.includes(ID_GA_PRUEBA)) avisar(`${rel}/${r}: lleva el ID de medición de prueba de las e2e (${ID_GA_PRUEBA}).`);
    if (projectIdEsperado && contenido.includes(projectIdEsperado)) conProyecto = true;
    if (f.endsWith('.html')) {
      const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(contenido)?.[1];
      if (!csp) { avisar(`${rel}/${r}: sin <meta> de CSP.`); continue; }
      const scriptSrc = /script-src ([^;]+)/.exec(csp)?.[1] ?? '';
      if (/'unsafe-inline'|'unsafe-eval'/.test(scriptSrc)) avisar(`${rel}/${r}: script-src permite 'unsafe-inline' o 'unsafe-eval'.`);
    }
  }
  if (projectIdEsperado && !conProyecto) avisar(`${rel}/: no aparece el proyecto ${projectIdEsperado} (¿se compiló con --entorno ${entorno}?).`);
  resumen.push(`${rel}/ ${todos.length} archivos, ${html.length} páginas`);
}

console.log(`[verificar-compilacion] ${resumen.join('; ')}${entorno ? ` (entorno ${entorno}${projectIdEsperado ? `, proyecto ${projectIdEsperado}` : ''})` : ''}.`);
if (problemas.length) {
  console.error(`[verificar-compilacion] ${problemas.length} problema(s):`);
  for (const p of problemas.slice(0, 50)) console.error(`  - ${p}`);
  if (problemas.length > 50) console.error(`  … y ${problemas.length - 50} más.`);
  process.exit(1);
}
console.log('[verificar-compilacion] OK: CSP en todas las páginas, sin emuladores ni archivos internos.');
