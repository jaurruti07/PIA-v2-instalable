// Acceso de administración al emulador de Realtime Database (auditoría de visitas) para las pruebas
// e2e. `Bearer owner` es la credencial que acepta SOLO el emulador. Carga database.rules.json en el
// espacio de nombres del proyecto demo (como `firebase emulators:start`) y deja el emulador limpio.
import { readFile } from 'node:fs/promises';

const HOST = process.env.FIREBASE_DATABASE_EMULATOR_HOST ?? '127.0.0.1:9000';
const NS = 'demo-pia-default-rtdb';
const DUENO = { Authorization: 'Bearer owner' };

const url = (ruta: string) => `http://${HOST}/${ruta}.json?ns=${NS}`;

async function pedir(ruta: string, metodo = 'GET', cuerpo?: unknown): Promise<unknown> {
  const r = await fetch(url(ruta), { method: metodo, headers: DUENO, ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }) });
  if (!r.ok) throw new Error(`Emulador de Realtime Database ${metodo} ${ruta}: ${r.status} ${await r.text()}`);
  return r.json() as Promise<unknown>;
}

/** Carga las reglas del repositorio en el emulador (idempotente). */
export async function cargarReglasVisitas(): Promise<void> {
  const reglas = await readFile(new URL('../../database.rules.json', import.meta.url), 'utf8');
  const r = await fetch(`http://${HOST}/.settings/rules.json?ns=${NS}`, { method: 'PUT', headers: DUENO, body: reglas });
  if (!r.ok) throw new Error(`No se pudieron cargar las reglas de visitas: ${r.status} ${await r.text()}`);
}

/** Clave del día de hoy en Guatemala (UTC−6), la misma que usa el sitio. */
function diaHoy(): string {
  const ms = Date.now() - 6 * 3_600_000;
  return `d${Math.floor(ms / 86_400_000)}`;
}

export interface EventoE2E { tipo: string; visitante: string; n?: number; [campo: string]: unknown }

/** Eventos de hoy de un visitante (o todos). */
export async function eventosDeHoy(visitante?: string): Promise<(EventoE2E & { id: string })[]> {
  const datos = (await pedir(`visitas/eventos/${diaHoy()}`)) as Record<string, EventoE2E> | null;
  return Object.entries(datos ?? {})
    .map(([id, e]) => ({ ...e, id }))
    .filter((e) => !visitante || e.visitante === visitante)
    .sort((a, b) => Number(a.n) - Number(b.n));
}

/** Borra los eventos de hoy indicados (por id). */
export async function borrarEventos(ids: readonly string[]): Promise<void> {
  if (!ids.length) return;
  await pedir(`visitas/eventos/${diaHoy()}`, 'PATCH', Object.fromEntries(ids.map((id) => [id, null])));
}

/** Guarda un evento de hoy como lo haría el sitio (sin pasar por las reglas). */
export async function escribirEvento(e: Record<string, unknown>): Promise<string> {
  const r = (await pedir(`visitas/eventos/${diaHoy()}`, 'POST', { ts: Date.now(), ...e })) as { name: string };
  return r.name;
}

/** Copia de /visitas_acceso para restaurarla al terminar (el panel la reconcilia al abrir «Visitas»). */
export async function respaldarAcceso(): Promise<() => Promise<void>> {
  const previo = await pedir('visitas_acceso');
  return async () => { await pedir('visitas_acceso', 'PUT', previo); };
}

export async function darAccesoVisitas(uid: string, rol: 'admin' | 'lector'): Promise<void> {
  await pedir(`visitas_acceso/${uid}`, 'PUT', { rol, por: 'pruebas-e2e', ts: Date.now() });
}

/**
 * Vacía todos los eventos (y las marcas de depuración) y devuelve cómo restaurarlos: para las pruebas
 * que comparan cada cifra de la pantalla con un guion exacto.
 */
export async function vaciarVisitas(): Promise<() => Promise<void>> {
  const previo = await pedir('visitas');
  await pedir('visitas', 'PUT', null);
  return async () => { await pedir('visitas', 'PUT', previo); };
}
