// Compila el servidor y sus comandos en dist-servidor/ (raíz del repositorio): `servidor.mjs`, un `.mjs` por
// archivo de src/cli y, junto a ellos, lo que leen al correr: migraciones/, semilla/ y roles.sql.
// Cada programa lleva dentro sus dependencias: en el servidor de la institución no hace falta `npm install`
// y la carpeta funciona copiada a cualquier parte (test/bd/compilado.test.ts).
//
//   node scripts/compilar.mjs [carpeta nueva]   (sin carpeta: dist-servidor/, que se borra antes)
import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raiz = path.resolve(dir, '../..');
const [destino] = process.argv.slice(2);
const salida = destino ? path.resolve(destino) : path.join(raiz, 'dist-servidor');

const comandos = (await readdir(path.join(dir, 'src', 'cli'))).filter((n) => n.endsWith('.ts')).map((n) => path.basename(n, '.ts'));
if (comandos.includes('servidor')) throw new Error('src/cli/servidor.ts pisaría a servidor.mjs.');

if (!destino) await rm(salida, { recursive: true, force: true });
await mkdir(salida, { recursive: true });
await build({
  entryPoints: {
    servidor: path.join(dir, 'src', 'index.ts'),
    ...Object.fromEntries(comandos.map((c) => [c, path.join(dir, 'src', 'cli', `${c}.ts`)]))
  },
  outdir: salida,
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  // Express y pg son CommonJS: dentro de un módulo ES necesitan un `require` para los módulos de Node.
  banner: { js: "import { createRequire as crearRequire } from 'node:module';\nconst require = crearRequire(import.meta.url);" },
  external: ['pg-native'], // opcional de pg; no se usa
  legalComments: 'none',
  sourcemap: 'linked',
  sourcesContent: false,
  logLevel: 'warning'
});
await cp(path.join(dir, 'migraciones'), path.join(salida, 'migraciones'), { recursive: true });
await cp(path.join(dir, 'bd', 'roles.sql'), path.join(salida, 'roles.sql'));
// Solo los JSON que lee cargar-semilla. El asistente Lupita no existe en esta versión: sus chatbot_* no van.
const semilla = path.join(raiz, 'scripts', 'firebase', 'datos-iniciales');
await mkdir(path.join(salida, 'semilla'));
for (const n of await readdir(semilla)) {
  if (n.endsWith('.json') && !n.startsWith('chatbot_')) await cp(path.join(semilla, n), path.join(salida, 'semilla', n));
}
console.log(`[servidor] ${destino ? salida : 'dist-servidor'}/ listo: servidor, ${comandos.join(', ')}.`);
