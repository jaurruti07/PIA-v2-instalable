// Oráculo del modelo heredado (js/firebase/model.js, borrado del repositorio el 2026-12-18).
//
// Las pruebas de paridad comparaban cada función del port en TypeScript con la de model.js. Antes de
// borrar model.js se corrieron una vez con PIA_GRABAR_HEREDADO=1: cada llamada `heredado('fn', ...args)`
// ejecutó model.js y guardó el resultado en test/fixtures/modelo-heredado.json, con la huella de
// (función, argumentos) como clave. Desde entonces `heredado()` devuelve ese resultado congelado: las
// mismas aserciones siguen comparando el port con la salida real del modelo heredado.
//
// Si una prueba falla con «sin resultado congelado», cambió la entrada (datos de la semilla o un caso
// de la prueba) o el port produce otra salida intermedia que se vuelve a pasar al oráculo. El modelo
// heredado ya no existe para recalcularlo: revise el cambio y, si es deliberado, reemplace ese caso por
// una aserción explícita del valor esperado. El modelo sigue en el historial de git
// (`git show 374cfe3:js/firebase/model.js`).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll } from 'vitest';

const ARCHIVO = fileURLToPath(new URL('./fixtures/modelo-heredado.json', import.meta.url));
const GRABAR = process.env.PIA_GRABAR_HEREDADO === '1';

// JSON no distingue undefined ni Map: se etiquetan para que la clave y el valor sean exactos.
// Una propiedad undefined de un objeto se omite (como JSON y como toEqual); en un arreglo o como
// argumento suelto se conserva.
function reemplazar(this: unknown, k: string, v: unknown): unknown {
  if (v === undefined) return Array.isArray(this) || k === '' ? { __indefinido__: true } : undefined;
  if (v instanceof Map) return { __mapa__: [...(v as Map<unknown, unknown>).entries()] };
  return v;
}

function revivir(_k: string, v: unknown): unknown {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const o = v as Record<string, unknown>;
    if (o.__indefinido__ === true) return undefined;
    if (Array.isArray(o.__mapa__)) return new Map(o.__mapa__ as [unknown, unknown][]);
  }
  return v;
}

function clave(nombre: string, args: readonly unknown[]): string {
  const huella = createHash('sha256').update(JSON.stringify(args, reemplazar)).digest('hex').slice(0, 24);
  return `${nombre}:${huella}`;
}

const congelado: Record<string, unknown> = existsSync(ARCHIVO)
  ? (JSON.parse(readFileSync(ARCHIVO, 'utf8')) as Record<string, unknown>)
  : {};

const nuevos: Record<string, unknown> = {};
let modelo: Record<string, unknown> | null = null;
if (GRABAR) {
  // Ruta armada en tiempo de ejecución: solo existe mientras se graba (antes de borrar model.js).
  const ruta = ['..', '..', '..', 'js', 'firebase', 'model.js'].join('/');
  modelo = (await import(/* @vite-ignore */ new URL(ruta, import.meta.url).href)) as Record<string, unknown>;
  afterAll(() => {
    const actual = existsSync(ARCHIVO) ? (JSON.parse(readFileSync(ARCHIVO, 'utf8')) as Record<string, unknown>) : {};
    const todo = { ...actual, ...nuevos };
    const ordenado = Object.fromEntries(Object.keys(todo).sort().map((k) => [k, todo[k]]));
    writeFileSync(ARCHIVO, `${JSON.stringify(ordenado)}\n`);
  });
}

/**
 * Resultado de `model.<nombre>(...args)` (o el valor de la constante `nombre` si no hay argumentos y
 * no es función), tal como lo daba el modelo heredado.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- salida de JavaScript sin tipos, igual que la importación directa de model.js que reemplaza
export function heredado(nombre: string, ...args: unknown[]): any {
  const k = clave(nombre, args);
  if (modelo) {
    const f = modelo[nombre];
    const valor: unknown = typeof f === 'function' ? (f as (...a: unknown[]) => unknown)(...args) : f;
    nuevos[k] = JSON.parse(JSON.stringify(valor, reemplazar)) as unknown;
    return valor;
  }
  if (!Object.prototype.hasOwnProperty.call(congelado, k)) {
    throw new Error(`Oráculo heredado: sin resultado congelado para ${nombre}(…) [${k}]. Ver test/oraculo-heredado.ts.`);
  }
  return JSON.parse(JSON.stringify(congelado[k]), revivir);
}
