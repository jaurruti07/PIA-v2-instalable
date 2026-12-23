// Auditoría de visitas (tabla pia_visitas) para las pruebas e2e: leer lo que registró el sitio, guardar
// eventos de prueba y dejar la tabla como estaba.
import { randomBytes } from 'node:crypto';
import { sql, type Datos } from './base';

/** Día de hoy en Guatemala (UTC−6), en días desde 1970-01-01: el que usa el servidor. */
const hoy = () => Math.floor((Date.now() - 6 * 3_600_000) / 86_400_000);

export interface EventoE2E { tipo: string; visitante: string; n?: number; [campo: string]: unknown }

/** Eventos de hoy de un visitante (o todos). Un campo sin valor no aparece en el evento. */
export async function eventosDeHoy(visitante?: string): Promise<(EventoE2E & { id: string })[]> {
  const filas = await sql<Datos & { ts: Date }>(
    'SELECT * FROM pia_visitas WHERE dia = $1 AND ($2::text IS NULL OR visitante = $2) ORDER BY n', [hoy(), visitante ?? null]);
  return filas.map(({ dia: _dia, ts, ...campos }) => ({
    ...Object.fromEntries(Object.entries(campos).filter(([, v]) => v !== null)), ts: ts.getTime()
  }) as unknown as EventoE2E & { id: string });
}

/** Borra los eventos de hoy indicados (por id). */
export async function borrarEventos(ids: readonly string[]): Promise<void> {
  await sql('DELETE FROM pia_visitas WHERE dia = $1 AND id = ANY($2)', [hoy(), ids]);
}

/** Guarda un evento de hoy como lo dejaría el servidor y devuelve su id. */
export async function escribirEvento(evento: Datos): Promise<string> {
  const id = randomBytes(15).toString('base64url');
  const { ts = Date.now(), ...campos } = evento;
  const fila = { ...campos, dia: hoy(), id, ts: new Date(Number(ts)) };
  const columnas = Object.keys(fila);
  await sql(`INSERT INTO pia_visitas (${columnas.join(', ')}) VALUES (${columnas.map((_, i) => `$${i + 1}`).join(', ')})`, Object.values(fila));
  return id;
}

/**
 * Vacía las visitas y las marcas de depuración y devuelve cómo restaurarlas: para las pruebas que comparan
 * cada cifra de la pantalla con un guion exacto.
 */
export async function vaciarVisitas(): Promise<() => Promise<void>> {
  const tablas = ['pia_visitas', 'pia_visitas_depuraciones'] as const;
  const previo = await Promise.all(tablas.map(async (t) =>
    [t, (await sql<{ filas: unknown }>(`SELECT coalesce(jsonb_agg(t), '[]') AS filas FROM ${t} t`))[0]?.filas] as const));
  const vaciar = () => sql(`TRUNCATE ${tablas.join(', ')}`);
  await vaciar();
  return async () => {
    await vaciar();
    for (const [t, filas] of previo) await sql(`INSERT INTO ${t} SELECT * FROM jsonb_populate_recordset(NULL::${t}, $1)`, [JSON.stringify(filas)]);
  };
}
