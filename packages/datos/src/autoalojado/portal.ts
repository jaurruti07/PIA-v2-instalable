// Lecturas del sitio público a su propio servidor (`/api/publico/…`): un PortalBackend para
// createPortalData, que pone la caché, la validación y los tiempos de espera.
import type { PortalBackend } from '../portal-data';
import { esClavePublica } from '../tipos';
import type { Buscar } from './http';

export function createRestBackend(opciones: { fetch?: Buscar } = {}): PortalBackend {
  const buscar: Buscar = opciones.fetch ?? ((url, init) => fetch(url, init));

  /** JSON de la respuesta, null si no existe (404); lanza con cualquier otro estado. */
  async function leer(ruta: string, cache: RequestCache): Promise<unknown> {
    const r = await buscar(`/api/publico/${ruta}`, { credentials: 'omit', cache });
    // Se lee siempre, también en los errores: una respuesta a medio leer deja ocupada su conexión.
    const texto = await r.text();
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`El servidor del portal respondió ${r.status}.`);
    return JSON.parse(texto) as unknown;
  }

  return {
    name: 'rest',
    // `no-cache` = preguntar siempre, con el ETag guardado: si no cambió, el servidor responde 304.
    fetchBundle: async (clave) => (esClavePublica(clave) ? leer(`paquetes/${clave}`, 'no-cache') : null),
    // El servidor resuelve las variantes de la placa (M/MO) y completa el sector de la institución.
    fetchVehicle: (placa) => leer(`vehiculos/${encodeURIComponent(placa)}`, 'no-store')
  };
}
