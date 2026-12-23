// Utilidades de las pruebas e2e: cambiar un paquete público en la base (y dejarlo como estaba) y registrar
// lo que la página le pide a la API.
import type { Page, Request } from '@playwright/test';
import { db } from './base';

type Paginas = Record<string, boolean>;
type Payload = Record<string, unknown>;

/**
 * Reemplaza el payload de `published_data/{clave}` por `cambiar(payloadActual)` y devuelve una función
 * que deja el documento como estaba (llamarla siempre en `finally`).
 */
export async function fijarPaquete(clave: string, cambiar: (previo: Payload) => Payload): Promise<() => Promise<void>> {
  const ref = db.doc(`published_data/${clave}`);
  const original = (await ref.get()).data();
  const previo = original ? (JSON.parse(String(original.payload)) as Payload) : {};
  // La fecha cambia con cada escritura, como al publicar: por ella sabe el servidor que hay algo nuevo.
  await ref.set({ ...(original ?? { schemaVersion: 2, itemCount: 0 }), payload: JSON.stringify(cambiar(previo)), updatedAt: new Date() });
  return async () => {
    if (original) await ref.set(original);
    else await ref.delete();
  };
}

/** Cambia `published_data/pages_visibility` y devuelve una función que deja el documento como estaba. */
export function fijarVisibilidad(cambios: Paginas): Promise<() => Promise<void>> {
  return fijarPaquete('pages_visibility', (previo) => ({
    ...previo, pages: { ...((previo.pages) ?? {}), ...cambios },
    updatedAt: new Date().toISOString(), updatedBy: 'pruebas-e2e'
  }));
}

export interface Lectura { metodo: string; url: string; cuerpo: string }

/** Registra lo que la página le pide a la API (sin el registro de visitas, que no lee nada). */
export function registrarApi(page: Page): Lectura[] {
  const lecturas: Lectura[] = [];
  page.on('request', (r: Request) => {
    const { pathname } = new URL(r.url());
    if (pathname.startsWith('/api/') && pathname !== '/api/publico/visitas') lecturas.push({ metodo: r.method(), url: r.url(), cuerpo: r.postData() ?? '' });
  });
  return lecturas;
}

/** Placas consultadas, en orden (cada consulta cuenta una vez). */
export function lecturasDeVehiculos(lecturas: Lectura[]): string[] {
  return lecturas.flatMap(({ url }) => {
    const placa = /^\/api\/publico\/vehiculos\/([^/]+)$/.exec(new URL(url).pathname)?.[1];
    return placa ? [decodeURIComponent(placa)] : [];
  });
}

/** true si la página pidió algo que no sea un paquete público o un vehículo por su placa exacta. */
export function listaVehiculos(lecturas: Lectura[]): boolean {
  return lecturas.some(({ metodo, url }) => {
    const { pathname, search } = new URL(url);
    return metodo !== 'GET' || search !== '' || !/^\/api\/publico\/(paquetes\/[\w-]+|vehiculos\/[A-Z]{1,3}-[0-9A-Z]{3,6})$/.test(pathname);
  });
}
