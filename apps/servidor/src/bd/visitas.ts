// Auditoría de visitas (tabla pia_visitas). La forma de cada evento es la de @pia/datos/visitas.
import { randomBytes } from 'node:crypto';
import { ErrorDatos } from '@pia/datos/admin';
import {
  CAMPOS_EVENTO, DIAS_PROTEGIDOS, numeroDia,
  type Depuracion, type EventoLeido, type EventoNuevo, type EventoVisita
} from '@pia/datos/visitas';
import type pg from 'pg';
import { errorDeBase } from './conexion';
import { AHORA_SQL } from './documentos';

/** Número de día (hora de Guatemala, UTC-6 todo el año) según el reloj de la base: numeroDia() en SQL. */
const HOY_SQL = '(floor((extract(epoch FROM now()) - 21600) / 86400))::integer';

const clave = (dia: number) => `d${dia}`;
/** Campos que envía el navegador: los nombres son los de las columnas. */
const CAMPOS = CAMPOS_EVENTO.filter((c): c is keyof EventoNuevo => c !== 'ts');
const COLUMNAS = CAMPOS.map((c) => `"${c}"`).join(', ');
const INSERTAR = `INSERT INTO pia_visitas (dia, ts, id, ip, ${COLUMNAS})
  VALUES (${HOY_SQL}, ${AHORA_SQL}, $1, $2, ${CAMPOS.map((_, i) => `$${i + 3}`).join(', ')})`;

/** Guarda un evento ya validado; la hora, el día y el identificador los pone el servidor. */
export async function insertarVisita(pool: pg.Pool, evento: EventoNuevo, { ip }: { ip: string | null }): Promise<void> {
  const id = randomBytes(15).toString('base64url');
  try {
    // El usuario público solo puede INSERTAR: sin RETURNING.
    await pool.query(INSERTAR, [id, ip, ...CAMPOS.map((c) => evento[c] ?? null)]);
  } catch (err) {
    throw errorDeBase(err);
  }
}

type FilaVisita = { dia: number; id: string; ts: Date } & Record<string, unknown>;

function aEvento({ dia, id, ts, ...campos }: FilaVisita): EventoLeido {
  return {
    // Las columnas y sus CHECK son los campos de EventoVisita; NULL = el evento no trae el campo.
    ...(Object.fromEntries(Object.entries(campos).filter(([, v]) => v !== null)) as unknown as Omit<EventoVisita, 'ts'>),
    ts: ts.getTime(), id, dia: clave(dia)
  };
}

/**
 * Eventos por respuesta. Un solo proceso atiende el panel y el sitio público: leer de una vez un rango con
 * cientos de miles de visitas agota la memoria y tumba los dos (hallazgo S-07 de docs/seguridad/owasp-top10.md).
 */
export const VISITAS_POR_PAGINA = 20_000;

/** Dónde siguió la página anterior: el último evento que trajo. */
export interface CursorVisitas { dia: number; id: string }
export interface PaginaVisitas { eventos: EventoLeido[]; siguiente: CursorVisitas | null }

/**
 * Una página de eventos de `desde` a `hasta` (números de día, ambos incluidos), por día y clave (el orden de la llave primaria: no hay que
 * ordenar la tabla en cada página; la clave es al azar, así que quien necesite la hora ordena por `ts`).
 */
export async function leerPaginaVisitas(
  pool: pg.Pool, desde: number, hasta: number, { tras = null, limite = VISITAS_POR_PAGINA }: { tras?: CursorVisitas | null; limite?: number } = {}
): Promise<PaginaVisitas> {
  try {
    const { rows } = await pool.query<FilaVisita>(
      `SELECT dia, id, ts, host(ip) AS ip, ${COLUMNAS} FROM pia_visitas
       WHERE dia BETWEEN $1 AND $2 AND (dia, id) > ($3, $4) ORDER BY dia, id LIMIT $5`,
      [desde, hasta, tras?.dia ?? 0, tras?.id ?? '', limite + 1]);
    const pagina = rows.slice(0, limite);
    const ultima = pagina.at(-1);
    return { eventos: pagina.map(aEvento), siguiente: rows.length > limite && ultima ? { dia: ultima.dia, id: ultima.id } : null };
  } catch (err) {
    throw errorDeBase(err);
  }
}

/** Días con visitas guardadas («d20807»), en orden. */
export async function listarDias(pool: pg.Pool): Promise<string[]> {
  try {
    const { rows } = await pool.query<{ dia: number }>('SELECT DISTINCT dia FROM pia_visitas ORDER BY dia');
    return rows.map((f) => clave(f.dia));
  } catch (err) {
    throw errorDeBase(err);
  }
}

/**
 * Borra los días anteriores a `antesDe` y anota cada uno (quién y cuándo). Va dentro de la transacción de
 * quien llama, junto con su entrada de bitácora. Nunca toca los últimos 30 días.
 */
export async function depurarVisitas(sql: pg.ClientBase, antesDe: number, uid: string): Promise<string[]> {
  if (!Number.isSafeInteger(antesDe) || antesDe > numeroDia(Date.now()) - DIAS_PROTEGIDOS) {
    throw new ErrorDatos('validacion', `No se pueden borrar visitas de los últimos ${DIAS_PROTEGIDOS} días.`);
  }
  const { rows } = await sql.query<{ dia: number }>(
    `WITH borradas AS (DELETE FROM pia_visitas WHERE dia < least($1::integer, ${HOY_SQL} - ${DIAS_PROTEGIDOS}) RETURNING dia),
       dias AS (SELECT DISTINCT dia FROM borradas),
       marcas AS (INSERT INTO pia_visitas_depuraciones (dia, por, ts) SELECT dia, $2, ${AHORA_SQL} FROM dias
         ON CONFLICT (dia) DO NOTHING)
     SELECT dia FROM dias ORDER BY dia`, [antesDe, uid]);
  return rows.map((f) => clave(f.dia));
}

/** Depuraciones hechas, del día más nuevo al más antiguo. */
export async function leerDepuraciones(pool: pg.Pool): Promise<Depuracion[]> {
  try {
    const { rows } = await pool.query<{ dia: number; por: string; ts: Date }>(
      'SELECT dia, por, ts FROM pia_visitas_depuraciones ORDER BY dia DESC');
    return rows.map((f) => ({ dia: clave(f.dia), por: f.por, ts: f.ts.getTime() }));
  } catch (err) {
    throw errorDeBase(err);
  }
}
