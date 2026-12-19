// Conteo exacto de documentos sin descargarlos y sin romper las reglas.
//
// firestore.rules exige `limit <= 500` en todo listado de pia_vehiculos, y una consulta de
// agregación (count) se evalúa como un listado: un count sin límite se rechaza. Con límite 500 el
// conteo se satura en 500. Solución: contar por RANGOS del id del documento (`veh_<PLACA>`); cada
// rango que llega a 500 se divide por el siguiente carácter y se cuenta cada parte.
// Costo: una lectura facturable por consulta de conteo (no por documento). Con ~4.600 vehículos son
// del orden de 50–80 consultas, contra 4.600 lecturas de descargar la flota.

/** Cuenta los documentos con id en [desde, hasta), con un máximo de `tope` (lo que permiten las reglas). */
export type ContarRango = (desde: string, hasta: string) => Promise<number>;

/** Caracteres que pueden seguir a `prefijo` en un id (ordenados como los ordena Firestore). */
export type Alfabeto = (prefijo: string) => readonly string[];

/** Todos los caracteres que firestore.rules admite en un id (isValidId), en orden ASCII. */
export const ALFABETO_ID: readonly string[] = [...'-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz'];

const LETRAS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const DIGITOS = [...'0123456789'];

/**
 * Alfabeto de los ids de vehículos: `veh_` + TIPO (1–3 letras) + `-` + 3–6 dígitos + 0–3 letras
 * (isCanonicalPlate de firestore.rules). Reduce las consultas al no probar caracteres imposibles.
 * Supone que todo id de pia_vehiculos cumple esa forma (las reglas lo exigen al escribir desde el
 * navegador, y la semilla y el cargador usan vehicleToDoc): un id fuera de la forma en un rango
 * saturado no se contaría.
 */
export function alfabetoVehiculos(prefijo: string): readonly string[] {
  if (!prefijo.startsWith('veh_')) return ALFABETO_ID;
  const placa = prefijo.slice(4);
  const guion = placa.indexOf('-');
  if (guion < 0) return placa.length === 0 ? LETRAS : placa.length < 3 ? ['-', ...LETRAS] : ['-'];
  const resto = placa.slice(guion + 1);
  const digitos = /^\d*/.exec(resto)?.[0].length ?? 0;
  if (digitos === resto.length) return digitos < 3 ? DIGITOS : digitos < 6 ? [...DIGITOS, ...LETRAS] : LETRAS;
  return LETRAS;
}

/** Límite superior de un prefijo: todo id que empieza con `prefijo` es menor que esto. */
export function finDePrefijo(prefijo: string): string {
  return `${prefijo}\uf8ff`;
}

export interface OpcionesConteo {
  /** Límite de las consultas (las reglas: 500). */
  tope?: number;
  alfabeto?: Alfabeto;
  /** Máximo de consultas antes de abandonar (protección ante datos inesperados). */
  maxConsultas?: number;
}

export class ConteoExcedido extends Error {}

/**
 * Cuenta los documentos cuyo id empieza con `prefijo`, dividiendo los rangos saturados.
 * Devuelve el total y la cantidad de consultas hechas.
 */
export async function contarPorPrefijo(
  contar: ContarRango, prefijo: string, { tope = 500, alfabeto = () => ALFABETO_ID, maxConsultas = 2000 }: OpcionesConteo = {}
): Promise<{ total: number; consultas: number }> {
  let consultas = 0;
  const uno = async (desde: string, hasta: string): Promise<number> => {
    consultas += 1;
    if (consultas > maxConsultas) throw new ConteoExcedido(`El conteo superó ${maxConsultas} consultas.`);
    return contar(desde, hasta);
  };
  const recorrer = async (p: string): Promise<number> => {
    const n = await uno(p, finDePrefijo(p));
    if (n < tope) return n;
    const letras = alfabeto(p);
    if (letras.length === 0) return n;
    // El id exacto `p` (si existe) queda antes de cualquier p + carácter.
    const primero = letras[0] ?? '';
    const [exacto, ...partes] = await Promise.all([
      uno(p, `${p}${primero}`),
      ...letras.map((c) => recorrer(`${p}${c}`))
    ]);
    return (exacto ?? 0) + partes.reduce((a, b) => a + b, 0);
  };
  const total = await recorrer(prefijo);
  return { total, consultas };
}
