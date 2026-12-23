// Base de pruebas: un PostgreSQL 17 local y DESECHABLE (cada archivo de pruebas borra y vuelve a crear su
// esquema). Por eso solo acepta una base de este equipo.
import { readFile } from 'node:fs/promises';
import type pg from 'pg';
import { crearPool } from '../../src/bd/conexion';
import { aplicarMigraciones } from '../../src/bd/migrar';

export const URL_PRUEBAS = process.env.PIA_BD_PRUEBAS_URL ?? 'postgres://pia:pia_pruebas_local@127.0.0.1:55432/pia_base';

/**
 * Estas pruebas borran todo: la base debe ser de este equipo y además llamarse como una de pruebas, porque en
 * un servidor con todo instalado la base real también es local.
 */
export function exigirBaseDesechable(direccion: string): void {
  const { hostname, pathname } = new URL(direccion);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(hostname) || !/^\/pia_(base|servidor|e2e|\w*pruebas)$/.test(pathname)) {
    throw new Error('Las pruebas borran la base completa: use una desechable de este equipo llamada pia_pruebas (o pia_base, pia_servidor, pia_e2e).');
  }
}

/** Conexión como miembro de un grupo: PostgreSQL aplica los permisos del grupo, no los del dueño. */
export function poolDeGrupo(grupo: 'pia_panel' | 'pia_lectura_publica'): pg.Pool {
  const url = new URL(URL_PRUEBAS);
  url.searchParams.set('options', `-c role=${grupo}`);
  return crearPool(url.href);
}

/** Esquema vacío, sin migrar. */
export async function baseVacia(): Promise<pg.Pool> {
  exigirBaseDesechable(URL_PRUEBAS);
  const pool = crearPool(URL_PRUEBAS);
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await pool.query(await readFile(new URL('../../bd/roles.sql', import.meta.url), 'utf8'));
  return pool;
}

export async function baseMigrada(): Promise<pg.Pool> {
  const pool = await baseVacia();
  await aplicarMigraciones(pool);
  return pool;
}
