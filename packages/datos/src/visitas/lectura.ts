// Lectura y mantenimiento de las visitas desde el panel (la implementa crearLectorVisitasRest de
// '@pia/datos/autoalojado').
import type { EventoLeido } from './agregacion';

/** Máximo de días que se leen de una vez (≈ un trimestre). */
export const DIAS_MAXIMOS_CONSULTA = 92;
/**
 * Eventos con los que una consulta deja de pedir más: los resúmenes se calculan en el navegador y la pestaña
 * tiene que aguantarlos (medido: unos 80 MB descargados y medio segundo de cálculo).
 */
export const EVENTOS_MAXIMOS_CONSULTA = 200_000;
/** Días más recientes que nadie puede borrar. */
export const DIAS_PROTEGIDOS = 30;

export interface AvanceLectura {
  /** Días leídos. */
  hechos: number;
  total: number;
}

export interface LecturaVisitas {
  /** Sin orden: quien necesite la hora ordena por `ts`. */
  eventos: EventoLeido[];
  /** false: se llegó a EVENTOS_MAXIMOS_CONSULTA y quedó parte del rango sin leer. Nada de lo calculado es un total. */
  completa: boolean;
}

/** Marca que deja cada día depurado (en la misma transacción que lo borra). */
export interface Depuracion {
  /** Día borrado («d20500»). */
  dia: string;
  /** uid de la cuenta que lo borró. */
  por: string;
  /** Hora del servidor del borrado. */
  ts: number;
}

export interface DatosVisitas {
  /** Eventos de los días [desde, hasta] (números de día, a lo sumo DIAS_MAXIMOS_CONSULTA). */
  leerDias(desde: number, hasta: number, opciones?: { alAvanzar?: (a: AvanceLectura) => void; senal?: AbortSignal }): Promise<LecturaVisitas>;
  /** Claves de los días guardados, en orden. */
  diasGuardados(): Promise<string[]>;
  /**
   * Borra los días anteriores a `dia` (solo administradores; nunca los últimos 30) y lo anota en la
   * bitácora. Devuelve los borrados.
   */
  purgarAntesDe(dia: number): Promise<string[]>;
  /** Días depurados, con quién y cuándo, del día más reciente al más antiguo (solo administradores). */
  depuraciones(): Promise<Depuracion[]>;
}
