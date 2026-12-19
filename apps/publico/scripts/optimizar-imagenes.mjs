// Optimiza las imágenes de img/ (raíz del repositorio) que usa el sitio público y las deja en
// apps/publico/public/img/ como WebP redimensionado. Los originales (2–3 MB cada uno) no se copian.
//
// - Solo se procesan las imágenes de IMAGENES (las que usan las páginas, los fondos por defecto y los
//   que el panel ofrece en su catálogo: admin/js y scripts/firebase/datos-iniciales). Las demás
//   imágenes heredadas no se publican.
// - Fondos y fotos: lado mayor ≤ 1920 px; logotipos: ≤ 640 px (se ven a ≤ 360 px, el doble para
//   pantallas de alta densidad). WebP con calidad 72 (fotos) / 90 con canal alfa (logotipos).
// - COPIAR_TAL_CUAL: archivos que se sirven sin convertir (el logo del PDF: jsPDF no lee WebP).
// - Caché: si el WebP es más nuevo que el original, no se vuelve a generar.
// - La regla de nombres (/img/<nombre>.png|jpg → /img/<nombre>.webp) la replica src/lib/imagenes.ts.
//
// Uso: node scripts/optimizar-imagenes.mjs [--informe]   (lo llama sincronizar-recursos.mjs)
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raiz = path.resolve(app, '..', '..');
const ORIGEN = path.join(raiz, 'img');
const DESTINO = path.join(app, 'public', 'img');

const FOTO = { ancho: 1920, calidad: 72, alfa: false };
const LOGO = { ancho: 640, calidad: 90, alfa: true };

/** Nombre del archivo en img/ → perfil de conversión. */
export const IMAGENES = {
  // Logotipos (encabezado, pie, secciones «Sobre»).
  'L1.png': LOGO,
  'L2.png': LOGO,
  'logoPIA.png': LOGO,
  'LogotransparenciaVH.png': LOGO,
  'logodirectorio2.png': LOGO,
  'gobierno_en_numerosV2.png': LOGO,
  'Logo RM sin fondo-transparente.png': LOGO,
  // Fondos de encabezado, tarjetas de plataformas e ilustraciones.
  'wallpaper_directorio_acceso_ejecutivo.png': FOTO,
  'wallpaperdirectorio.jpg': FOTO,
  'wallpaperportal2.png': FOTO,
  'wallpaperportal3.jpg': FOTO,
  'directoriov2.2.png': FOTO,
  'gobiernoNumerosWall.jpg': FOTO,
  'gobiernoNumerosWall2.jpg': FOTO,
  'gobiernoNumerosWall3.jpg': FOTO,
  'numeros.png': FOTO,
  'tablero.png': FOTO,
  // 'gestion-de-riesgo.png': dañado en el repositorio (bytes 0x89 reemplazados por U+FFFD al
  // versionarlo como texto); el sitio heredado tampoco lo muestra. Se omite hasta tener el original.
  'riesgo.png': FOTO,
  'riesgo2.png': FOTO,
  'riesgo3.jpg': FOTO,
  'vehiculosOficiales.png': FOTO,
  'vehiculo1.jpg': FOTO,
  'vehiculos2.jpg': FOTO,
  'vehiculos3.jpg': FOTO,
  'vehiculos4.png': FOTO,
  'canalesfondobanner.png': FOTO,
  'wallpapercanales1.jpg': FOTO,
  'wallpapercanales4.jpg': FOTO,
  'wallpapercanales5.jpg': FOTO,
  'codede.png': FOTO,
  'academia.jpg': FOTO
};

/**
 * Se sirven tal cual (mantener igual a ORIGINALES en src/lib/imagenes.ts). Ojo: hoy
 * logo-gobierno-pdf.png está dañado igual que gestion-de-riesgo.png; las exportaciones PDF salen sin
 * logo (cargarImagen devuelve null) hasta reemplazar el archivo por el original.
 */
export const COPIAR_TAL_CUAL = ['logo-gobierno-pdf.png'];

export const aWebp = (nombre) => nombre.replace(/\.(png|jpe?g)$/i, '.webp');

function vigente(origen, destino) {
  return existsSync(destino) && statSync(destino).mtimeMs >= statSync(origen).mtimeMs;
}

export async function optimizarImagenes({ informe = false } = {}) {
  mkdirSync(DESTINO, { recursive: true });
  const esperados = new Set(COPIAR_TAL_CUAL);
  const nombresWebp = new Map();
  let antes = 0;
  let despues = 0;
  let generadas = 0;

  for (const [nombre, perfil] of Object.entries(IMAGENES)) {
    const origen = path.join(ORIGEN, nombre);
    if (!existsSync(origen)) throw new Error(`No existe img/${nombre}`);
    const webp = aWebp(nombre);
    if (nombresWebp.has(webp)) throw new Error(`img/${nombre} y img/${nombresWebp.get(webp)} darían el mismo ${webp}`);
    nombresWebp.set(webp, nombre);
    esperados.add(webp);
    const destino = path.join(DESTINO, webp);
    if (!vigente(origen, destino)) {
      await sharp(origen)
        .rotate()
        .resize({ width: perfil.ancho, height: perfil.ancho, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: perfil.calidad, alphaQuality: perfil.alfa ? 100 : 80, effort: 5, smartSubsample: true })
        .toFile(destino);
      generadas += 1;
    }
    antes += statSync(origen).size;
    despues += statSync(destino).size;
    if (informe) {
      const { width, height } = await sharp(destino).metadata();
      console.log(`  ${nombre.padEnd(44)} ${(statSync(origen).size / 1024).toFixed(0).padStart(6)} KB → ${webp} ${(statSync(destino).size / 1024).toFixed(0).padStart(5)} KB (${width}×${height})`);
    }
  }
  for (const nombre of COPIAR_TAL_CUAL) {
    const origen = path.join(ORIGEN, nombre);
    const destino = path.join(DESTINO, nombre);
    if (!vigente(origen, destino)) copyFileSync(origen, destino);
    antes += statSync(origen).size;
    despues += statSync(destino).size;
  }
  // Lo que ya no está en la lista (incluidos originales de una versión anterior del script) se borra.
  for (const nombre of readdirSync(DESTINO)) {
    if (!esperados.has(nombre)) rmSync(path.join(DESTINO, nombre), { recursive: true, force: true });
  }
  const mb = (n) => (n / 1024 / 1024).toFixed(1);
  console.log(`Imágenes: ${esperados.size} archivos, ${mb(antes)} MB de originales → ${mb(despues)} MB (${generadas} generadas ahora).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await optimizarImagenes({ informe: process.argv.includes('--informe') });
}
