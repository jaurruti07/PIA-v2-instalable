// Migraciones: archivos NNN_nombre.sql que se aplican en orden, cada uno en su propia transacción.
//
// `pia_migraciones` guarda la huella de cada uno: si un archivo ya aplicado cambió, falta, o aparece uno nuevo
// antes del último aplicado, la base y el programa no corresponden y no se toca nada.
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type pg from 'pg';
import { codigoDe } from './conexion';
import { carpetaRecurso } from './recursos';

const NOMBRE_MIGRACION = /^\d{3}_[a-z0-9_]+\.sql$/;
/** Llave del candado que impide dos `migrar` a la vez (un número cualquiera, fijo). */
const CANDADO = 7_422_001;

export class ErrorMigracion extends Error {
  constructor(mensaje: string, opciones?: ErrorOptions) {
    super(mensaje, opciones);
    this.name = 'ErrorMigracion';
  }
}

interface Migracion {
  nombre: string;
  sql: string;
  sha256: string;
}

async function leerMigraciones(carpeta: string): Promise<Migracion[]> {
  const nombres = (await readdir(carpeta)).filter((n) => n.endsWith('.sql')).sort();
  return Promise.all(nombres.map(async (nombre) => {
    if (!NOMBRE_MIGRACION.test(nombre)) throw new ErrorMigracion(`Nombre de migración no válido: ${nombre} (se espera NNN_nombre.sql).`);
    // Git en Windows puede cambiar los saltos de línea: no es un cambio de contenido.
    const sql = (await readFile(join(carpeta, nombre), 'utf8')).replaceAll('\r\n', '\n');
    return { nombre, sql, sha256: createHash('sha256').update(sql).digest('hex') };
  }));
}

function comprobarAplicadas(migraciones: readonly Migracion[], aplicadas: readonly { nombre: string; sha256: string }[]): void {
  aplicadas.forEach((a, i) => {
    const m = migraciones.find((x) => x.nombre === a.nombre);
    if (!m) throw new ErrorMigracion(`La base tiene aplicada ${a.nombre}, que este programa no trae: es una versión más nueva. No se cambió nada.`);
    if (m.sha256 !== a.sha256) throw new ErrorMigracion(`${a.nombre} ya está aplicada y su contenido cambió. No se edita una migración aplicada: se agrega otra. No se cambió nada.`);
    if (migraciones[i] !== m) throw new ErrorMigracion(`Hay una migración nueva antes de ${a.nombre}, que ya está aplicada. Las nuevas van al final. No se cambió nada.`);
  });
}

/** Aplica las migraciones pendientes y devuelve sus nombres. Con todo al día no hace nada. */
export async function aplicarMigraciones(pool: pg.Pool, carpeta: string = carpetaRecurso('migraciones')): Promise<string[]> {
  const migraciones = await leerMigraciones(carpeta);
  if (!migraciones.length) throw new ErrorMigracion(`No hay migraciones en ${carpeta}.`);
  const cliente = await pool.connect();
  try {
    await cliente.query('SELECT pg_advisory_lock($1)', [CANDADO]);
    await cliente.query(`CREATE TABLE IF NOT EXISTS pia_migraciones (
      nombre text PRIMARY KEY, sha256 text NOT NULL, aplicada timestamptz(3) NOT NULL DEFAULT now())`);
    const { rows } = await cliente.query<{ nombre: string; sha256: string }>('SELECT nombre, sha256 FROM pia_migraciones ORDER BY nombre COLLATE "C"');
    comprobarAplicadas(migraciones, rows);
    const pendientes = migraciones.slice(rows.length);
    for (const m of pendientes) {
      try {
        await cliente.query('BEGIN');
        await cliente.query(m.sql);
        await cliente.query('INSERT INTO pia_migraciones (nombre, sha256) VALUES ($1, $2)', [m.nombre, m.sha256]);
        await cliente.query('COMMIT');
      } catch (err) {
        await cliente.query('ROLLBACK');
        const falta = codigoDe(err) === '42704' ? ' Falta crear los grupos de permisos: TI debe correr antes bd/roles.sql.' : '';
        throw new ErrorMigracion(`No se aplicó ${m.nombre}: ${err instanceof Error ? err.message : 'error desconocido'}.${falta}`, { cause: err });
      }
    }
    return pendientes.map((m) => m.nombre);
  } finally {
    // Cerrar la conexión suelta el candado aunque algo haya fallado.
    cliente.release(true);
  }
}
