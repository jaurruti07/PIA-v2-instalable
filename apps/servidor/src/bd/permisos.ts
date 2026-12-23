// Al arrancar: ¿las dos cuentas de la base tienen solo lo que les toca? La bitácora es inalterable, y el sitio
// público no ve cuentas, porque PostgreSQL se lo niega a esas cuentas; con el dueño de la base o un superusuario
// en pia.env todo funcionaría igual, pero sin esa protección y sin que nadie lo notara.
import type pg from 'pg';
import { errorDeBase } from './conexion';

const ESCRIBIR = 'UPDATE, DELETE, TRUNCATE';
/** Lo que cada cuenta NO debe poder hacer (`has_table_privilege` es cierto con uno solo de los permisos). */
const PROHIBIDO = {
  PIA_BD_PUBLICO_URL: [['pia_cuentas', 'SELECT'], ['pia_audit_logs', 'SELECT'], ['pia_visitas', 'SELECT'], ['pia_paquetes_publicados', `INSERT, ${ESCRIBIR}`]],
  PIA_BD_ADMIN_URL: [['pia_audit_logs', ESCRIBIR], ['pia_visitas_depuraciones', ESCRIBIR], ['pia_migraciones', `INSERT, ${ESCRIBIR}`]]
} as const;

/** Las variables cuya cuenta tiene permisos de más (vacío = todo bien). Lanza si no llega a la base o falta migrar. */
export async function cuentasConPermisosDeMas(pools: Readonly<Record<keyof typeof PROHIBIDO, pg.Pool>>): Promise<string[]> {
  const de = async (variable: keyof typeof PROHIBIDO): Promise<string[]> => {
    const reglas = PROHIBIDO[variable];
    const { rows } = await pools[variable].query<{ demas: boolean }>(
      `SELECT bool_or(has_table_privilege('public.' || t, p)) OR (SELECT rolsuper OR rolcreaterole FROM pg_roles WHERE rolname = current_user) AS demas
       FROM unnest($1::text[], $2::text[]) AS r(t, p)`, [reglas.map(([t]) => t), reglas.map(([, p]) => p)]);
    return rows[0]?.demas === false ? [] : [variable];
  };
  try {
    return [...await de('PIA_BD_PUBLICO_URL'), ...await de('PIA_BD_ADMIN_URL')];
  } catch (err) {
    throw errorDeBase(err);
  }
}
