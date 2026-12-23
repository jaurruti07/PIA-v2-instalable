// Arranque común de los comandos de src/cli: argumentos, conexión, mensajes y código de salida.
import { parseArgs } from 'node:util';
import { ErrorDatos } from '@pia/datos/admin';
import type pg from 'pg';
import { codigoDe, crearPool } from './conexion';
import { ErrorComando } from './contenido';
import { ErrorMigracion } from './migrar';

export const decir = (texto: string): void => { process.stdout.write(`${texto}\n`); };

interface Comando<B extends string> {
  /** Línea de uso, para los errores de argumentos. */
  uso: string;
  /** Opciones sin valor que admite (`--reemplazar`). */
  banderas?: readonly B[];
  /** Mínimo y máximo de archivos que recibe. */
  archivos?: readonly [number, number];
  /** Variable con la conexión: los comandos de instalación y carga usan la del dueño del esquema. */
  conexion?: 'PIA_BD_MIGRACIONES_URL' | 'PIA_BD_ADMIN_URL';
}

function leerArgumentos<B extends string>({ uso, banderas = [], archivos = [0, 0] }: Comando<B>): { banderas: Set<B>; archivos: string[] } {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true, options: Object.fromEntries(banderas.map((b) => [b, { type: 'boolean' as const }]))
    });
    if (positionals.length < archivos[0] || positionals.length > archivos[1]) throw new Error('cantidad de archivos');
    return { banderas: new Set(banderas.filter((b) => values[b] === true)), archivos: positionals };
  } catch {
    throw new ErrorComando(`Argumentos no válidos.\nUso: ${uso}`);
  }
}

/** Errores que ya dicen qué hacer; de los demás se muestra la traza. */
const esEsperado = (err: unknown): err is Error => err instanceof ErrorComando || err instanceof ErrorMigracion || err instanceof ErrorDatos;

function explicar(err: unknown): string {
  if (!esEsperado(err)) return err instanceof Error ? (err.stack ?? err.message) : String(err);
  // El operador del comando sí necesita saber qué restricción falló (en el panel no se muestra).
  const causa = err.cause instanceof Error ? `\nDetalle: ${codigoDe(err.cause) ?? ''} ${err.cause.message}` : '';
  return err.message + (err instanceof ErrorMigracion ? '' : causa);
}

export async function ejecutarComando<B extends string = never>(
  comando: Comando<B>, principal: (pool: pg.Pool, argumentos: { banderas: Set<B>; archivos: string[] }) => Promise<void>
): Promise<void> {
  let pool: pg.Pool | null = null;
  try {
    const argumentos = leerArgumentos(comando);
    const variable = comando.conexion ?? 'PIA_BD_MIGRACIONES_URL';
    const url = process.env[variable];
    if (!url) throw new ErrorComando(`Falta la variable de entorno ${variable}.`);
    pool = crearPool(url, { max: 2 });
    await principal(pool, argumentos);
  } catch (err) {
    console.error(`ERROR: ${explicar(err)}`);
    process.exitCode = 1;
  } finally {
    await pool?.end();
  }
}
