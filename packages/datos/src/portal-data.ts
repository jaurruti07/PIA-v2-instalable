// Interfaz única de acceso a datos de las páginas públicas.
//
// Ningún componente importa Firebase (ni hace fetch a la API) directamente: todo pasa por un
// `PortalData`. Esta rama lo crea con createFirebasePortalData (@pia/datos/firebase); la rama
// autoalojada implementará un `PortalBackend` REST y reutilizará createPortalData sin tocar páginas.

import type { ClavePublica, InstitucionVehicular, MapaPublico, Vehiculo } from './tipos';

export interface GetBundleOptions {
  /** Ignora la caché y vuelve a leer (esperando la respuesta). */
  fresh?: boolean;
}

export interface GetVehicleOptions {
  /** Catálogo del paquete `vehiculos_instituciones`, para completar el sector del vehículo. */
  catalogInstituciones?: readonly InstitucionVehicular[];
}

export interface PortalData {
  /** Motor de datos: 'firebase' en esta rama, 'rest' en la autoalojada. */
  readonly backend: string;

  /**
   * Paquete público (`published_data/{clave}` en Firestore; `GET /api/public/{clave}` en REST).
   * «Stale-while-revalidate»: si hay copia en caché (memoria o sessionStorage) se devuelve de
   * inmediato; si tiene más de la ventana de frescura (60 s), se vuelve a leer en segundo plano y los
   * suscriptores (subscribe) reciben el valor nuevo si cambió. Sin copia: una lectura (deduplicada).
   * Resuelve con el payload ya validado o null si no existe; rechaza si no hay conexión ni copia.
   */
  getBundle<K extends ClavePublica>(key: K, options?: GetBundleOptions): Promise<MapaPublico[K] | null>;

  /**
   * Copia en caché, sin red: undefined si no hay copia, null si el paquete no existe. Puede estar
   * vencida (la ventana de frescura solo decide cuándo revalidar).
   */
  peekBundle<K extends ClavePublica>(key: K): MapaPublico[K] | null | undefined;

  /**
   * Avisa cuando una revalidación trae un valor distinto del que estaba en caché. Devuelve la función
   * para dejar de escuchar.
   */
  subscribe<K extends ClavePublica>(key: K, listener: (value: MapaPublico[K] | null) => void): () => void;

  /**
   * Vuelve a leer en segundo plano los paquetes con suscriptores cuya copia pasó la ventana de
   * frescura (p. ej. al volver a la pestaña). Nunca más de una lectura por clave en curso.
   */
  revalidate(): void;

  /** Olvida todas las copias (memoria y sessionStorage): la próxima lectura va a la red. */
  invalidate(): void;

  /**
   * Vehículo por placa EXACTA (una lectura; dos solo si una M/MO se resuelve con el otro tipo).
   * Nunca lista la colección. El texto que no es placa válida resuelve null SIN tocar la red.
   * Resuelve con el vehículo (con la placa con la que está registrado) o null; rechaza sin conexión.
   */
  getVehicleByPlate(raw: string, options?: GetVehicleOptions): Promise<Vehiculo | null>;
}

/**
 * Lo que cada motor debe implementar. Sin caché ni validación: de eso se encarga createPortalData.
 */
export interface PortalBackend {
  readonly name: string;
  /** Payload crudo de un paquete (objeto o arreglo ya parseado), o null si no existe. */
  fetchBundle(key: ClavePublica): Promise<unknown>;
  /**
   * Vehículo por placa canónica (ya normalizada). Debe probar plateCandidates(plate) en orden y
   * devolver el primero que exista, o null. Forma JSON de Vehiculo (se valida después).
   */
  fetchVehicle(canonicalPlate: string, options: GetVehicleOptions): Promise<unknown>;
}
