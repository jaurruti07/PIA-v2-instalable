// Al terminar las pruebas: cada base debe quedar igual a la base modelo, fila por fila. Si una prueba dejó
// algo cambiado, la corrida falla y dice qué tabla, para que la siguiente no herede datos ajenos.
import pg from 'pg';
import { BASE_MODELO, LOTES, urlBase } from './lotes';

/** Las visitas se acumulan con cada página abierta; las pruebas que las cuentan borran o vacían lo suyo. */
const SIN_COMPARAR = ['pia_visitas'];

/** Tabla -> cantidad de filas y huella de su contenido (el orden no cuenta). */
async function huellas(base: string): Promise<Map<string, string>> {
  const c = new pg.Client({ connectionString: urlBase(base) });
  await c.connect();
  try {
    const { rows } = await c.query<{ tabla: string }>(
      `SELECT table_name AS tabla FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> ALL($1) ORDER BY 1`, [SIN_COMPARAR]);
    const lista: [string, string][] = [];
    for (const { tabla } of rows) {
      const r = await c.query<{ huella: string }>(
        `SELECT count(*) || ' filas, ' || coalesce(md5(string_agg(md5(t::text), '' ORDER BY md5(t::text))), '-') AS huella FROM ${tabla} t`);
      lista.push([tabla, r.rows[0]?.huella ?? '']);
    }
    return new Map(lista);
  } finally {
    await c.end();
  }
}

export default async function comprobarBases(): Promise<void> {
  const modelo = await huellas(BASE_MODELO);
  const diferencias: string[] = [];
  for (const l of Object.values(LOTES)) {
    const actual = await huellas(l.base);
    for (const [tabla, h] of modelo) {
      if (actual.get(tabla) !== h) diferencias.push(`  ${l.nombre}: ${tabla} (${actual.get(tabla) ?? 'no existe'}; el modelo tiene ${h})`);
    }
  }
  if (diferencias.length) throw new Error(`Las pruebas dejaron datos cambiados:\n${diferencias.join('\n')}`);
}
