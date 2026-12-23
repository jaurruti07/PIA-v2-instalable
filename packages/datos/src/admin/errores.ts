// Errores del panel con un código estable y un mensaje en español para mostrar tal cual. Los lanza el
// servidor (motor/, servidor/), viajan como `{"error": {codigo, mensaje, campos}}` y el cliente HTTP
// (../autoalojado/http.ts) los vuelve a armar: las pantallas solo conocen ErrorDatos.

export const CODIGOS_ERROR = Object.freeze([
  'validacion',    // datos del formulario inválidos (ver `campos`)
  'conflicto',     // otro operador cambió el registro después de abrirlo
  'no-encontrado',
  'duplicado',
  'permiso',       // la cuenta no puede hacer la operación
  'sin-conexion',  // no hay respuesta del servidor, o el servidor no llega a su base de datos
  'sesion',        // no hay sesión activa
  'sin-cambios',   // lo que se iba a guardar es igual a lo guardado: no se escribió nada (no es un fallo)
  'reautenticar',  // hace falta escribir de nuevo la contraseña (cambios en cuentas: más de 5 minutos)
  'limite',        // límite de uso (altas de usuarios por hora, intentos de ingreso)
  'ocupado',       // el servidor está ocupado: no se hizo nada; se puede reintentar en un momento
  'interno'
] as const);
export type CodigoError = (typeof CODIGOS_ERROR)[number];

export class ErrorDatos extends Error {
  readonly codigo: CodigoError;
  /** Errores por campo del formulario (nombre del campo -> mensaje). */
  readonly campos: Readonly<Record<string, string>>;

  constructor(codigo: CodigoError, mensaje: string, campos: Record<string, string> = {}) {
    super(mensaje);
    this.name = 'ErrorDatos';
    this.codigo = codigo;
    this.campos = Object.freeze({ ...campos });
  }
}

export const MENSAJES = Object.freeze({
  permiso: 'El servidor rechazó la operación: puede que su cuenta ya no tenga permiso sobre este módulo. Recargue la página e intente otra vez; si se repite, avise a la administración del panel.',
  sinCambios: 'No había cambios que guardar: lo que está en el formulario es igual a lo guardado.',
  sinConexion: 'No hay conexión con el servidor del panel. Revise su conexión e intente de nuevo.',
  /** El servidor respondió, pero no llega a PostgreSQL. */
  sinBase: 'El servidor del panel no puede conectarse con su base de datos. Intente de nuevo en unos minutos; si se repite, avise a TI.',
  sinRespuesta: 'No llegó la respuesta del servidor, así que no se sabe si el cambio se guardó. Actualice la pantalla para comprobarlo antes de repetirlo.',
  limite: 'Se hicieron demasiadas solicitudes en poco tiempo. Espere un minuto e intente de nuevo.',
  ocupado: 'El servidor está ocupado y no se guardó nada. Intente de nuevo en un momento.',
  conflicto: 'Otro operador modificó este registro después de que usted lo abrió. Se recargaron los datos: revíselos e intente de nuevo.',
  noEncontrado: 'El registro ya no existe (otro operador pudo haberlo eliminado).',
  sesion: 'Su sesión no es válida o expiró. Inicie sesión nuevamente.',
  interno: 'No fue posible completar la operación. Intente de nuevo.'
});

/**
 * Convierte cualquier error en ErrorDatos. No copia mensajes internos (de PostgreSQL, de Node…) a la
 * interfaz: pueden incluir nombres de tablas, consultas o detalles que no corresponde mostrar.
 */
export function aErrorDatos(err: unknown): ErrorDatos {
  return err instanceof ErrorDatos ? err : new ErrorDatos('interno', MENSAJES.interno);
}
