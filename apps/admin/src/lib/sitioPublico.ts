// Enlace al sitio público del entorno y mensaje de cuándo verán los visitantes un cambio.
import { URL_SITIO_PUBLICO } from './datos';

/**
 * Cuándo se ve un cambio en el sitio público (caché del sitio: copia fresca 60 s, revalidación al
 * navegar o al volver a la pestaña; ver docs/traducciones.md). Lo dice la franja de visibilidad de cada
 * pantalla; los avisos de guardado son una sola frase con el enlace «Ver en el sitio público».
 */
export const CUANDO_SE_VE = 'La ciudadanía ve cada cambio a más tardar 1 minuto después de guardarlo.';

/**
 * URL de una página del sitio público con `?actualizar=1` (el sitio descarta su caché y lee los datos
 * nuevos; ese parámetro no hace nada más). '' si el entorno no declara el sitio público.
 */
export function urlSitioPublico(idioma: string, ruta = ''): string {
  if (!URL_SITIO_PUBLICO) return '';
  const limpio = ruta.replace(/^\/+/, '');
  return `${URL_SITIO_PUBLICO}/${encodeURIComponent(idioma)}/${limpio}?actualizar=1`;
}
