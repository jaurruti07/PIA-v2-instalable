// Compila `crearUsuario` en functions/dist/, la carpeta que despliega Firebase (firebase.json →
// functions.source). Un solo archivo con @pia/datos incluido (Cloud Build no resuelve los workspaces
// de npm); firebase-admin y firebase-functions quedan como dependencias que instala Cloud Build.
// Incrusta región y orígenes del panel de scripts/firebase/entornos/*.config.js (bloque `funciones`).
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raiz = path.resolve(dir, '..');
const salida = path.join(dir, 'dist');
const dirEntornos = path.join(raiz, 'scripts', 'firebase', 'entornos');

/** Bloque `funciones` de cada entorno, por projectId. Valida lo que va a la CORS. */
export async function entornosFunciones(carpeta = dirEntornos) {
  const mapa = {};
  for (const nombre of (await readdir(carpeta)).filter((n) => n.endsWith('.config.js')).sort()) {
    const mod = await import(pathToFileURL(path.join(carpeta, nombre)).href);
    if (!mod.funciones) continue;
    const proyecto = mod.firebaseConfig?.projectId;
    const { region, origenesPanel } = mod.funciones;
    if (typeof proyecto !== 'string' || !/^[a-z0-9-]+$/.test(proyecto) || proyecto === 'pia-portal-integridad') throw new Error(`${nombre}: projectId no válido.`);
    if (typeof region !== 'string' || !/^[a-z]+-[a-z]+\d$/.test(region)) throw new Error(`${nombre}: funciones.region no válida.`);
    if (!Array.isArray(origenesPanel) || !origenesPanel.length || !origenesPanel.every((o) => typeof o === 'string' && new URL(o).origin === o && o.startsWith('https://'))) {
      throw new Error(`${nombre}: funciones.origenesPanel debe ser una lista de orígenes https (sin ruta).`);
    }
    mapa[proyecto] = { region, origenesPanel: [...origenesPanel] };
  }
  return mapa;
}

async function compilar() {
  const paquete = JSON.parse(await readFile(path.join(dir, 'package.json'), 'utf8'));
  await rm(salida, { recursive: true, force: true });
  await mkdir(salida, { recursive: true });
  await build({
    entryPoints: [path.join(dir, 'src', 'index.ts')],
    outfile: path.join(salida, 'index.js'),
    bundle: true,
    platform: 'node',
    target: 'node22',
    format: 'esm',
    external: ['firebase-admin', 'firebase-admin/*', 'firebase-functions', 'firebase-functions/*'],
    define: { PIA_ENTORNOS_FUNCIONES: JSON.stringify(await entornosFunciones()) },
    legalComments: 'none',
    logLevel: 'warning'
  });
  // package.json de lo desplegado: solo lo que se instala en la nube.
  await writeFile(path.join(salida, 'package.json'), `${JSON.stringify({
    name: 'pia-funciones', private: true, type: 'module', main: 'index.js', engines: paquete.engines, dependencies: paquete.dependencies
  }, null, 2)}\n`);
  console.log(`[funciones] ${path.relative(raiz, salida)}/index.js listo.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await compilar();
