// scripts/firebase/build.mjs
// Compila el sitio estático para Firebase Hosting en dist/ usando una LISTA PERMITIDA explícita.
// Nada fuera de esta lista se publica: ni scripts/ (incluidos los datos iniciales), pruebas, reglas,
// package.json ni archivos .md (los datos se sirven desde Firestore).
//
// Uso: node scripts/firebase/build.mjs   (o `npm run build`)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.join(ROOT, 'dist');

// Archivos sueltos de la raíz.
const ROOT_FILES = ['index.html', '404.html', 'favicon.ico'];

// Carpetas que se copian completas.
const FULL_DIRS = ['js', 'img'];

// Carpetas de módulos: solo sus .html.
const MODULE_DIRS = ['canales-por-la-integridad', 'directorio', 'gobierno_en_numeros', 'riesgo', 'vehiculos'];

// Panel de administración.
const ADMIN_ENTRIES = ['admin/index.html', 'admin/css', 'admin/js'];

// Nunca se copian, aunque estén dentro de una carpeta permitida.
function isExcluded(name) {
  return name.startsWith('.') || name === 'node_modules';
}

function copyRecursive(src, dest) {
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const name of fs.readdirSync(src)) {
      if (isExcluded(name)) continue;
      copyRecursive(path.join(src, name), path.join(dest, name));
    }
  } else if (st.isFile()) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function copyEntry(rel) {
  const src = path.join(ROOT, rel);
  if (!fs.existsSync(src)) {
    console.warn(`  [aviso] no existe, se omite: ${rel}`);
    return;
  }
  copyRecursive(src, path.join(DIST, rel));
}

// Limpieza segura: solo se borra la carpeta dist/ dentro del repositorio.
if (path.basename(DIST) !== 'dist' || path.dirname(DIST) !== ROOT) {
  throw new Error(`Ruta de salida inesperada: ${DIST}`);
}
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

for (const f of ROOT_FILES) copyEntry(f);
for (const d of FULL_DIRS) copyEntry(d);
for (const d of MODULE_DIRS) {
  const dir = path.join(ROOT, d);
  if (!fs.existsSync(dir)) { console.warn(`  [aviso] no existe, se omite: ${d}/`); continue; }
  for (const name of fs.readdirSync(dir)) {
    if (name.toLowerCase().endsWith('.html')) copyEntry(path.join(d, name));
  }
}
for (const e of ADMIN_ENTRIES) copyEntry(e);

// Entorno: sin `--entorno`, dist/ lleva la configuración ficticia `demo-pia` (emuladores).
// Con `--entorno <nombre>` se sustituye por scripts/firebase/entornos/<nombre>.config.js.
const entornoIdx = process.argv.indexOf('--entorno');
if (entornoIdx !== -1) {
  const entorno = String(process.argv[entornoIdx + 1] || '');
  const origen = path.join(ROOT, 'scripts', 'firebase', 'entornos', `${entorno}.config.js`);
  if (!/^[a-z0-9-]+$/.test(entorno) || !fs.existsSync(origen)) {
    console.error(`[build] No existe la configuración del entorno "${entorno}" (${path.relative(ROOT, origen)}).`);
    process.exit(1);
  }
  fs.copyFileSync(origen, path.join(DIST, 'js', 'firebase', 'config.js'));
  console.log(`Configuración de Firebase: entorno "${entorno}".`);
}

// Resumen
let files = 0;
let bytes = 0;
(function walk(p) {
  for (const name of fs.readdirSync(p)) {
    const full = path.join(p, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) walk(full);
    else { files += 1; bytes += st.size; }
  }
})(DIST);
console.log(`Sitio compilado en dist/: ${files} archivos, ${(bytes / 1048576).toFixed(1)} MB.`);
