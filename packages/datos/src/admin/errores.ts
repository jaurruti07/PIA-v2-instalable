// Errores del panel con un código estable y un mensaje en español para mostrar tal cual.
// Las pantallas no interpretan códigos de Firebase: todo error de AdminData llega como ErrorDatos.

export type CodigoError =
  | 'validacion'     // datos del formulario inválidos (ver `campos`)
  | 'conflicto'      // otro operador cambió el registro después de abrirlo
  | 'no-encontrado'
  | 'duplicado'
  | 'permiso'        // las reglas de Firestore (o la comprobación previa) lo rechazaron
  | 'sin-conexion'
  | 'cuota'
  | 'sesion'         // no hay sesión activa
  | 'sin-cambios'    // lo que se iba a guardar es igual a lo guardado: no se escribió nada (no es un fallo)
  | 'reautenticar'   // hace falta escribir de nuevo la contraseña (alta de usuarios: auth_time > 5 min)
  | 'limite'         // límite de uso (altas de usuarios por hora)
  | 'ocupado'        // el servidor está ocupado: no se hizo nada; se puede reintentar en un momento
  | 'no-disponible'  // la función del servidor no está desplegada en este entorno
  | 'interno';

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
  // Las reglas no dicen por qué rechazan: el mensaje no afirma una causa (5.ª ronda).
  permiso: 'La base de datos rechazó el cambio y no indica el motivo: puede que su cuenta ya no tenga permiso sobre este módulo, que haga falta escribir de nuevo su contraseña o que algún dato no cumpla una regla. Recargue la página e intente otra vez; si se repite, avise a la administración del panel.',
  sinCambios: 'No había cambios que guardar: lo que está en el formulario es igual a lo guardado.',
  sinConexion: 'No hay conexión con la base de datos. Revise su conexión a internet e intente de nuevo.',
  cuota: 'Se alcanzó la cuota diaria de la base de datos. Intente de nuevo más tarde.',
  conflicto: 'Otro operador modificó este registro después de que usted lo abrió. Se recargaron los datos: revíselos e intente de nuevo.',
  noEncontrado: 'El registro ya no existe (otro operador pudo haberlo eliminado).',
  sesion: 'Su sesión no es válida o expiró. Inicie sesión nuevamente.',
  interno: 'No fue posible completar la operación. Intente de nuevo.'
});

function sinRed(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  if (codigoDe(err) === 'auth/network-request-failed') return true;
  return err instanceof TypeError && /fetch|network/i.test(err.message);
}

function codigoDe(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const c = err.code;
    return typeof c === 'string' ? c : '';
  }
  return '';
}

/**
 * Convierte cualquier error (de Firestore u otro) en ErrorDatos. No copia mensajes internos de
 * Firebase a la interfaz: pueden incluir rutas o detalles que no corresponde mostrar.
 */
export function aErrorDatos(err: unknown): ErrorDatos {
  if (err instanceof ErrorDatos) return err;
  // Sin red: el navegador lo dice (navigator.onLine), Auth no pudo renovar el token o fetch falló.
  if (sinRed(err)) return new ErrorDatos('sin-conexion', MENSAJES.sinConexion);
  const code = codigoDe(err).replace(/^firestore\//, '');
  if (code === 'permission-denied' || code === 'unauthenticated') return new ErrorDatos('permiso', MENSAJES.permiso);
  if (code === 'unavailable' || code === 'deadline-exceeded') return new ErrorDatos('sin-conexion', MENSAJES.sinConexion);
  if (code === 'resource-exhausted') return new ErrorDatos('cuota', MENSAJES.cuota);
  if (code === 'not-found') return new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
  return new ErrorDatos('interno', MENSAJES.interno);
}
