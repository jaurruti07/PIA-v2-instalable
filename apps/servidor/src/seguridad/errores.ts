// Respuestas de error de las dos aplicaciones: `{"error": {codigo, mensaje, campos}}`
// (docs/arquitectura-autoalojada.md §5). Un error inesperado se registra con un identificador y a quien
// llama solo le llega ese identificador.
import { randomUUID } from 'node:crypto';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ErrorDatos, MENSAJES, type CodigoError } from '@pia/datos/admin';
import { describirError, type Registro } from './registro';

const ESTADOS: Readonly<Record<CodigoError, number>> = Object.freeze({
  validacion: 422,
  'sin-cambios': 422,
  sesion: 401,
  permiso: 403,
  reautenticar: 403,
  'no-encontrado': 404,
  conflicto: 409,
  duplicado: 409,
  limite: 429,
  ocupado: 503,
  'sin-conexion': 503,
  interno: 500
});

/** Error de la petición en sí (tamaño, tipo, formato), con su estado HTTP propio. */
export class ErrorPeticion extends ErrorDatos {
  readonly estado: number;
  constructor(estado: number, codigo: CodigoError, mensaje: string) {
    super(codigo, mensaje);
    this.estado = estado;
  }
}

/** Estado 4xx que traen los errores de Express y de body-parser (cuerpo muy grande, JSON roto, URL mal codificada). */
function estadoDePeticion(err: unknown): number | null {
  if (!err || typeof err !== 'object' || !('status' in err)) return null;
  return typeof err.status === 'number' && err.status >= 400 && err.status < 500 ? err.status : null;
}

function comoErrorDatos(err: unknown): ErrorDatos | null {
  if (err instanceof ErrorDatos) return err;
  const estado = estadoDePeticion(err);
  if (estado === 413) return new ErrorPeticion(413, 'validacion', 'La solicitud es demasiado grande.');
  if (estado !== null) return new ErrorPeticion(estado, 'validacion', 'La solicitud no tiene el formato esperado.');
  return null;
}

export function manejadorErrores(registro: Registro): ErrorRequestHandler {
  // Express reconoce un manejador de errores por sus cuatro parámetros.
  return (err: unknown, _req, res, next) => {
    if (res.headersSent) { next(err); return; }
    const e = comoErrorDatos(err);
    if (e && e.codigo !== 'interno') {
      if (e.codigo === 'sin-conexion') registro('error', 'sin-base', describirError(e));
      res.status(e instanceof ErrorPeticion ? e.estado : ESTADOS[e.codigo])
        .json({ error: { codigo: e.codigo, mensaje: e.message, campos: e.campos } });
      return;
    }
    const id = randomUUID();
    registro('error', 'error-interno', { id, ...describirError(err) });
    res.status(500).json({ error: { codigo: 'interno', mensaje: `${MENSAJES.interno} Si se repite, dé a TI este número: ${id}`, campos: {} } });
  };
}

/** Ruta de `/api` que no existe en este puerto. */
export const rutaDesconocida: RequestHandler = () => {
  throw new ErrorDatos('no-encontrado', 'La ruta no existe.');
};
