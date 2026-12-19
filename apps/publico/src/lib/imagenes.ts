// Rutas de las imágenes publicadas. scripts/optimizar-imagenes.mjs convierte las imágenes de img/ a
// WebP (`/img/<nombre>.png|jpg` → `/img/<nombre>.webp`) y no publica los originales. Las rutas que
// llegan de datos (fondos del panel, `ui_config`) siguen escritas con la extensión original: pasan
// por aquí antes de llegar a un <img>.

/** Se publican sin convertir (mantener igual a COPIAR_TAL_CUAL del script). */
const ORIGINALES = new Set(['logo-gobierno-pdf.png']);

/** `/img/x.png` → `/img/x.webp`; cualquier otra URL (https, /uploads/…) queda igual. */
export function urlImagen(url: string): string {
  const m = /^\/img\/([^/?#]+)\.(png|jpe?g)$/i.exec(url);
  const [, base = '', extension = ''] = m ?? [];
  if (!m || !base) return url;
  let nombre: string;
  try { nombre = decodeURIComponent(base); } catch { return url; }
  if (ORIGINALES.has(`${nombre}.${extension}`)) return url;
  return `/img/${base}.webp`;
}
