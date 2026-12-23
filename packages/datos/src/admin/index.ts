// @pia/datos/admin: lado de escritura del panel de administración que comparten el servidor y el
// navegador (tipos, permisos, validación, conversión a documentos, conteo por rangos). El motor que
// escribe está en ./motor (solo servidor); el cliente del panel, en '@pia/datos/autoalojado'.
export * from './constantes';
export * from './permisos';
export * from './errores';
export * from './sesion';
export * from './validacion';
export * from './conteo';
export * from './utilidades';
export * from './admin-data';
export * from './operaciones';
export * from './directorio';
export * from './canales';
export * from './tableros';
export * from './riesgo';
export * from './metricas';
export * from './textos';
export * from './ui-config';
export * from './multilingue';
export * from './traducciones';
export * from './traducciones-excel';
export * from './conjuntos';
export * from './busqueda-placa';
export * from './bitacora';
export * from './auditoria';
export { AVISO_APARIENCIA, avisoTelefono } from '../caracteres';
export { mensajeObligatorio, mensajeMinimo, mensajeMaximo, textoAcotado, concordanciaDe } from './mensajes-campo';
export {
  vehiculoADoc, institucionADocs, hijosInstitucionADocs, docAInstitucion, docsACatalogo, resolverInstitucionVehiculo,
  visibilidadADocs, docsAVisibilidad, usuarioADoc, docAPerfil, bitacoraADoc, docABitacora, paqueteADoc,
  CAMPOS_PRIVADOS_PAQUETE
} from './modelo';
export type {
  DocPia, DocVehiculo, VehiculoJson, InstitucionCatalogo, InstitucionJson, EntradaBitacora, EntradaBitacoraNueva,
  EstadoVisibilidadJson, DocPaquete
} from './modelo';
export type { ClavePaquete, LecturasPanel, PaquetePublicado, PaquetesLeidos } from './lecturas-panel';
