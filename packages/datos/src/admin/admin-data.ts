// Interfaz AdminData: la ÚNICA puerta de escritura del panel de administración.
//
// Las pantallas solo conocen esta interfaz (como las páginas públicas solo conocen PortalData).
// La rama Firebase la implementa en ./firebase/ hablando directo con Firestore; la rama autoalojada
// la implementará con su API REST sin tocar las pantallas.
//
// Cada escritura hace, en este orden (igual que mutate() del panel heredado):
//   1. validación de la entrada (./validacion.ts) y comprobación previa de permisos (solo UX),
//   2. escritura relacional con control de concurrencia optimista (la `version` leída debe seguir
//      vigente; si no, ErrorDatos('conflicto')),
//   3. regeneración de los paquetes públicos afectados (`published_data/{clave}`); si falla, la
//      escritura queda hecha y la clave queda «pendiente de publicar» (`pendientes()`),
//   4. registro en la bitácora `pia_audit_logs` a nombre del usuario autenticado.
// Todo error sale como ErrorDatos (./errores.ts) con un mensaje listo para mostrar.

import type { BundleKey, PageKey, Vehiculo } from '../tipos';
import type { PaginaPortal } from './constantes';
import type { EntradaBitacora, InstitucionCatalogo } from './modelo';
import type { PerfilOperador } from './permisos';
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
  /** true si la escritura se hizo pero la bitácora no se pudo registrar. */
  bitacoraFallida: boolean;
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

export interface UsuarioAdmin extends PerfilOperador {
  actualizado: string;
  version: string;
}

export interface ResumenTablero {
  /** Totales de los paquetes públicos (null si el usuario no puede leerlos o no existen). */
  instituciones: number | null;
  canales: number | null;
  tableros: number | null;
  riesgo: number | null;
  institucionesVehiculos: number | null;
  /** Vehículos registrados (conteo exacto de la colección; null sin permiso del módulo). */
  vehiculos: number | null;
  /** Usuarios activos (solo administradores). */
  usuariosActivos: number | null;
  /** Últimos movimientos de la bitácora (vacío sin permiso). */
  actividadReciente: EntradaBitacora[];
}

// Tableros (módulo `tableros`), Riesgo en la Mira (`riesgo`) y Métricas del portal (`portal`): sus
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
  cambiarVisibilidad(pagina: PageKey, visible: boolean): Promise<ResultadoEscritura<EstadoVisibilidad>>;

  // Usuarios (solo administradores)
  listarUsuarios(): Promise<UsuarioAdmin[]>;
  crearUsuario(entrada: EntradaUsuarioNuevo): Promise<ResultadoEscritura<UsuarioAdmin>>;
  actualizarUsuario(uid: string, cambios: CambiosUsuario, version: string): Promise<ResultadoEscritura<UsuarioAdmin>>;
  enviarRestablecimiento(uid: string): Promise<ResultadoEscritura<null>>;
  eliminarUsuario(uid: string, version: string): Promise<ResultadoEscritura<null>>;

  // Bitácora (módulo `audit`): más recientes primero; `antesDe` = cursor de la página anterior.
  listarBitacora(opciones?: { tamano?: number; antesDe?: string | null }): Promise<Pagina<EntradaBitacora>>;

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
  /** Respaldo JSON de los conjuntos que el usuario puede leer (incluye la flota completa si tiene `vehiculos`). */
  exportarTodo(): Promise<Record<string, unknown>>;
  /** Paquetes que quedaron pendientes de publicar en esta pestaña. */
  pendientes(): BundleKey[];
  alCambiarPendientes(oyente: (claves: BundleKey[]) => void): () => void;
}

export type { EntradaVehiculo, EntradaInstitucion, EntradaUsuarioNuevo, CambiosUsuario };
