import type pg from 'pg';
import { errorDeBase } from './conexion';

/**
 * Borra las sesiones y los enlaces de contraseña vencidos (comando `depurar` y tarea horaria del servidor).
 * Las sesiones, una hora después de vencer: el panel todavía debe poder anotar en la bitácora que la sesión
 * se cerró por tiempo.
 */
export async function borrarVencidos(pool: pg.Pool): Promise<{ sesiones: number; enlaces: number }> {
  try {
    const sesiones = await pool.query("DELETE FROM pia_sesiones WHERE vence <= now() - interval '1 hour'");
    const enlaces = await pool.query('DELETE FROM pia_enlaces_contrasena WHERE vence <= now()');
    return { sesiones: sesiones.rowCount ?? 0, enlaces: enlaces.rowCount ?? 0 };
  } catch (err) {
    throw errorDeBase(err);
  }
}
