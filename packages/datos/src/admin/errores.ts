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
  permiso: 'Las reglas de seguridad rechazaron la operación: su cuenta no tiene permiso sobre este módulo o los datos no tienen el formato permitido.',
  sinConexion: 'No hay conexión con la base de datos. Revise su conexión a internet e intente de nuevo.',
  cuota: 'Se alcanzó la cuota diaria de la base de datos. Intente de nuevo más tarde.',
  conflicto: 'Otro operador modificó este registro después de que usted lo abrió. Se recargaron los datos: revíselos e intente de nuevo.',
  noEncontrado: 'El registro ya no existe (otro operador pudo haberlo eliminado).',
  sesion: 'Su sesión no es válida o expiró. Inicie sesión nuevamente.',
  interno: 'No fue posible completar la operación. Intente de nuevo.'
});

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
  const code = codigoDe(err).replace(/^firestore\//, '');
  if (code === 'permission-denied' || code === 'unauthenticated') return new ErrorDatos('permiso', MENSAJES.permiso);
  if (code === 'unavailable' || code === 'deadline-exceeded') return new ErrorDatos('sin-conexion', MENSAJES.sinConexion);
  if (code === 'resource-exhausted') return new ErrorDatos('cuota', MENSAJES.cuota);
  if (code === 'not-found') return new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
  return new ErrorDatos('interno', MENSAJES.interno);
}
