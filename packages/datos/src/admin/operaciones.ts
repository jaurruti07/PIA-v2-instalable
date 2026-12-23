// Operaciones del panel que se llaman por HTTP en la versión autoalojada
// (`POST /api/admin/operaciones/:metodo`, docs/arquitectura-autoalojada.md §5). Lista CERRADA: la usan
// el servidor (qué métodos acepta) y el cliente del panel (qué métodos manda). El compilador comprueba
// que cada método de AdminData y de LecturasPanel esté en alguna lista, y que ninguno sobre.
import type { AdminData } from './admin-data';
import type { LecturasPanel } from './lecturas-panel';

/** Métodos de AdminData que ejecuta el servidor. */
export const OPERACIONES_ADMIN = Object.freeze([
  // Inicio
  'resumen',
  // Vehículos e instituciones vehiculares
  'buscarVehiculos', 'obtenerVehiculo', 'crearVehiculo', 'actualizarVehiculo', 'eliminarVehiculo',
  'listarInstituciones', 'crearInstitucion', 'actualizarInstitucion', 'eliminarInstitucion',
  // Visibilidad de páginas
  'leerVisibilidad', 'visibilidadPublicada', 'cambiarVisibilidad',
  // Usuarios
  'listarUsuarios', 'actualizarUsuario', 'enviarRestablecimiento', 'crearUsuario', 'eliminarUsuario',
  // Bitácora
  'listarBitacora', 'contarBitacora', 'exportarBitacora',
  // Directorio y canales
  'listarDirectorio', 'crearRegistroDirectorio', 'actualizarRegistroDirectorio', 'eliminarRegistroDirectorio',
  'listarCanales', 'crearCanal', 'actualizarCanal', 'eliminarCanal', 'leerConfigCanales', 'cambiarConfigCanales',
  // Tableros
  'listarTableros', 'crearTablero', 'actualizarTablero', 'eliminarTablero',
  // Riesgo en la Mira
  'listarCiclosRiesgo', 'crearCicloRiesgo', 'actualizarCicloRiesgo', 'listarInstitucionesRiesgo',
  'crearInstitucionRiesgo', 'actualizarInstitucionRiesgo', 'eliminarInstitucionRiesgo', 'listarRiesgosFrecuentes',
  // Métricas de portada
  'leerMetricasPortal', 'crearMetricaPortal', 'actualizarMetricaPortal', 'cambiarVisibilidadMetricaPortal',
  'reordenarMetricasPortal', 'eliminarMetricaPortal',
  // Textos, apariencia, guía multilingüe y traducciones
  'leerTextos',
  'leerUiModulo', 'guardarKpis', 'guardarFondos', 'guardarImagenSeccion', 'restaurarUi',
  'leerMultilingue', 'guardarGuiaPortal', 'guardarGuiaCanales', 'guardarDiccionario', 'restaurarMultilingue',
  'leerTextosIdioma', 'guardarTexto', 'aplicarCambiosTextos', 'republicarTextos',
  // Publicación y exportación
  'publicar', 'republicarTodo', 'verificarPublicacion', 'exportarTodo', 'exportarFlota',
  'registrarExportacion'
] as const satisfies readonly (keyof AdminData)[]);

/** Métodos de LecturasPanel que ejecuta el servidor. */
export const OPERACIONES_LECTURAS = Object.freeze([
  'paquetes', 'institucionesVehicularesSinCambios', 'contarVehiculos'
] as const satisfies readonly (keyof LecturasPanel)[]);

/**
 * Miembros de AdminData que resuelve el navegador, sin llamar al servidor: el nombre del motor, los
 * avisos de publicación pendiente (llegan en `pendientes` de cada respuesta), los de cuota (no hay cuota)
 * y si se ofrece «Nuevo usuario» (siempre).
 */
export const OPERACIONES_LOCALES = Object.freeze([
  'motor', 'altaUsuariosDisponible',
  'pendientes', 'publicacionesPendientes', 'alCambiarPendientes', 'actualizarPendientes',
  'estadoCuota', 'alCambiarCuota'
] as const satisfies readonly (keyof AdminData)[]);

export type OperacionAdmin = (typeof OPERACIONES_ADMIN)[number];
export type OperacionLecturas = (typeof OPERACIONES_LECTURAS)[number];
export type OperacionLocal = (typeof OPERACIONES_LOCALES)[number];

// Exhaustividad en compilación: si un miembro no está en ninguna lista (o está en dos), `{}` ya no cumple
// el tipo y el error de tsc nombra el que falta o se repite.
void ({} satisfies Record<Exclude<keyof AdminData, OperacionAdmin | OperacionLocal>, never>);
void ({} satisfies Record<Exclude<keyof LecturasPanel, OperacionLecturas>, never>);
void ({} satisfies Record<Extract<OperacionAdmin, OperacionLocal | OperacionLecturas>, never>);
