// Enlaces de un solo uso para definir la contraseña (docs/arquitectura-autoalojada.md §6).
import type pg from 'pg';
import { tokenNuevo } from './tokens';

const HORA_MS = 3_600_000;
/** Vigencia según para qué se creó. */
export const VIGENCIA_ENLACE_MS = Object.freeze({ alta: 72 * HORA_MS, restablecer: HORA_MS });

export interface EnlaceNuevo { direccion: string; huella: Buffer }

/** El token va en el fragmento: el navegador no lo manda al servidor ni queda en los registros del proxy. */
export function enlaceNuevo(origenPanel: string): EnlaceNuevo {
  const { token, hash } = tokenNuevo();
  return { direccion: `${origenPanel}/definir-contrasena/#token=${token}`, huella: hash };
}

/** Guarda el enlace y anula los anteriores de la cuenta. */
export async function guardarEnlace(sql: pg.ClientBase, uid: string, huella: Buffer, ahora: number, vigenciaMs: number): Promise<void> {
  await sql.query('DELETE FROM pia_enlaces_contrasena WHERE uid = $1', [uid]);
  await sql.query('INSERT INTO pia_enlaces_contrasena (token_hash, uid, creado, vence) VALUES ($1, $2, $3, $4)',
    [huella, uid, new Date(ahora), new Date(ahora + vigenciaMs)]);
}
