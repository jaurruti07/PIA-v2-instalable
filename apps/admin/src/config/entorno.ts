// Configuración del panel elegida AL COMPILAR (scripts/compilar.mjs → scripts/entorno.mjs → `env` de
// next.config.ts). Son valores públicos. La dirección de la API no se configura: es el mismo servidor que
// entrega el panel.

/** Nombre del entorno de la compilación ('' = sin declarar, 'local', 'desarrollo', 'produccion'…). */
export const ENTORNO = process.env.PIA_ENTORNO ?? '';

/** Origen del sitio público de este entorno (PIA_URL_PUBLICA). '' = sin enlace. */
export const URL_SITIO_PUBLICO = process.env.PIA_URL_PUBLICA ?? '';
