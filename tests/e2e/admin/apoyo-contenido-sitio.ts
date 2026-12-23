// Respaldo y restauración de COLECCIONES completas para las pruebas e2e de «Textos del sitio», «KPIs e
// imágenes de fondo» y «Guía multilingüe»: esas pantallas crean y borran documentos (no solo cambian
// uno), así que se guarda cada colección y se deja exactamente igual (incluido updatedAt).
import { db, type Datos } from '../base';
import { respaldar } from './apoyo-admin';

const respaldos = new Map<string, Map<string, Datos>>();

export async function respaldarColecciones(colecciones: readonly string[], paquetes: readonly string[]): Promise<void> {
  for (const c of colecciones) {
    if (respaldos.has(c)) continue;
    const s = await db.collection(c).get();
    respaldos.set(c, new Map(s.docs.map((d) => [d.id, d.data() ?? {}])));
  }
  for (const p of paquetes) await respaldar(`published_data/${p}`);
}

export async function restaurarColecciones(): Promise<void> {
  for (const [c, docs] of respaldos) {
    const actuales = await db.collection(c).get();
    for (const d of actuales.docs) if (!docs.has(d.id)) await d.ref.delete();
    for (const [id, data] of docs) await db.doc(`${c}/${id}`).set(data);
  }
  respaldos.clear();
}

export async function paqueteJson<T>(clave: string): Promise<T> {
  const payload = (await db.doc(`published_data/${clave}`).get()).get('payload') as string | undefined;
  return JSON.parse(payload ?? 'null') as T;
}
