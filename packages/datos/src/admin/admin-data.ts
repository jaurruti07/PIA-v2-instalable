// Interfaz AdminData: la ÚNICA puerta de escritura del panel de administración.
//
// Las pantallas solo conocen esta interfaz (como las páginas públicas solo conocen PortalData).
// El navegador usa un cliente HTTP (../autoalojado/admin.ts) que pide cada operación al servidor, y el
// servidor la ejecuta con el motor (./motor/): validación, permisos, transacción y bitácora ocurren allí.
//
// Cada escritura hace, en este orden:
//   1. validación de la entrada (./validacion.ts) y comprobación de permisos (./permisos.ts),
//   2. escritura relacional con control de concurrencia optimista (la `version` leída debe seguir
//      vigente; si no, ErrorDatos('conflicto')) y, EN LA MISMA transacción, la entrada de la bitácora
//      `pia_audit_logs` con el antes y el después de cada campo (./auditoria.ts): si la
//      entrada no se puede guardar, el cambio tampoco,
//   3. regeneración de los paquetes públicos afectados (`published_data/{clave}`); si falla, la
//      escritura queda hecha y la clave queda «pendiente de publicar» para todo el panel (`pendientes()`).
// Todo error sale como ErrorDatos (./errores.ts) con un mensaje listo para mostrar.

import type { EspaciosNormalizados } from './limpiar-texto';
import type { BundleKey, PageKey, Vehiculo } from '../tipos';
import type { PaginaPortal } from './constantes';
import type { EntradaBitacora, InstitucionCatalogo } from './modelo';
import type { Pantalla, PerfilOperador } from './permisos';
import type { CambiosUsuario, EntradaInstitucion, EntradaUsuarioNuevo, EntradaVehiculo } from './validacion';
import type { EntradaDirectorio, RegistroDirectorioAdmin } from './directorio';
import type { CambioConfigCanales, ConfigCanalesAdmin, EntradaCanal, RegistroCanalAdmin } from './canales';
import type { AdminDataTableros } from './tableros';
import type { AdminDataRiesgo } from './riesgo';
import type { AdminDataMetricas } from './metricas';
import type { AdminDataTextos } from './textos';
import type { AdminDataUiConfig } from './ui-config';
import type { AdminDataMultilingue } from './multilingue';
import type { AdminDataTraducciones } from './traducciones';

export interface Pagina<T> {
  elementos: T[];
  /** Cursor para la página siguiente (null = no hay más). */
  siguiente: string | null;
}

/** Resultado de una escritura: el registro guardado y lo que quedó pendiente después de guardar. */
export interface ResultadoEscritura<T> {
  valor: T;
  /** Paquetes públicos que no se pudieron regenerar (reintentar con publicar()). */
  publicacionPendiente: BundleKey[];
  /**
   * Siempre false en los cambios de datos (la bitácora va en la misma transacción: si falla, falla
   * todo). Solo puede ser true en acciones sin cambio de datos (p. ej. el correo de restablecimiento).
   */
  bitacoraFallida: boolean;
  /** Campos editados en los que se normalizaron espacios especiales (avisoEspaciosNormalizados). */
  espaciosNormalizados?: readonly EspaciosNormalizados[];
}

/** Filtros de la bitácora: se aplican en la consulta, no sobre lo ya cargado. */
export interface FiltroBitacora {
  /** Valores de `module` (una pantalla puede tener la clave nueva y la anterior); a lo sumo 3. */
  modulos?: readonly string[];
  /** Valores de `action`; a lo sumo 10. */
  acciones?: readonly string[];
  /** Correo exacto de la cuenta. */
  usuario?: string;
  /** AAAA-MM-DD en hora de Guatemala, inclusive. */
  desde?: string;
  hasta?: string;
}

/** Resultado de la exportación completa de un rango de la bitácora. */
export interface ExportacionBitacora {
  entradas: EntradaBitacora[];
  /** true si el rango tenía más entradas que el tope (MAX_EXPORTACION_BITACORA). */
  truncada: boolean;
  /** false si no se pudo anotar la exportación en la bitácora (el archivo ya se armó). */
  anotada: boolean;
}

/** Tope de entradas de una exportación de la bitácora. */
export const MAX_EXPORTACION_BITACORA = 5000;

