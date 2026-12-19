import { defineRouting } from 'next-intl/routing';
import { IDIOMA_POR_DEFECTO, IDIOMAS } from './idiomas';

// Todas las rutas llevan el idioma como prefijo (/es/vehiculos/, /en/vehiculos/…): en una
// exportación estática no hay middleware que decida el idioma por petición, así que cada idioma es
// una carpeta de archivos HTML. Las rutas sin prefijo heredadas (/vehiculos/) se redirigen con las
// páginas puente que genera scripts/postbuild.mjs.
export const routing = defineRouting({
  locales: IDIOMAS,
  defaultLocale: IDIOMA_POR_DEFECTO,
  localePrefix: 'always',
  // Sin cookie ni detección por encabezados: no aplican sin servidor.
  localeCookie: false,
  localeDetection: false
});
