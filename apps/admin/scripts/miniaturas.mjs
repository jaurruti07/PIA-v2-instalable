// Miniaturas de las imágenes que el panel ofrece como fondo o imagen de sección.
//
// El panel solo admite imágenes propias (CSP img-src 'self' data:), así que no puede mostrar las del
// sitio público desde otro origen. Este paso genera, a partir de los mismos originales que publica el
// sitio (lista IMAGENES de apps/publico/scripts/optimizar-imagenes.mjs, la misma que IMAGENES_PUBLICADAS
// de @pia/datos), una miniatura WebP pequeña de cada una en apps/admin/public/miniaturas/:
//
//   /img/<nombre>.png|jpg  →  /miniaturas/<nombre>.webp   (regla de src/lib/miniaturas.ts)
//
// - Tamaño: dentro de 240 × 160 px (se ven a 120 × 80, el doble para pantallas de alta densidad).
// - Se generan con sharp (ya es dependencia de desarrollo del sitio público); nada se versiona
//   (apps/admin/.gitignore) y la caché por fecha evita regenerarlas en cada compilación.
// - Lo llama scripts/compilar.mjs antes de `next build` y de `next dev`.
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publico = path.resolve(app, '..', 'publico');
const ORIGEN = path.join(publico, 'recursos', 'img');
const DESTINO = path.join(app, 'public', 'miniaturas');
const ANCHO = 240;
const ALTO = 160;

function vigente(origen, destino) {
  return existsSync(destino) && statSync(destino).mtimeMs >= statSync(origen).mtimeMs;
}

export async function generarMiniaturas() {
  const { IMAGENES, aWebp } = await import(pathToFileURL(path.join(publico, 'scripts', 'optimizar-imagenes.mjs')).href);
  mkdirSync(DESTINO, { recursive: true });
  const esperados = new Set();
  let generadas = 0;
  let bytes = 0;
  for (const nombre of Object.keys(IMAGENES)) {
    const origen = path.join(ORIGEN, nombre);
    if (!existsSync(origen)) throw new Error(`No existe apps/publico/recursos/img/${nombre}`);
    const webp = aWebp(nombre);
    esperados.add(webp);
    const destino = path.join(DESTINO, webp);
    if (!vigente(origen, destino)) {
      await sharp(origen)
        .rotate()
        .resize({ width: ANCHO, height: ALTO, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 70, alphaQuality: 90, effort: 5 })
        .toFile(destino);
      generadas += 1;
    }
    bytes += statSync(destino).size;
  }
  // Lo que ya no está en la lista se borra (para no ofrecer miniaturas de imágenes que no se publican).
  for (const nombre of readdirSync(DESTINO)) {
    if (!esperados.has(nombre)) rmSync(path.join(DESTINO, nombre), { recursive: true, force: true });
  }
  console.log(`[miniaturas] ${esperados.size} miniaturas (${(bytes / 1024).toFixed(0)} KB; ${generadas} generadas ahora) en public/miniaturas/`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await generarMiniaturas();
}