/** Marca de un paquete público que quedó sin publicar después de guardar. */
export interface PublicacionPendiente {
  clave: BundleKey;
  /** Desde cuándo (ISO; '' si no se sabe). */
  desde: string;
  /** Cuenta que dejó la marca. */
  por: string;
}

/** Cuota diaria de la base de datos: en esta versión no hay (siempre disponible). */
export interface EstadoCuota {
  agotada: boolean;
  /** Cuándo lo notó este panel (ISO). */
  desde: string;
}

export interface VehiculoAdmin extends Vehiculo {
  /** docId de la institución del catálogo ('' si el nombre no coincide con ninguna). */
  institucionDocId: string;
  /** Versión leída: se devuelve al actualizar o eliminar (control de concurrencia). */
  version: string;
}

export interface FiltroVehiculos {
  /** Inicio de la placa (p. ej. «O-12»); se normaliza a mayúsculas con guion. */
  prefijoPlaca?: string;
  /** Solo los vehículos de esta institución del catálogo (docId `vinst_…`). */
  institucionDocId?: string;
  /** Cursor devuelto por la página anterior. */
  despuesDe?: string | null;
  /** 1–100 (por defecto 25). */
  tamano?: number;
}

export interface InstitucionAdmin extends InstitucionCatalogo {
  docId: string;
  totalVehiculos: number;
  version: string;
}

export interface EstadoVisibilidad {
  paginas: Record<PageKey, boolean>;
  catalogo: readonly PaginaPortal[];
  actualizado: string;
  actualizadoPor: string;
}

/** Enlace de un solo uso para definir la contraseña. Va solo en la respuesta: no se guarda. */
export interface EnlaceContrasena {
  /** Para entregarlo a la persona; null si no hace falta porque ya se envió por correo. */
  enlace: string | null;
  /** Se envió por correo (el servidor tiene correo configurado y el envío no falló). */
  correoEnviado: boolean;
}

/** Resultado del alta de un usuario: el enlace se muestra siempre, aunque también se haya enviado. */
export interface ResultadoAltaUsuario extends EnlaceContrasena {
  uid: string; email: string; indice: number;
}

export interface UsuarioAdmin extends PerfilOperador {
  actualizado: string;
  version: string;
}

export interface ResumenTablero {
  /** Totales de los paquetes públicos (null si el usuario no puede leerlos o no existen). */
  instituciones: number | null;
  canales: number | null;
  tableros: number | null;
  /** Instituciones de Riesgo en la Mira del ciclo `cicloRiesgo` (o el total del paquete si no hay ciclo). */
  riesgo: number | null;
  /** Año del ciclo vigente de Riesgo en la Mira que cuenta `riesgo` (p. ej. '2025'); null si no hay datos. */
  cicloRiesgo: string | null;
  institucionesVehiculos: number | null;
  /** Vehículos registrados (conteo exacto de la colección; null sin permiso del módulo). */
  vehiculos: number | null;
  /** Usuarios activos (solo administradores). */
  usuariosActivos: number | null;
  /** Últimos movimientos de la bitácora (vacío sin permiso). */
  actividadReciente: EntradaBitacora[];
  /**
   * Conteos que NO se pudieron leer por un error (p. ej. sin conexión): «error», no «sin dato». Un conteo en
   * null que no está aquí es «sin dato» (sin permiso o sin paquete publicado).
   */
  conError: ConteoResumen[];
}

/** Resultado de «Verificar publicación» para un paquete público. */
export interface VerificacionPaquete {
  clave: BundleKey;
  /** igual: lo publicado coincide con lo que dan hoy las colecciones; distinto: no coincide (cambio sin
   * publicar o paquete escrito a mano); sin-publicar: no hay paquete; error: no se pudo recalcular. */
  estado: 'igual' | 'distinto' | 'sin-publicar' | 'error';
  /** Elementos (itemCount) publicados y recalculados. */
  publicados: number | null;
  recalculados: number | null;
  /** Resumen de lo que difiere, con conteos (vacío si es igual). */
  detalle: string;
  /** TODAS las diferencias en palabras, hasta el campo; primero los registros que están solo en lo
   * publicado o solo en los datos del panel. */
  diferencias: string[];
  /** Conteos por clase (solo si es distinto). */
  conteos?: ConteosVerificacion;
}

export interface ConteosVerificacion { soloPublicados: number; soloPanel: number; campos: number }

export interface ResultadoVerificacion {
  paquetes: VerificacionPaquete[];
  /** Fecha del servidor de la entrada de bitácora, o '' si no se pudo anotar. */
  anotada: boolean;
}

