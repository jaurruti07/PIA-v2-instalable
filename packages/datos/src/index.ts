// @pia/datos: tipos del dominio, reglas de placas, validación y la interfaz PortalData.
// Los clientes HTTP (sitio público y panel) están en '@pia/datos/autoalojado'.
export * from './tipos';
export * from './placa';
export * from './ocr-placa';
export * from './seguridad';
export * from './csv';
export * from './vehiculos';
export * from './portal-data';
export * from './modelo-publico';
export { createPortalData, TimeoutError, STORAGE_PREFIX, DEFAULT_FRESH_MS, DEFAULT_MAX_STALE_MS, DEFAULT_TIMEOUT_MS } from './cache';
export type { CacheOptions, StorageLike } from './cache';
export { coerceBundle, coerceVehiculo, coerceInstitucion, isPlainObject } from './validacion';
export * from './tableros';
export * from './riesgo';
export * from './contacto';
export * from './directorio';
export * from './canales';
// Portada: métricas del paquete `portal`, guía auditiva multilingüe y textos editables desde el panel.
export * from './portal';
export * from './guia-multilingue';
export * from './textos-editables';
export * from './grafica';
export * from './textos-i18n';
// Recorrido guiado y aplicación instalable (PWA) del sitio público.
export * from './recorrido';
export * from './pwa';
