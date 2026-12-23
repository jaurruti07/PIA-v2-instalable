// Configuración del sitio público elegida AL COMPILAR (scripts/compilar.mjs → scripts/entorno.mjs → `env`
// de next.config.ts); aquí solo se lee. Son valores públicos: viajan en el JavaScript del sitio. La
// dirección de la API no se configura: es el mismo servidor que entrega las páginas.

/** Origen público del sitio (PIA_URL_PUBLICA; '' sin declarar): URL absolutas de los metadatos. */
export const URL_SITIO_PUBLICO = process.env.PIA_URL_PUBLICA ?? '';

/**
 * ID de medición de Google Analytics 4 (PIA_GA_ID; en las e2e, uno de prueba). '' = el sitio no carga
 * Google Analytics. Ver docs/google-analytics.md.
 */
export const ID_MEDICION = process.env.PIA_GA_ID ?? '';
