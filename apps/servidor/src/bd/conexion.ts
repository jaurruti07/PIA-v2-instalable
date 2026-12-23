// Conexión con PostgreSQL y traducción de sus errores a ErrorDatos.
import { ErrorDatos, MENSAJES, type CodigoError } from '@pia/datos/admin';
import pg from 'pg';

/** Conexiones por servidor si no se indica otra cosa. */
const CONEXIONES_MAXIMAS = 10;
/** Espera por una conexión libre o por el servidor de base, en ms. */
const ESPERA_CONEXION_MS = 5_000;
/** Una consulta que pase de esto se cancela: ninguna del panel ni del sitio debería acercarse. */
const DURACION_MAXIMA_CONSULTA_MS = 60_000;

export function crearPool(url: string, { max = CONEXIONES_MAXIMAS }: { max?: number } = {}): pg.Pool {
  const pool = new pg.Pool({
    connectionString: url,
    max,
    connectionTimeoutMillis: ESPERA_CONEXION_MS,
    statement_timeout: DURACION_MAXIMA_CONSULTA_MS,
    idle_in_transaction_session_timeout: DURACION_MAXIMA_CONSULTA_MS,
    application_name: 'pia'
  });
  // Una conexión que se cae (reinicio de la base) emite 'error', esté en uso o en espera; sin oyente, Node
  // termina el proceso. En uso, la consulta en curso además falla; en espera, el pool la descarta y avisa.
  pool.on('connect', (cliente) => {
    cliente.on('error', (err) => { console.error(JSON.stringify({ evento: 'conexion-perdida', codigo: codigoDe(err) ?? err.name })); });
  });
  pool.on('error', () => undefined); // ya registrado arriba
  return pool;
}

/** Código SQLSTATE de PostgreSQL o `code` de red de Node. */
export function codigoDe(err: unknown): string | undefined {
  const code = err instanceof Error ? (err as { code?: unknown }).code : undefined;
  return typeof code === 'string' ? code : undefined;
}

/** Dos transacciones se cruzaron: PostgreSQL deshizo una y se puede repetir. */
export function esConflictoReintentable(err: unknown): boolean {
  const codigo = codigoDe(err);
  return codigo === '40001' || codigo === '40P01';
}

const CODIGOS_SIN_CONEXION = new Set([
  'ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', 'EHOSTUNREACH', 'ENETUNREACH', 'EPIPE',
  '57P01', '57P02', '57P03', // la base se está apagando o iniciando
  '53300' // demasiadas conexiones
]);
/** Errores de `pg` sin código: el servidor cerró la conexión o no hubo una libre a tiempo. */
const MENSAJES_SIN_CONEXION = /^(Connection terminated|timeout exceeded when trying to connect|Client has encountered a connection error|Client was closed)/;

function esSinConexion(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const codigo = codigoDe(err);
  if (codigo === undefined) return MENSAJES_SIN_CONEXION.test(err.message);
  return CODIGOS_SIN_CONEXION.has(codigo) || codigo.startsWith('08');
}

function conCausa(codigo: CodigoError, mensaje: string, causa: unknown): ErrorDatos {
  const e = new ErrorDatos(codigo, mensaje);
  e.cause = causa;
  return e;
}

/**
 * Traduce un error de la base. Lo que no reconoce (sintaxis, permisos, errores del programa) lo devuelve
 * igual: es un fallo nuestro y quien atiende la solicitud lo registra como interno. Los mensajes nunca
 * llevan nombres de tablas ni valores; el error original queda en `cause`, para el registro del servidor.
 */
export function errorDeBase(err: unknown): unknown {
  if (err instanceof ErrorDatos) return err;
  if (esSinConexion(err)) return conCausa('sin-conexion', MENSAJES.sinBase, err);
  if (esConflictoReintentable(err)) {
    return conCausa('conflicto', 'Otras personas estaban guardando los mismos datos y no se guardó nada. Intente de nuevo.', err);
  }
  const codigo = codigoDe(err);
  if (codigo === '23505') return conCausa('duplicado', 'Ya existe un registro con ese identificador.', err);
  if (codigo === '23503') {
    return conCausa('validacion', 'No se guardó nada: el registro depende de otro que no existe, o todavía hay registros que dependen de él.', err);
  }
  // 23502/23514 restricciones; 22xxx valores fuera de tipo o de rango (texto con NUL, número muy grande…).
  if (codigo === '23502' || codigo === '23514' || codigo?.startsWith('22') === true) {
    return conCausa('validacion', 'No se guardó nada: hay un dato que la base no admite (largo, formato o caracteres no permitidos).', err);
  }
  return err;
}
