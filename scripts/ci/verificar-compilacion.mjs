// Revisa la compilación de los dos sitios (dist/publico y dist-admin) antes de instalarla o de darla por
// buena en la CI. Termina con código 1 y la lista de problemas.
//
//   node scripts/ci/verificar-compilacion.mjs                   → compilación para una instalación real
//   node scripts/ci/verificar-compilacion.mjs --entorno local   → compilación de pruebas (admite la dirección
//                                                                 local y el ID de Google Analytics de las e2e)
//
// Comprueba:
//   - que existan las dos carpetas con páginas HTML;
//   - que cada página traiga su <meta http-equiv="Content-Security-Policy"> (la pone postbuild) sin
//     'unsafe-inline' / 'unsafe-eval' en script-src y con conexiones solo a su propio servidor (más Google
//     Analytics, solo en el sitio público y solo si se compiló con PIA_GA_ID);
//   - que nada mencione Firebase ni googleapis.com;
//   - que el sitio público no contenga rutas de la API del panel, y que el panel no cargue Google Analytics;
//   - que no se publiquen archivos internos (.env, SQL, credenciales, registros, mapas de fuente).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ORIGENES_ANALITICA } from '../../apps/publico/scripts/csp.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const local = args[0] === '--entorno' && args[1] === 'local' && args.length === 2;
if (args.length > 0 && !local) {
  console.error('verificar-compilacion: el único argumento admitido es --entorno local.');
  process.exit(2);
}

const PUBLICO = path.join(raiz, 'dist', 'publico');
const ADMIN = path.join(raiz, 'dist-admin');
const PROHIBIDOS = [/(^|\/)\.env/, /\.sql$/, /seed\.config/, /service-account/i, /\.(pem|key)$/, /\.log$/, /\.map$/];
const NUBE = /firebase|firestore|googleapis/i;
// Salvo la de los datos de compilación de tesseract.js, que viajan dentro de esa biblioteca.
const DIRECCION_LOCAL = /(?:127\.0\.0\.1|localhost):\d{4,5}\b(?!\/dist\/tesseract)/;
// ID de medición de prueba de las e2e (PIA_GA_PRUEBA).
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

const directiva = (csp, nombre) => (new RegExp(`(?:^|; )${nombre} ([^;]+)`).exec(csp)?.[1] ?? '').split(' ').filter(Boolean);

function revisarCsp(donde, html, publico) {
  const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(html)?.[1];
  if (!csp) { avisar(`${donde}: sin <meta> de CSP.`); return; }
  if (directiva(csp, 'script-src').some((v) => v === "'unsafe-inline'" || v === "'unsafe-eval'")) {
    avisar(`${donde}: script-src permite 'unsafe-inline' o 'unsafe-eval'.`);
  }
  // Sin connect-src manda default-src (las páginas puente y «Sin conexión» lo llevan en 'none').
  const declaradas = directiva(csp, 'connect-src');
  const conexiones = declaradas.length ? declaradas : directiva(csp, 'default-src');
  const admitidas = new Set(["'self'", "'none'", ...(publico ? ORIGENES_ANALITICA.connect : [])]);
  if (!conexiones.length || conexiones.some((v) => !admitidas.has(v))) {
    avisar(`${donde}: solo puede conectarse a su propio servidor (${conexiones.join(' ') || 'sin connect-src ni default-src'}).`);
  }
}

const resumen = [];
for (const salida of [PUBLICO, ADMIN]) {
  const publico = salida === PUBLICO;
  const rel = path.relative(raiz, salida);
  if (!existsSync(salida)) { avisar(`${rel}/ no existe: compile antes (build:publico / build:admin).`); continue; }
  const todos = archivos(salida);
  const html = todos.filter((f) => f.endsWith('.html'));
  if (!html.length) avisar(`${rel}/ no tiene páginas HTML.`);
  for (const f of todos) {
    const r = path.relative(salida, f).split(path.sep).join('/');
    const donde = `${rel}/${r}`;
    if (PROHIBIDOS.some((p) => p.test(r))) avisar(`${donde}: archivo interno que no debe publicarse.`);
    if (!TEXTO.test(f)) continue;
    const contenido = readFileSync(f, 'utf8');
    const nube = NUBE.exec(contenido);
    if (nube) avisar(`${donde}: menciona «${nube[0]}».`);
    if (publico && contenido.includes('/api/admin')) avisar(`${donde}: el sitio público no debe conocer la API del panel.`);
    if (!publico && contenido.includes('googletagmanager.com')) avisar(`${donde}: el panel no debe cargar Google Analytics.`);
    if (!local) {
      if (contenido.includes(ID_GA_PRUEBA)) avisar(`${donde}: lleva el ID de medición de prueba de las e2e (${ID_GA_PRUEBA}).`);
      const dir = DIRECCION_LOCAL.exec(contenido);
      if (dir) avisar(`${donde}: menciona una dirección local (${dir[0]}).`);
    }
    if (f.endsWith('.html')) revisarCsp(donde, contenido, publico);
  }
  resumen.push(`${rel}/ ${todos.length} archivos, ${html.length} páginas`);
}

console.log(`[verificar-compilacion] ${resumen.join('; ')}${local ? ' (compilación de pruebas)' : ''}.`);
if (problemas.length) {
  console.error(`[verificar-compilacion] ${problemas.length} problema(s):`);
  for (const p of problemas.slice(0, 50)) console.error(`  - ${p}`);
  if (problemas.length > 50) console.error(`  … y ${problemas.length - 50} más.`);
  process.exit(1);
}
console.log('[verificar-compilacion] OK: CSP en todas las páginas, conexiones solo a su servidor, sin Firebase ni archivos internos.');
