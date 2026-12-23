// Sesión del panel: contrato que usan las pantallas y mensajes que comparten el servidor y el navegador.
//
// La sesión vive en el servidor (docs/arquitectura-autoalojada.md §6): el navegador guarda solo una
// cookie HttpOnly que ningún script puede leer. Es del NAVEGADOR, no de la pestaña: cerrar la sesión en
// una pestaña la cierra en todas, y las demás lo notan en su siguiente petición (401).
//
// Mensajes genéricos al iniciar sesión: no se distingue «correo inexistente» de «contraseña
// incorrecta», de «cuenta bloqueada» ni de «cuenta inactiva» (sin enumeración de usuarios).
import type { PerfilOperador } from './permisos';

/** Minutos sin actividad tras los que vence la sesión (lo aplica el servidor; el panel avisa antes). */
export const MINUTOS_INACTIVIDAD = 30;
/** Duración máxima de una sesión desde el ingreso, aunque haya actividad (lo aplica el servidor). */
export const HORAS_SESION = 12;

export type EstadoSesion =
  | { tipo: 'cargando' }
  | { tipo: 'anonimo'; motivo: string | null }
  | { tipo: 'activo'; perfil: PerfilOperador };

/** Por qué se cierra la sesión (decide la acción de la bitácora). */
export type CausaCierre = 'manual' | 'inactividad' | 'duracion';

/** Sesión tal como la entrega el servidor (`{"sesion": …}` en `/api/admin/sesion`). Fechas en ISO. */
export interface SesionServidor {
  perfil: PerfilOperador;
  /** Correo de la cuenta (el que anota la bitácora). */
  correo: string;
  /** Ingreso con contraseña que abrió la sesión. */
  inicio: string;
  /** Última vez que la cuenta escribió su contraseña (ingreso o confirmación de una acción sensible). */
  autenticada: string;
  /** Hora del servidor al responder: el panel mide el tiempo con ella, no con el reloj del equipo. */
  ahora: string;
}

export interface SesionAdmin {
  estado(): EstadoSesion;
  suscribir(oyente: (estado: EstadoSesion) => void): () => void;
  /** Inicia sesión; lanza ErrorDatos con un mensaje genérico si no procede. */
  iniciar(correo: string, contrasena: string): Promise<void>;
  /**
   * Cierra la sesión del navegador; `motivo` se muestra en la pantalla de ingreso (p. ej. inactividad) y
   * `causa` decide la acción de la bitácora (por omisión, «CIERRE DE SESIÓN»).
   */
  cerrar(motivo?: string, causa?: CausaCierre): Promise<void>;
  /** Avisa al servidor de que la persona sigue trabajando (la sesión vence a los 30 minutos sin uso). */
  registrarActividad(): Promise<void>;
  /**
   * Pide de nuevo la contraseña de la cuenta (acciones sensibles). Lanza ErrorDatos('validacion')
   * si no es correcta.
   */
  reautenticar(contrasena: string): Promise<void>;
  /** Milisegundos desde que la cuenta escribió su contraseña (ingreso o reautenticación); null sin sesión. */
  autenticadoHace(): number | null;
  /**
   * El servidor puede enviar correos (si no, la contraseña la restablece quien administra el panel); null si
   * todavía no se sabe (no respondió).
   */
  correoDisponible(): boolean | null;
  /** Pide el correo de restablecimiento. Responde igual exista o no la cuenta. */
  restablecer(correo: string): Promise<void>;
  /** Cambia la contraseña propia comprobando la actual. */
  cambiarContrasena(actual: string, nueva: string): Promise<void>;
  /** Define la contraseña con el código de un enlace de un solo uso (sin sesión). */
  definirContrasena(token: string, nueva: string): Promise<void>;
  recargarPerfil(): Promise<void>;
  perfil(): PerfilOperador | null;
  /** Correo de la cuenta autenticada, tal como lo anota la bitácora ('' sin sesión). */
  correoCuenta(): string;
  /** Milisegundos desde el ingreso que abrió la sesión (cierre a las 12 horas); null sin sesión. */
  abiertaHace(): number | null;
}

export const MENSAJES_SESION = Object.freeze({
  credenciales: 'Correo o contraseña incorrectos.',
  accesoRetirado: 'Se cerró su sesión: un administrador desactivó su cuenta o le quitó el acceso al panel. Si cree que es un error, consulte a un administrador.',
  intentos: 'Demasiados intentos. Espere unos minutos e intente de nuevo.',
  red: 'No hay conexión con el servidor del panel. Revise su conexión e intente de nuevo.',
  perfil: 'No fue posible cargar su perfil de acceso. Intente de nuevo.',
  actualIncorrecta: 'La contraseña actual no es correcta.',
  confirmacionIncorrecta: 'La contraseña no es correcta.',
  cierreSinConfirmar: 'Se cerró el panel en esta pantalla, pero el servidor no confirmó el cierre. Se volverá a intentar al abrir el panel en este navegador; si no, la sesión vence sola después de 30 minutos sin actividad.',
  enlace: 'El enlace ya se usó, venció o no está completo. Pida uno nuevo a quien administra el panel.',
  restablecer: 'Si el correo corresponde a una cuenta del panel, recibirá un enlace para restablecer la contraseña.'
});
