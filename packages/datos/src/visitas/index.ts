// @pia/datos/visitas: auditoría de visitas del sitio público (esquema, registro desde el navegador,
// resúmenes y permisos). El panel las lee con crearLectorVisitasRest ('@pia/datos/autoalojado').
export * from './esquema';
export * from './acceso';
export * from './agregacion';
export * from './analitica';
export { crearRegistroVisitas, entornoNavegador } from './registro';
export type { DatosEvento, EntornoRegistro, RegistroVisitas } from './registro';
export { DIAS_MAXIMOS_CONSULTA, DIAS_PROTEGIDOS, EVENTOS_MAXIMOS_CONSULTA } from './lectura';
export type { AvanceLectura, DatosVisitas, Depuracion, LecturaVisitas } from './lectura';
