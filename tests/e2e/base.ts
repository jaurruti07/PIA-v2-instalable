// Acceso directo a la base de datos del lote en curso: preparar datos, comprobar lo que quedó guardado y
// dejar todo como estaba. Entra como dueño de las tablas, sin pasar por el servidor ni por sus permisos.
//
// `db` habla de documentos y colecciones, como el modelo de @pia/datos: una fila es un documento y sus
// columnas son los campos (NULL = el documento no trae ese campo). Un campo o una colección que no existe
// es un error, nunca una consulta vacía: una comprobación mal escrita no puede pasar por buena.
import { test } from '@playwright/test';
import pg from 'pg';
import { LOTES, urlBase, type Lote } from './lotes';

export type Datos = Record<string, unknown>;

/** Lo que no se llama igual en el modelo y en la base. */
const TABLAS: Readonly<Record<string, string>> = { published_data: 'pia_paquetes_publicados' };
const COLUMNAS: Readonly<Record<string, string>> = {
  docId: 'doc_id', updatedAt: 'updated_at', itemCount: 'item_count', schemaVersion: 'schema_version'
};
const CAMPOS: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(COLUMNAS).map(([campo, col]) => [col, campo]));

/** Lote de la prueba (o del beforeAll/afterAll) en curso. */
export function loteActual(): Lote {
  const nombre = test.info().project.name;
  const l = Object.values(LOTES).find((x) => x.nombre === nombre);
  if (!l) throw new Error(`El proyecto «${nombre}» no tiene lote (tests/e2e/lotes.ts).`);
  return l;
}

const pools = new Map<string, pg.Pool>();

function pool(): pg.Pool {
  const { base } = loteActual();
  const p = pools.get(base) ?? new pg.Pool({ connectionString: urlBase(base), max: 4, allowExitOnIdle: true });
  pools.set(base, p);
  return p;
}

/** Consulta SQL con parámetros. */
export async function sql<F extends pg.QueryResultRow = Datos>(texto: string, valores: readonly unknown[] = []): Promise<F[]> {
  return (await pool().query<F>(texto, [...valores])).rows;
}

interface Tabla { nombre: string; tipos: ReadonlyMap<string, string> }
const tablas = new Map<string, Promise<Tabla>>();

/** Columnas de la tabla de una colección, sin las calculadas. */
function tablaDe(coleccion: string): Promise<Tabla> {
  const nombre = TABLAS[coleccion] ?? coleccion;
  const leida = tablas.get(nombre) ?? sql<{ columna: string; tipo: string }>(
    `SELECT column_name AS columna, data_type AS tipo FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1 AND is_generated = 'NEVER'`, [nombre]
  ).then((filas) => {
    if (!filas.length) throw new Error(`No existe la tabla de la colección «${coleccion}».`);
    return { nombre, tipos: new Map(filas.map((f) => [f.columna, f.tipo])) };
  });
  tablas.set(nombre, leida);
  return leida;
}

function columnaDe(t: Tabla, campo: string): string {
  const columna = COLUMNAS[campo] ?? campo;
  if (!t.tipos.has(columna)) throw new Error(`La tabla ${t.nombre} no tiene el campo «${campo}».`);
  return columna;
}

/** Columnas y parámetros SQL de los datos de un documento. */
function aFila(t: Tabla, datos: Datos): { columnas: string[]; valores: unknown[] } {
  const columnas = Object.keys(datos).map((campo) => columnaDe(t, campo));
  const valores = Object.values(datos).map((v, i) => (t.tipos.get(columnas[i] ?? '') === 'jsonb' && v !== null ? JSON.stringify(v) : v));
  return { columnas, valores };
}

interface Instantanea {
  id: string;
  exists: boolean;
  ref: Referencia;
  data(): Datos | undefined;
  get(campo: string): unknown;
}
interface Referencia {
  get(): Promise<Instantanea>;
  /** Escribe el documento completo: lo que no venga queda sin valor. */
  set(datos: Datos): Promise<void>;
  /** Cambia solo los campos indicados de un documento que existe. */
  update(cambios: Datos): Promise<void>;
  delete(): Promise<void>;
}

function instantanea(coleccion: string, id: string, t: Tabla, fila: Datos | undefined): Instantanea {
  const datos = fila && Object.fromEntries(
    Object.entries(fila).filter(([columna, v]) => v !== null && t.tipos.has(columna)).map(([columna, v]) => [CAMPOS[columna] ?? columna, v])
  );
  return {
    id, exists: datos !== undefined, ref: documento(coleccion, id),
    data: () => datos,
    get: (campo) => { columnaDe(t, campo); return datos?.[campo]; }
  };
}

function documento(coleccion: string, id: string): Referencia {
  return {
    async get() {
      const t = await tablaDe(coleccion);
      return instantanea(coleccion, id, t, (await sql(`SELECT * FROM ${t.nombre} WHERE doc_id = $1`, [id]))[0]);
    },
    async set(datos) {
      const t = await tablaDe(coleccion);
      const { columnas, valores } = aFila(t, { ...datos, docId: id });
      const resto = [...t.tipos.keys()].filter((c) => c !== 'doc_id');
      await sql(
        `INSERT INTO ${t.nombre} (${columnas.join(', ')}) VALUES (${columnas.map((_, i) => `$${i + 1}`).join(', ')})
         ON CONFLICT (doc_id) DO UPDATE SET ${resto.map((c) => `${c} = excluded.${c}`).join(', ')}`, valores);
    },
    async update(cambios) {
      const t = await tablaDe(coleccion);
      const { columnas, valores } = aFila(t, cambios);
      const filas = await sql(
        `UPDATE ${t.nombre} SET ${columnas.map((c, i) => `${c} = $${i + 2}`).join(', ')} WHERE doc_id = $1 RETURNING doc_id`, [id, ...valores]);
      if (!filas.length) throw new Error(`No existe ${coleccion}/${id}.`);
    },
    async delete() {
      const t = await tablaDe(coleccion);
      await sql(`DELETE FROM ${t.nombre} WHERE doc_id = $1`, [id]);
    }
  };
}

interface Consulta {
  where(campo: string, operador: '==', valor: unknown): Consulta;
  limit(n: number): Consulta;
  get(): Promise<{ docs: Instantanea[]; size: number }>;
}

function consulta(coleccion: string, filtros: readonly [string, unknown][] = [], maximo: number | null = null): Consulta {
  return {
    where: (campo, _operador, valor) => consulta(coleccion, [...filtros, [campo, valor]], maximo),
    limit: (n) => consulta(coleccion, filtros, n),
    async get() {
      const t = await tablaDe(coleccion);
      const condiciones = filtros.map(([campo], i) => `${columnaDe(t, campo)} = $${i + 2}`);
      const filas = await sql<Datos & { doc_id: string }>(
        `SELECT * FROM ${t.nombre} ${condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''} ORDER BY doc_id LIMIT $1`,
        [maximo, ...filtros.map(([, v]) => v)]);
      const docs = filas.map((f) => instantanea(coleccion, f.doc_id, t, f));
      return { docs, size: docs.length };
    }
  };
}

export const db = {
  collection: (coleccion: string): Consulta => consulta(coleccion),
  /** `ruta` = 'coleccion/id'. */
  doc(ruta: string): Referencia {
    const [coleccion = '', id = ''] = ruta.split('/');
    if (!coleccion || !id) throw new Error(`Ruta de documento no válida: «${ruta}».`);
    return documento(coleccion, id);
  }
};
