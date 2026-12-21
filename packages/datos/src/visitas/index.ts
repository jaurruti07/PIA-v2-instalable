// @pia/datos/visitas: auditoría de visitas del sitio público (esquema, resúmenes y permisos). Sin
// motor: la escritura y la lectura por Realtime Database están en '@pia/datos/visitas/firebase'.
// Ver docs/auditoria-de-visitas.md.
export * from './esquema';
export * from './acceso';
export * from './agregacion';
export * from './analitica';
export type { ConfigRtdb, DatosEvento, RegistroVisitas } from './registro';
export { DIAS_MAXIMOS_CONSULTA, DIAS_PROTEGIDOS, ErrorVisitas } from './lectura';
export type { AvanceLectura, CodigoErrorVisitas, DatosVisitas, Depuracion } from './lectura';
