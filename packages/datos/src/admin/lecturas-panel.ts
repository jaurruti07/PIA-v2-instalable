// Lecturas baratas del panel, solo de lectura (sin escrituras ni bitácora): las usa el inicio «Mi
// trabajo» y el total de una búsqueda de vehículos. Interfaz aparte de AdminData para no tocar la
// puerta de escritura; la rama Firebase la implementa en ./firebase/lecturas-panel.ts y la autoalojada
// la implementará con su API.
import type { ClaveI18n } from '../textos-i18n';
import type { BundleKey } from '../tipos';

export type ClavePaquete = BundleKey | ClaveI18n;

/** Un paquete público `published_data/{clave}` leído con UNA lectura. */
export interface PaquetePublicado {
  /** Contenido ya interpretado (lo mismo que lee el sitio público). */
  payload: unknown;
  /** Total de elementos que declara el paquete (null si no lo declara). */
  itemCount: number | null;
  /** Momento de la última regeneración del paquete (ISO; '' si no tiene marca). */
  actualizado: string;
}

export interface PaquetesLeidos {
  datos: Partial<Record<ClavePaquete, PaquetePublicado | null>>;
  conError: ClavePaquete[];
}

export interface LecturasPanel {
  /**
   * Paquetes públicos pedidos: una lectura por clave (los paquetes son públicos). Nunca lanza: un
   * paquete que no existe da null en `datos`; uno que no se pudo leer da null y su clave va en
   * `conError` (así la pantalla distingue «sin datos» de «error»).
   */
  paquetes(claves: readonly ClavePaquete[]): Promise<PaquetesLeidos>;
  /**
   * Instituciones vehiculares cuya ficha no cambia desde antes de `antesDe` (ISO), por su `updatedAt`:
   * una consulta, se cobra por institución encontrada (máximo 100). Exige el módulo `vehiculos`.
   */
  institucionesVehicularesSinCambios(antesDe: string): Promise<{ docId: string; nombre: string; actualizado: string }[]>;
  /**
   * Total exacto de vehículos de una búsqueda (inicio de placa y/o institución), con consultas de
   * agregación por rangos (conteo.ts): una lectura facturable por consulta, nunca por vehículo.
   * Exige el módulo `vehiculos` (las reglas).
   */
  contarVehiculos(filtro: { prefijoPlaca?: string | undefined; institucionDocId?: string | undefined }): Promise<number>;
}
