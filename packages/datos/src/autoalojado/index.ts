// @pia/datos/autoalojado: clientes HTTP de las dos aplicaciones, cada una contra su propio servidor (mismo
// origen, sin dirección que configurar). Contrato: docs/arquitectura-autoalojada.md.
export { createRestBackend } from './portal';
export { crearClientePanel } from './http';
export type { ClientePanel } from './http';
export { crearSesionRest } from './sesion';
export { crearAdminDataRest } from './admin';
export { crearLectorVisitasRest } from './visitas';
