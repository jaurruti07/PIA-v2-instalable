// Importación de hojas de estilo globales (CSS empaquetado por Next).
declare module '*.css';

// Tipos de next-intl: las claves de traducción se verifican contra los catálogos en español
// (messages/es/*.json). Una clave inexistente es un error de compilación de TypeScript.
import type comun from './messages/es/comun.json';
import type vehiculos from './messages/es/vehiculos.json';
import type escaner from './messages/es/escaner.json';
import type exportar from './messages/es/exportar.json';
import type tableros from './messages/es/tableros.json';
import type riesgo from './messages/es/riesgo.json';
import type directorio from './messages/es/directorio.json';
import type canales from './messages/es/canales.json';
import type inicio from './messages/es/inicio.json';
import type { IDIOMAS } from './src/i18n/idiomas';

declare module 'next-intl' {
  interface AppConfig {
    Locale: (typeof IDIOMAS)[number];
    Messages: { comun: typeof comun; vehiculos: typeof vehiculos; escaner: typeof escaner; exportar: typeof exportar; tableros: typeof tableros; riesgo: typeof riesgo; directorio: typeof directorio; canales: typeof canales; inicio: typeof inicio };
  }
}