export type ConteoResumen = 'instituciones' | 'canales' | 'tableros' | 'riesgo' | 'institucionesVehiculos' | 'vehiculos' | 'usuariosActivos';

// Tableros (módulo `tableros`), Riesgo en la Mira (`riesgo`) y Métricas de portada (`portal`): sus
// métodos están declarados en ./tableros.ts, ./riesgo.ts y ./metricas.ts.
export interface AdminData extends AdminDataTableros, AdminDataRiesgo, AdminDataMetricas, AdminDataTextos, AdminDataUiConfig, AdminDataMultilingue, AdminDataTraducciones {
  readonly motor: string;

  // Tablero
  resumen(): Promise<ResumenTablero>;

  // Vehículos (módulo `vehiculos`)
  buscarVehiculos(filtro?: FiltroVehiculos): Promise<Pagina<VehiculoAdmin>>;
  obtenerVehiculo(placa: string): Promise<VehiculoAdmin | null>;
  crearVehiculo(entrada: EntradaVehiculo): Promise<ResultadoEscritura<VehiculoAdmin>>;
  actualizarVehiculo(placaActual: string, entrada: EntradaVehiculo, version: string): Promise<ResultadoEscritura<VehiculoAdmin>>;
  eliminarVehiculo(placa: string, version: string): Promise<ResultadoEscritura<null>>;

  // Catálogo de instituciones vehiculares (módulo `vehiculos`)
  listarInstituciones(): Promise<InstitucionAdmin[]>;
  crearInstitucion(entrada: EntradaInstitucion): Promise<ResultadoEscritura<InstitucionAdmin>>;
  actualizarInstitucion(id: string, entrada: EntradaInstitucion, version: string): Promise<ResultadoEscritura<InstitucionAdmin>>;
  eliminarInstitucion(id: string, version: string): Promise<ResultadoEscritura<null>>;

  // Visibilidad de páginas (módulos `page-visibility` o `portal`)
  leerVisibilidad(): Promise<EstadoVisibilidad>;
  /**
   * Visibilidad que ve el público ahora (paquete público `pages_visibility`, sin
   * exigir módulo). Claves ausentes o paquete inexistente: `visiblePorDefecto` de PAGINAS_PORTAL.
   * Lanza ErrorDatos solo por red o permisos.
   */
  visibilidadPublicada(): Promise<Record<PageKey, boolean>>;
  cambiarVisibilidad(pagina: PageKey, visible: boolean): Promise<ResultadoEscritura<EstadoVisibilidad>>;

  // Usuarios (solo administradores, con la contraseña escrita hace menos de 5 minutos para cambiar algo).
  // No hay registro público: las cuentas las crea la administración.
  listarUsuarios(): Promise<UsuarioAdmin[]>;
  actualizarUsuario(uid: string, cambios: CambiosUsuario, version: string): Promise<ResultadoEscritura<UsuarioAdmin>>;
  /** Genera un enlace nuevo para que la persona defina su contraseña (anula los anteriores). */
  enviarRestablecimiento(uid: string): Promise<ResultadoEscritura<EnlaceContrasena>>;
  /** ¿Se ofrece «Nuevo usuario»? En esta versión, siempre. */
  altaUsuariosDisponible(): boolean;
  /**
   * Alta de un usuario (administración, contraseña reciente). Devuelve el enlace de un solo uso para
   * definir la contraseña (mostrarlo una vez; no se guarda) y si se envió además por correo.
   */
  crearUsuario(entrada: EntradaUsuarioNuevo): Promise<ResultadoAltaUsuario>;
  eliminarUsuario(uid: string, version: string): Promise<ResultadoEscritura<null>>;

  // Bitácora (módulo `audit`): más recientes primero según la fecha del SERVIDOR; `antesDe` = cursor
  // de la página anterior; `filtro` se aplica en la consulta (no sobre lo cargado).
  listarBitacora(opciones?: { tamano?: number; antesDe?: string | null; filtro?: FiltroBitacora }): Promise<Pagina<EntradaBitacora>>;
  /**
   * Cuántas entradas del filtro tiene cada grupo de acciones (consultas de conteo de hasta 500, que
   * se parten por fechas si llegan al tope: 1 lectura por consulta). null = demasiadas para contarlas
   * con el presupuesto de consultas (acote las fechas).
   */
  contarBitacora(filtro: FiltroBitacora, grupos: Readonly<Record<string, readonly string[]>>): Promise<Record<string, number | null>>;
  /** Todas las entradas del filtro (hasta MAX_EXPORTACION_BITACORA), y anota la exportación. */
  exportarBitacora(filtro: FiltroBitacora, formato: 'csv' | 'json'): Promise<ExportacionBitacora>;

