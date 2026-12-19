import { getRequestConfig } from 'next-intl/server';
import { mensajesDe } from './catalogos';
import { IDIOMA_POR_DEFECTO, esIdioma } from './idiomas';

// Se ejecuta al compilar (exportación estática), una vez por idioma y página.
export default getRequestConfig(async ({ requestLocale }) => {
  const solicitado = await requestLocale;
  const locale = esIdioma(solicitado) ? solicitado : IDIOMA_POR_DEFECTO;
  return {
    locale,
    messages: await mensajesDe(locale),
    timeZone: 'America/Guatemala',
    // Clave faltante en todos los catálogos: se avisa en la consola de compilación y se muestra la
    // ruta de la clave en vez de fallar.
    onError(error) {
      console.warn(`[i18n] ${error.message}`);
    },
    getMessageFallback({ namespace, key }) {
      return [namespace, key].filter(Boolean).join('.');
    }
  };
});
