// scripts/lint.mjs
// Revisión de sintaxis de todo el JavaScript del repositorio con `node --check`
// (js/, admin/js/, scripts/ y tests/). Las reglas de Firestore se revisan aparte con ESLint
// (ver `npm run lint`).
//
// Uso: node scripts/lint.mjs

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIRS = ['js', 'admin/js', 'scripts', 'tests'];

function collect(dir, out) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collect(full, out);
    else if (/\.(m?js)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const files = DIRS.flatMap(d => collect(path.join(ROOT, d), []));
let failures = 0;
for (const file of files) {
  const res = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (res.status !== 0) {
    failures += 1;
    console.error(`✖ ${path.relative(ROOT, file)}\n${res.stderr}`);
  }
}

if (failures) {
  console.error(`\n${failures} de ${files.length} archivos con errores de sintaxis.`);
  process.exit(1);
}
console.log(`Sintaxis correcta en ${files.length} archivos JavaScript.`);
