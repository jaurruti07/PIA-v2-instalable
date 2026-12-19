// Utilidades de las pruebas e2e: acceso de administrador al emulador de Firestore (para fijar la
// visibilidad de páginas y restaurarla) y registro de las peticiones a Firestore de la página.
import type { Page, Request } from '@playwright/test';

process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8085';
process.env.GCLOUD_PROJECT ??= 'demo-pia';

const { initializeApp, getApps } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');

const app = getApps()[0] ?? initializeApp({ projectId: 'demo-pia' });
export const db = getFirestore(app);

type Paginas = Record<string, boolean>;
type Payload = Record<string, unknown>;

/**
 * Reemplaza el payload de `published_data/{clave}` por `cambiar(payloadActual)` y devuelve una función
 * que deja el documento como estaba (llamarla siempre en `finally`).
 */
export async function fijarPaquete(clave: string, cambiar: (previo: Payload) => Payload): Promise<() => Promise<void>> {
  const ref = db.collection('published_data').doc(clave);
  const original = await ref.get();
  const previo = original.exists ? (JSON.parse(String(original.get('payload'))) as Payload) : {};
  const payload = cambiar(previo);
  await ref.set({ ...(original.data() ?? { docId: clave, schemaVersion: 2 }), payload: JSON.stringify(payload) });
  return async () => {
    if (original.exists) await ref.set(original.data() ?? {});
    else await ref.delete();
  };
}

/** Cambia `published_data/pages_visibility` y devuelve una función que deja el documento como estaba. */
export function fijarVisibilidad(cambios: Paginas): Promise<() => Promise<void>> {
  return fijarPaquete('pages_visibility', (previo) => ({
    ...previo, pages: { ...((previo.pages as Paginas | undefined) ?? {}), ...cambios },
    updatedAt: new Date().toISOString(), updatedBy: 'pruebas-e2e'
  }));
}

export interface Lectura { metodo: string; url: string; cuerpo: string }

/** Registra las peticiones de la página al emulador / servicio de Firestore. */
export function registrarFirestore(page: Page): Lectura[] {
  const lecturas: Lectura[] = [];
  page.on('request', (r: Request) => {
    const url = r.url();
    if (url.includes(':8085/') || url.includes('firestore.googleapis.com')) {
      if (r.method() === 'OPTIONS') return;
      lecturas.push({ metodo: r.method(), url, cuerpo: r.postData() ?? '' });
    }
  });
  return lecturas;
}

/** Lecturas de documentos de vehículos (cada documento pedido cuenta una vez). */
export function lecturasDeVehiculos(lecturas: Lectura[]): string[] {
  const docs: string[] = [];
  for (const l of lecturas) {
    for (const m of `${l.url} ${l.cuerpo}`.matchAll(/pia_vehiculos\/(veh_[A-Z0-9-]+)/g)) docs.push(m[1] ?? '');
  }
  return docs;
}

/** true si alguna petición lista o consulta la colección completa de vehículos. */
export function listaVehiculos(lecturas: Lectura[]): boolean {
  return lecturas.some((l) =>
    /\/documents\/pia_vehiculos(\?|$)/.test(l.url) ||
    (/:runQuery|:runAggregationQuery|:listDocuments|:partitionQuery/.test(l.url) && /pia_vehiculos/.test(`${l.url}${l.cuerpo}`)) ||
    /"collectionId"\s*:\s*"pia_vehiculos"/.test(l.cuerpo)
  );
}
