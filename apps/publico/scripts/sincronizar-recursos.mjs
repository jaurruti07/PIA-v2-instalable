// Copia a public/ los recursos estáticos que viven fuera de la app:
//   - img/ de la raíz del repositorio: solo las imágenes que usa el sitio, convertidas a WebP y
//     redimensionadas (scripts/optimizar-imagenes.mjs); los originales no se publican.
//   - favicon.ico
//   - Tesseract (OCR del escáner de placas): worker, núcleo WebAssembly y datos del idioma,
//     servidos desde el propio sitio (sin CDN) y cargados solo al abrir el escáner.
// Lo copiado está en .gitignore: la fuente de verdad sigue siendo la raíz y node_modules.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { optimizarImagenes } from './optimizar-imagenes.mjs';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raiz = path.resolve(app, '..', '..');
const publico = path.join(app, 'public');
const require = createRequire(import.meta.url);

function copiar(origen, destino) {
  if (!existsSync(origen)) throw new Error(`No existe ${origen}`);
  rmSync(destino, { recursive: true, force: true });
  mkdirSync(path.dirname(destino), { recursive: true });
  cpSync(origen, destino, { recursive: true });
}

await optimizarImagenes();
copiar(path.join(raiz, 'favicon.ico'), path.join(publico, 'favicon.ico'));

const tesseract = path.dirname(require.resolve('tesseract.js/package.json'));
const nucleo = path.dirname(require.resolve('tesseract.js-core/package.json', { paths: [tesseract] }));
const datosEng = path.dirname(require.resolve('@tesseract.js-data/eng/package.json'));
const vendor = path.join(publico, 'vendor', 'tesseract');
rmSync(vendor, { recursive: true, force: true });
mkdirSync(path.join(vendor, 'core'), { recursive: true });
cpSync(path.join(tesseract, 'dist', 'worker.min.js'), path.join(vendor, 'worker.min.js'));
// Solo los dos núcleos que elige src/features/vehiculos/escaner/ocr.ts: LSTM con SIMD y sin SIMD.
for (const f of ['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js']) {
  cpSync(path.join(nucleo, f), path.join(vendor, 'core', f));
}
copiar(path.join(datosEng, '4.0.0_best_int'), path.join(vendor, 'lang'));

console.log('Recursos sincronizados en', path.relative(raiz, publico));
