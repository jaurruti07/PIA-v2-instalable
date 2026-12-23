// Conteo exacto de documentos sin descargarlos, por RANGOS del id (`veh_<PLACA>`): cada rango que llega
// al tope de una consulta (500) se divide por el siguiente carácter y se cuenta cada parte. Viene de la
// versión Firebase, cuyas reglas limitaban cada consulta; se conserva para que las dos ramas compartan
// el código. Con ~4.600 vehículos son del orden de 50–80 consultas.

/** Cuenta los documentos con id en [desde, hasta), con un máximo de `tope` (el de una consulta). */
export type ContarRango = (desde: string, hasta: string) => Promise<number>;

/** Caracteres que pueden seguir a `prefijo` en un id (en orden por bytes, como `COLLATE "C"`). */
export type Alfabeto = (prefijo: string) => readonly string[];

/** Todos los caracteres que admite un id, en orden ASCII. */
export const ALFABETO_ID: readonly string[] = [...'-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz'];

const LETRAS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const DIGITOS = [...'0123456789'];

/**
 * Alfabeto de los ids de vehículos: `veh_` + TIPO (1–3 letras) + `-` + 3–6 dígitos + 0–3 letras
 * (la forma canónica). Reduce las consultas al no probar caracteres imposibles.
 * Supone que todo id de pia_vehiculos cumple esa forma (la tabla lo exige, y el panel, la
 * semilla y el cargador usan vehiculoADoc): un id fuera de la forma en un rango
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
  /** Límite de cada consulta. */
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