  // Directorio de Acceso al Ejecutivo (módulo `directorio`): registro + enlaces; `id` numérico.
  listarDirectorio(): Promise<RegistroDirectorioAdmin[]>;
  crearRegistroDirectorio(entrada: EntradaDirectorio): Promise<ResultadoEscritura<RegistroDirectorioAdmin>>;
  actualizarRegistroDirectorio(id: number, entrada: EntradaDirectorio, version: string): Promise<ResultadoEscritura<RegistroDirectorioAdmin>>;
  eliminarRegistroDirectorio(id: number, version: string): Promise<ResultadoEscritura<null>>;

  // Canales por la Integridad (módulo `canales`) y configuración de su página pública.
  listarCanales(): Promise<RegistroCanalAdmin[]>;
  crearCanal(entrada: EntradaCanal): Promise<ResultadoEscritura<RegistroCanalAdmin>>;
  actualizarCanal(id: number, entrada: EntradaCanal, version: string): Promise<ResultadoEscritura<RegistroCanalAdmin>>;
  eliminarCanal(id: number, version: string): Promise<ResultadoEscritura<null>>;
  leerConfigCanales(): Promise<ConfigCanalesAdmin>;
  cambiarConfigCanales(cambio: CambioConfigCanales): Promise<ResultadoEscritura<ConfigCanalesAdmin>>;

  // Publicación
  /** Regenera los paquetes indicados (los que el usuario puede publicar). */
  publicar(claves: readonly BundleKey[]): Promise<{ publicados: BundleKey[]; pendientes: BundleKey[] }>;
  /** Regenera los 15 paquetes desde las colecciones relacionales (solo administradores). */
  republicarTodo(): Promise<{ publicados: BundleKey[]; pendientes: BundleKey[] }>;
  /**
   * Solo administradores. Recalcula los 15 paquetes públicos desde las colecciones SIN escribirlos y
   * los compara con lo publicado (hallazgo A01-04: el contenido del paquete lo arma el panel). Lee
   * cada colección fuente completa y anota el resultado en la bitácora. `claves` limita la
   * verificación a esas partes del sitio (solo se leen sus colecciones); sin `claves`, todas.
   */
  verificarPublicacion(claves?: readonly BundleKey[]): Promise<ResultadoVerificacion>;
  /**
   * Respaldo JSON de los conjuntos que el usuario puede leer (ver conjuntosExportables). NO lleva la
   * flota de vehículos (ver exportarFlota). Queda en la bitácora («EXPORTACIÓN») con lo que llevó.
   */
  exportarTodo(): Promise<Record<string, unknown>>;
  /**
   * Solo administradores: la flota completa (`pia_vehiculos`). Queda en la bitácora.
   */
  exportarFlota(): Promise<Record<string, unknown>>;
  /**
   * Anota en la bitácora una descarga hecha en el navegador (p. ej. la exportación de la bitácora).
   * Devuelve false si no se pudo anotar (la descarga ya se hizo).
   */
  registrarExportacion(pantalla: Pantalla, detalle: string): Promise<boolean>;
  /**
   * Paquetes pendientes de publicar que ve esta cuenta: los marcados en la base de datos por cualquier
   * operador (de los módulos que la cuenta puede publicar; todos para administradores). Llegan con cada
   * respuesta del servidor y se releen al suscribirse y al volver a la pestaña (a lo sumo cada minuto).
   */
  pendientes(): BundleKey[];
  /** Detalle (desde cuándo y quién) de las marcas guardadas. */
  publicacionesPendientes(): PublicacionPendiente[];
  alCambiarPendientes(oyente: (claves: BundleKey[]) => void): () => void;
  /** Relee las marcas de publicación pendiente. */
  actualizarPendientes(): Promise<void>;

  /** En esta versión no hay cuota: siempre disponible. */
  estadoCuota(): EstadoCuota;
  alCambiarCuota(oyente: (e: EstadoCuota) => void): () => void;
}

export type { EntradaVehiculo, EntradaInstitucion, CambiosUsuario };
