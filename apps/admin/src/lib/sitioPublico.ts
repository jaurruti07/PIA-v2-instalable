// Enlace al sitio público del entorno y mensaje de cuándo verán los visitantes un cambio.
import { URL_SITIO_PUBLICO } from './datos';

/**
 * Cuándo se ve un cambio en el sitio público (caché del sitio: copia fresca 60 s, revalidación al
 * navegar o al volver a la pestaña; ver docs/traducciones.md).
 */
export const CUANDO_SE_VE =
  'Quien abra el sitio ahora ya lo ve; quien lo tenga abierto lo verá al cambiar de página o al volver a la pestaña, ' +
  'a más tardar 1 minuto después. Para verlo de inmediato use «Ver en el sitio público».';

/**
 * URL de una página del sitio público con `?actualizar=1` (el sitio descarta su caché y lee los datos
 * nuevos; ese parámetro no hace nada más). '' si el entorno no declara el sitio público.
 */
export function urlSitioPublico(idioma: string, ruta = ''): string {
  if (!URL_SITIO_PUBLICO) return '';
  const limpio = ruta.replace(/^\/+/, '');
  return `${URL_SITIO_PUBLICO}/${encodeURIComponent(idioma)}/${limpio}?actualizar=1`;
}
