// Miniatura propia del panel para una imagen del sitio público. Las genera scripts/miniaturas.mjs al
// compilar: /img/<nombre>.png|jpg → /miniaturas/<nombre>.webp. Solo existen para las imágenes que el
// sitio publica (estado 'publicada'); para las demás (externas, no disponibles o no válidas) no hay
// miniatura: la CSP del panel (img-src 'self') no deja mostrar imágenes de otro origen.
import { estadoImagen } from '@pia/datos/admin';

export function urlMiniatura(url: string): string | null {
  if (estadoImagen(url) !== 'publicada') return null;
  const nombre = url.slice(url.lastIndexOf('/') + 1).replace(/\.(?:png|jpe?g|webp)$/i, '.webp');
  return `/miniaturas/${encodeURIComponent(nombre)}`;
}
