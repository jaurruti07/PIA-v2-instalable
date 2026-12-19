// Interfaz única de acceso a datos de las páginas públicas.
//
// Ningún componente importa Firebase (ni hace fetch a la API) directamente: todo pasa por un
// `PortalData`. Esta rama lo crea con createFirebasePortalData (@pia/datos/firebase); la rama
// autoalojada implementará un `PortalBackend` REST y reutilizará createPortalData sin tocar páginas.

import type { BundleKey, BundleMap, InstitucionVehicular, Vehiculo } from './tipos';

export interface GetBundleOptions {
  /** Ignora la caché y vuelve a leer. */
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
   * Como máximo una lectura de red cada TTL por clave (caché en memoria y en sessionStorage).
   * Resuelve con el payload ya validado o null si no existe; rechaza si no hay conexión.
   */
  getBundle<K extends BundleKey>(key: K, options?: GetBundleOptions): Promise<BundleMap[K] | null>;

  /**
   * Copia vigente en caché, sin red: undefined si no hay copia, null si el paquete no existe.
   * Sirve para aplicar de inmediato (p. ej. la visibilidad de páginas) antes de que llegue la red.
   */
  peekBundle<K extends BundleKey>(key: K): BundleMap[K] | null | undefined;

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
  fetchBundle(key: BundleKey): Promise<unknown>;
  /**
   * Vehículo por placa canónica (ya normalizada). Debe probar plateCandidates(plate) en orden y
   * devolver el primero que exista, o null. Forma JSON de Vehiculo (se valida después).
   */
  fetchVehicle(canonicalPlate: string, options: GetVehicleOptions): Promise<unknown>;
}
