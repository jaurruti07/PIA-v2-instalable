// Almacén de documentos del motor del panel (docs/arquitectura-autoalojada.md §3).
//
// Mismos nombres y formas que las funciones de `firebase/firestore/lite` que usaba el motor, para que su
// código cambie solo el origen de la importación y los arreglos de la rama Firebase se traigan con un
// `git merge`. Aquí no hay base de datos: quien la conoce implementa `BaseDocumentos` (el servidor, sobre
// PostgreSQL: apps/servidor/src/bd/documentos.ts).
import { ErrorDatos } from './errores';

export type DocumentData = Record<string, unknown>;

/** Marca de tiempo con precisión de milisegundos (la que guarda la base). */
export class Timestamp {
  readonly #ms: number;

  private constructor(ms: number) {
    this.#ms = ms;
  }

  static fromMillis(ms: number): Timestamp {
    if (!Number.isFinite(ms)) throw new RangeError('Marca de tiempo no válida.');
    return new Timestamp(Math.trunc(ms));
  }

  static fromDate(d: Date): Timestamp {
    return Timestamp.fromMillis(d.getTime());
  }

  toMillis(): number {
    return this.#ms;
  }

  toDate(): Date {
    return new Date(this.#ms);
  }

  /** Para mensajes y comparaciones de pruebas; un documento nunca se guarda con este texto. */
  toJSON(): string {
    return this.toDate().toISOString();
  }
}

/** Valor que la base reemplaza por la hora de la transacción al escribir. */
class MarcaServidor {
  readonly tipo = 'hora-del-servidor';
}
const MARCA_SERVIDOR = Object.freeze(new MarcaServidor());

export function serverTimestamp(): MarcaServidor {
  return MARCA_SERVIDOR;
}

export function esMarcaServidor(v: unknown): boolean {
  return v === MARCA_SERVIDOR;
}

// ---------------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------------

/** Campo que representa el identificador del documento en `where` y `orderBy`. */
const CAMPO_ID = '__name__';

export function documentId(): string {
  return CAMPO_ID;
}

export type OperadorFiltro = '==' | 'in' | '<' | '>=';

export type QueryConstraint =
  | { readonly tipo: 'where'; readonly campo: string; readonly operador: OperadorFiltro; readonly valor: unknown }
  | { readonly tipo: 'orderBy'; readonly campo: string; readonly direccion: 'asc' | 'desc' }
  | { readonly tipo: 'limit'; readonly n: number }
  /** Cursor: un valor por cada `orderBy`, en el mismo orden (puede haber menos valores que órdenes). */
  | { readonly tipo: 'startAt' | 'startAfter' | 'endBefore'; readonly valores: readonly unknown[] };

export interface Consulta {
  readonly db: BaseDocumentos;
  readonly coleccion: string;
  readonly restricciones: readonly QueryConstraint[];
}

export function collection(db: BaseDocumentos, coleccion: string): Consulta {
  return { db, coleccion, restricciones: [] };
}

export function query(c: Consulta, ...restricciones: QueryConstraint[]): Consulta {
  return { ...c, restricciones: [...c.restricciones, ...restricciones] };
}

export function where(campo: string, operador: OperadorFiltro, valor: unknown): QueryConstraint {
  return { tipo: 'where', campo, operador, valor };
}

export function orderBy(campo: string, direccion: 'asc' | 'desc' = 'asc'): QueryConstraint {
  return { tipo: 'orderBy', campo, direccion };
}

export function limit(n: number): QueryConstraint {
  return { tipo: 'limit', n };
}

export function startAt(...valores: unknown[]): QueryConstraint {
  return { tipo: 'startAt', valores };
}

export function startAfter(...valores: unknown[]): QueryConstraint {
  return { tipo: 'startAfter', valores };
}

export function endBefore(...valores: unknown[]): QueryConstraint {
  return { tipo: 'endBefore', valores };
}

// ---------------------------------------------------------------------------
// Documentos
// ---------------------------------------------------------------------------

export interface DocumentReference {
  readonly db: BaseDocumentos;
  readonly coleccion: string;
  readonly id: string;
  /** `coleccion/id`: la ruta que anota la bitácora. */
  readonly path: string;
}

export interface DocumentSnapshot {
  readonly id: string;
  readonly ref: DocumentReference;
  exists(): this is QueryDocumentSnapshot;
  /** `undefined` si el documento no existe. */
  data(): DocumentData | undefined;
}

/** Documento que existe (el resultado de una consulta, o uno leído tras comprobar `exists()`). */
export interface QueryDocumentSnapshot extends DocumentSnapshot {
  data(): DocumentData;
}

export interface QuerySnapshot {
  readonly docs: QueryDocumentSnapshot[];
  readonly size: number;
  readonly empty: boolean;
}

export interface AggregateSnapshot {
  data(): { count: number };
}

/** `doc(db, coleccion, id)` o `doc(collection(db, coleccion), id)`. */
export function doc(db: BaseDocumentos, coleccion: string, id: string): DocumentReference;
export function doc(coleccion: Consulta, id: string): DocumentReference;
export function doc(origen: BaseDocumentos | Consulta, a: string, b?: string): DocumentReference {
  const [db, coleccion, id] = 'coleccion' in origen ? [origen.db, origen.coleccion, a] : [origen, a, b ?? ''];
  // La ruta «coleccion/id» se parte por la barra en la bitácora: un id con barra apuntaría a otro documento.
  if (!id || id.includes('/')) throw new ErrorDatos('validacion', 'Identificador de documento no válido.');
  return { db, coleccion, id, path: `${coleccion}/${id}` };
}

function instantanea(ref: DocumentReference, datos: DocumentData | null): DocumentSnapshot {
  return {
    id: ref.id,
    ref,
    exists(): this is QueryDocumentSnapshot { return datos !== null; },
    data: () => datos ?? undefined
  };
}

export async function getDoc(ref: DocumentReference): Promise<DocumentSnapshot> {
  return instantanea(ref, await ref.db.leer(ref.coleccion, ref.id));
}

export async function getDocs(c: Consulta): Promise<QuerySnapshot> {
  const filas = await c.db.consultar(c);
  const docs = filas.map(({ id, datos }) => instantanea(doc(c.db, c.coleccion, id), datos) as QueryDocumentSnapshot);
  return { docs, size: docs.length, empty: docs.length === 0 };
}

/** Cantidad de documentos de la consulta (con `limit`, a lo sumo ese número). */
export async function getCount(c: Consulta): Promise<AggregateSnapshot> {
  const count = await c.db.contar(c);
  return { data: () => ({ count }) };
}

/** Escribe el documento completo (lo que no venga en `datos` desaparece). */
export async function setDoc(ref: DocumentReference, datos: DocumentData): Promise<void> {
  await ref.db.escribir(ref.coleccion, ref.id, datos);
}

// ---------------------------------------------------------------------------
// Transacciones
// ---------------------------------------------------------------------------

export interface Transaccion {
  get(ref: DocumentReference): Promise<DocumentSnapshot>;
  set(ref: DocumentReference, datos: DocumentData): Transaccion;
  delete(ref: DocumentReference): Transaccion;
}

/**
 * Corre `fn` en una transacción. Las lecturas van antes que las escrituras, que se aplican al terminar
 * `fn`. Si otra transacción se cruzó, la base REPITE `fn`: no debe tener efectos fuera de la transacción.
 * Un error de `fn` deshace todo y no se reintenta.
 */
export function runTransaction<R>(db: BaseDocumentos, fn: (t: Transaccion) => Promise<R>): Promise<R> {
  return db.transaccion((o) => {
    let escribio = false;
    const t: Transaccion = {
      async get(ref) {
        // Como en Firestore: una lectura después de escribir no vería lo escrito; es un error de programación.
        if (escribio) throw new Error('En una transacción, las lecturas van antes que las escrituras.');
        return instantanea(ref, await o.leer(ref.coleccion, ref.id));
      },
      set(ref, datos) {
        escribio = true;
        o.escribir(ref.coleccion, ref.id, datos);
        return t;
      },
      delete(ref) {
        escribio = true;
        o.borrar(ref.coleccion, ref.id);
        return t;
      }
    };
    return fn(t);
  });
}

// ---------------------------------------------------------------------------
// Lo que implementa la base
// ---------------------------------------------------------------------------

export interface BaseDocumentos {
  leer(coleccion: string, id: string): Promise<DocumentData | null>;
  consultar(c: Consulta): Promise<{ id: string; datos: DocumentData }[]>;
  contar(c: Consulta): Promise<number>;
  escribir(coleccion: string, id: string, datos: DocumentData): Promise<void>;
  transaccion<R>(fn: (t: OperacionesTransaccion) => Promise<R>): Promise<R>;
}

export interface OperacionesTransaccion {
  leer(coleccion: string, id: string): Promise<DocumentData | null>;
  /** Se aplica al terminar `fn`, en el orden en que se pidió. */
  escribir(coleccion: string, id: string, datos: DocumentData): void;
  borrar(coleccion: string, id: string): void;
}
