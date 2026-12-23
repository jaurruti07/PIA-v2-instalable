// Almacén de documentos del motor sobre PostgreSQL (docs/arquitectura-autoalojada.md §3).
//
// Cada documento es una fila de la tabla de su colección (catalogo.ts). Garantías:
// - Lo leído es igual a lo escrito: lo que la base no puede guardar tal cual (undefined, null en un campo,
//   un campo desconocido, un texto con medio carácter…) se rechaza; nunca se corrige en silencio.
// - Los nombres de tabla y de columna salen solo del catálogo; todo valor va como parámetro.
// - Las transacciones son SERIALIZABLE y se repiten si otra se cruzó.
import { setTimeout as esperar } from 'node:timers/promises';
import { ErrorDatos, MENSAJES } from '@pia/datos/admin';
import {
  Timestamp, documentId, esMarcaServidor,
  type BaseDocumentos, type Consulta, type DocumentData, type OperacionesTransaccion
} from '@pia/datos/admin/almacen';
import type pg from 'pg';
import { CATALOGO, type Campo, type Tabla } from './catalogo';
import { errorDeBase, esConflictoReintentable } from './conexion';

const INTENTOS_TRANSACCION = 5;
/** Espera máxima antes del primer reintento, en ms (crece con cada intento; al azar para no volver a chocar). */
const ESPERA_REINTENTO_MS = 25;

/** Hora de la transacción con la precisión de las columnas: la misma en todas sus escrituras. */
export const AHORA_SQL = "date_trunc('milliseconds', now())";

interface Sentencia {
  texto: string;
  valores: unknown[];
}

function tablaDe(coleccion: string): Tabla {
  const t = CATALOGO.get(coleccion);
  if (!t) throw new Error(`La colección «${coleccion}» no está en el catálogo.`);
  return t;
}

const ID: Campo = { columna: 'doc_id', tipo: 'texto', opcional: false };

function campoDe(t: Tabla, nombre: string): Campo {
  if (nombre === documentId()) return ID;
  const campo = Object.hasOwn(t.campos, nombre) ? t.campos[nombre] : undefined;
  if (!campo) throw new Error(`El campo «${nombre}» no está en el catálogo de ${t.tabla}.`);
  return campo;
}

const columna = (c: Campo) => `"${c.columna}"`;
/** Para ordenar y comparar: los textos por bytes, sin importar la configuración regional del servidor. */
const ordenable = (c: Campo) => (c.tipo === 'texto' ? `${columna(c)} COLLATE "C"` : columna(c));

// ---------------------------------------------------------------------------
// Valores
// ---------------------------------------------------------------------------

/** Medio par sustituto: no existe en UTF-8 y se guardaría como «�». */
const MEDIO_CARACTER = /\p{Surrogate}/u;

/** true si el valor sobrevive igual a JSON (sin undefined, fechas, NaN ni objetos con clase). */
function esJsonExacto(v: unknown): boolean {
  if (v === null || typeof v === 'boolean') return true;
  if (typeof v === 'string') return !MEDIO_CARACTER.test(v);
  if (typeof v === 'number') return Number.isFinite(v);
  if (typeof v !== 'object') return false;
  if (Array.isArray(v)) return v.every(esJsonExacto);
  const prototipo: unknown = Object.getPrototypeOf(v);
  return (prototipo === Object.prototype || prototipo === null) &&
    Object.entries(v).every(([k, x]) => !MEDIO_CARACTER.test(k) && esJsonExacto(x));
}

/** jsonb no conserva el orden de las claves: se entregan ordenadas por nombre, como las daba Firestore. */
function conClavesOrdenadas(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(conClavesOrdenadas);
  if (typeof v !== 'object' || v === null) return v;
  return Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, conClavesOrdenadas(x)]));
}

/** Valor listo para ir como parámetro; undefined si no es del tipo del campo. */
function aParametro(c: Campo, v: unknown): unknown {
  switch (c.tipo) {
    case 'texto': return typeof v === 'string' && !MEDIO_CARACTER.test(v) ? v : undefined;
    case 'entero': return Number.isSafeInteger(v) ? v : undefined;
    case 'decimal': return Number.isFinite(v) ? v : undefined;
    case 'booleano': return typeof v === 'boolean' ? v : undefined;
    case 'json': return typeof v === 'object' && v !== null && esJsonExacto(v) ? JSON.stringify(v) : undefined;
    case 'momento': return v instanceof Timestamp ? v.toDate().toISOString() : undefined;
  }
}

function deFila(c: Campo, v: unknown): unknown {
  if (c.tipo === 'momento') return Timestamp.fromDate(v as Date);
  return c.tipo === 'json' ? conClavesOrdenadas(v) : v;
}

const invalido = (nombre: string, motivo: string) =>
  new ErrorDatos('validacion', `No se guardó nada: ${motivo} «${nombre}».`);

// ---------------------------------------------------------------------------
// Sentencias
// ---------------------------------------------------------------------------

const seleccion = (t: Tabla) => Object.values(t.campos).map(columna).join(', ');

function aDocumento(t: Tabla, fila: Record<string, unknown>): DocumentData {
  const datos: DocumentData = {};
  for (const [nombre, c] of Object.entries(t.campos)) {
    const v = fila[c.columna];
    if (v !== null) datos[nombre] = deFila(c, v);
  }
  return datos;
}

function sentenciaEscribir(coleccion: string, id: string, datos: DocumentData): Sentencia {
  const t = tablaDe(coleccion);
  for (const k of Object.keys(datos)) if (!Object.hasOwn(t.campos, k)) throw invalido(k, 'no existe el dato');
  if (datos.docId !== id) throw invalido('docId', 'el identificador no coincide con el del registro');
  const valores: unknown[] = [];
  const expresiones = Object.entries(t.campos).map(([nombre, c]) => {
    if (!Object.hasOwn(datos, nombre)) {
      if (!c.opcional) throw invalido(nombre, 'falta el dato');
      return 'NULL';
    }
    const v = datos[nombre];
    if (c.tipo === 'momento' && esMarcaServidor(v)) return AHORA_SQL;
    const p = aParametro(c, v);
    if (p === undefined) throw invalido(nombre, 'no es válido el dato');
    valores.push(p);
    return `$${valores.length}`;
  });
  const cambios = Object.values(t.campos).filter((c) => c.columna !== ID.columna).map((c) => `${columna(c)} = EXCLUDED.${columna(c)}`);
  // Actualizar la fila en vez de borrarla y crearla: borrarla arrastraría lo que cuelga de ella.
  const siExiste = t.soloAgregar ? '' : ` ON CONFLICT (${columna(ID)}) DO UPDATE SET ${cambios.join(', ')}`;
  return { texto: `INSERT INTO "${t.tabla}" (${seleccion(t)}) VALUES (${expresiones.join(', ')})${siExiste}`, valores };
}

function sentenciaBorrar(coleccion: string, id: string): Sentencia {
  return { texto: `DELETE FROM "${tablaDe(coleccion).tabla}" WHERE ${columna(ID)} = $1`, valores: [id] };
}

function sentenciaLeer(coleccion: string, id: string): Sentencia {
  const t = tablaDe(coleccion);
  return { texto: `SELECT ${seleccion(t)} FROM "${t.tabla}" WHERE ${columna(ID)} = $1`, valores: [id] };
}

/** `FROM … WHERE … ORDER BY … LIMIT …` de una consulta, con la semántica de Firestore. */
function clausulas(c: Consulta): Sentencia & { tabla: Tabla } {
  const t = tablaDe(c.coleccion);
  const valores: unknown[] = [];
  const parametro = (nombre: string, campo: Campo, v: unknown) => {
    const p = campo.tipo === 'json' ? undefined : aParametro(campo, v);
    if (p === undefined) throw new ErrorDatos('validacion', `El valor del filtro «${nombre}» no es válido.`);
    return valores.push(p);
  };
  const condiciones: string[] = [];
  const orden: { nombre: string; campo: Campo; descendente: boolean }[] = [];
  let desigualdad: string | null = null;
  let limite = '';

  for (const r of c.restricciones) {
    if (r.tipo === 'where') {
      const campo = campoDe(t, r.campo);
      if (r.operador === 'in') {
        if (!Array.isArray(r.valor)) throw new ErrorDatos('validacion', `El valor del filtro «${r.campo}» no es válido.`);
        const lista = r.valor.map((v) => `$${parametro(r.campo, campo, v)}`);
        condiciones.push(lista.length ? `${columna(campo)} IN (${lista.join(', ')})` : 'false');
      } else if (r.operador === '==') {
        condiciones.push(`${columna(campo)} = $${parametro(r.campo, campo, r.valor)}`);
      } else {
        desigualdad = r.campo;
        condiciones.push(`${ordenable(campo)} ${r.operador} $${parametro(r.campo, campo, r.valor)}`);
      }
    } else if (r.tipo === 'orderBy') {
      orden.push({ nombre: r.campo, campo: campoDe(t, r.campo), descendente: r.direccion === 'desc' });
    } else if (r.tipo === 'limit') {
      // Puede venir del navegador.
      if (!Number.isSafeInteger(r.n) || r.n < 0) throw new ErrorDatos('validacion', 'El número de registros pedido no es válido.');
      limite = ` LIMIT ${r.n}`;
    }
  }

  // Orden implícito: el campo de la desigualdad si no se pidió otro y, para desempatar, el identificador.
  if (!orden.length && desigualdad !== null) orden.push({ nombre: desigualdad, campo: campoDe(t, desigualdad), descendente: false });
  const descendente = orden.at(-1)?.descendente ?? false;
  if (!orden.some((o) => o.campo.columna === ID.columna)) orden.push({ nombre: documentId(), campo: ID, descendente });
  if (orden.some((o) => o.descendente !== descendente)) throw new Error('Los órdenes de una consulta deben ir en la misma dirección.');
  // Un documento sin el campo por el que se ordena no sale en la consulta.
  for (const o of orden) if (o.campo.opcional) condiciones.push(`${columna(o.campo)} IS NOT NULL`);

  for (const r of c.restricciones) {
    if (r.tipo !== 'startAt' && r.tipo !== 'startAfter' && r.tipo !== 'endBefore') continue;
    const usados = orden.slice(0, r.valores.length);
    if (!usados.length || usados.length < r.valores.length) throw new Error('El cursor no corresponde al orden de la consulta.');
    const hacia = (r.tipo === 'endBefore') === descendente ? '>' : '<';
    const izquierda = usados.map((o) => ordenable(o.campo)).join(', ');
    const derecha = usados.map((o, i) => `$${parametro(o.nombre, o.campo, r.valores[i])}`).join(', ');
    condiciones.push(`(${izquierda}) ${hacia}${r.tipo === 'startAt' ? '=' : ''} (${derecha})`);
  }

  const donde = condiciones.length ? ` WHERE ${condiciones.join(' AND ')}` : '';
  const ordenSql = orden.map((o) => `${ordenable(o.campo)}${o.descendente ? ' DESC' : ''}`).join(', ');
  return { tabla: t, texto: `FROM "${t.tabla}"${donde} ORDER BY ${ordenSql}${limite}`, valores };
}

// ---------------------------------------------------------------------------
// Transacciones
// ---------------------------------------------------------------------------

type FilaBase = Record<string, unknown>;

async function leerCon(sql: Pick<pg.ClientBase, 'query'>, coleccion: string, id: string): Promise<DocumentData | null> {
  const s = sentenciaLeer(coleccion, id);
  const { rows } = await sql.query<FilaBase>(s.texto, s.valores);
  return rows[0] ? aDocumento(tablaDe(coleccion), rows[0]) : null;
}

/** Todos los documentos de una colección, por identificador: para las cargas completas, no para el panel. */
export async function leerColeccion(sql: Pick<pg.ClientBase, 'query'>, coleccion: string): Promise<DocumentData[]> {
  const t = tablaDe(coleccion);
  const { rows } = await sql.query<FilaBase>(`SELECT ${seleccion(t)} FROM "${t.tabla}" ORDER BY ${ordenable(ID)}`);
  return rows.map((f) => aDocumento(t, f));
}

async function confirmar(cliente: pg.ClientBase): Promise<void> {
  let orden: string;
  try {
    orden = (await cliente.query('COMMIT')).command;
  } catch (err) {
    const e = errorDeBase(err);
    // La conexión se cayó al confirmar: no hay forma de saber si la base alcanzó a guardar.
    if (e instanceof ErrorDatos && e.codigo === 'sin-conexion') {
      const incierto = new ErrorDatos('sin-conexion', MENSAJES.sinRespuesta);
      incierto.cause = err;
      throw incierto;
    }
    throw err;
  }
  // Tras un error que `fn` se tragó, PostgreSQL responde a COMMIT con ROLLBACK, sin error.
  if (orden !== 'COMMIT') throw new Error('La base deshizo la transacción por un error anterior que no se atendió.');
}

async function intentar<R>(pool: pg.Pool, fn: (t: OperacionesTransaccion, sql: pg.ClientBase) => Promise<R>): Promise<R> {
  const cliente = await pool.connect();
  const escrituras: Sentencia[] = [];
  // Una lectura a la vez: el motor pide varias con Promise.all y una conexión atiende una consulta.
  let cola: Promise<unknown> = Promise.resolve();
  const operaciones: OperacionesTransaccion = {
    leer(coleccion, id) {
      const lectura = cola.then(() => leerCon(cliente, coleccion, id));
      cola = lectura.catch(() => undefined);
      return lectura;
    },
    escribir(coleccion, id, datos) { escrituras.push(sentenciaEscribir(coleccion, id, datos)); },
    borrar(coleccion, id) { escrituras.push(sentenciaBorrar(coleccion, id)); }
  };
  let rota = false;
  try {
    await cliente.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
    const resultado = await fn(operaciones, cliente);
    await cola;
    for (const s of escrituras) await cliente.query(s.texto, s.valores);
    await confirmar(cliente);
    return resultado;
  } catch (err) {
    await cola;
    // Si ni siquiera se puede deshacer, la conexión no sirve: se cierra y la base deshace por su cuenta.
    await cliente.query('ROLLBACK').catch(() => { rota = true; });
    throw err;
  } finally {
    cliente.release(rota);
  }
}

/** El choque puede llegar envuelto por quien usa la transacción (ErrorDatos con `cause`). */
const seCruzo = (err: unknown) => esConflictoReintentable(err) || (err instanceof Error && esConflictoReintentable(err.cause));

/**
 * Transacción que además de documentos usa SQL propio (cuentas, sesiones, visitas) sobre `sql`. Lo que se
 * pide a `sql` corre en el momento; las escrituras de documentos, al terminar `fn`, en el orden en que se
 * pidieron. Si otra transacción se cruzó, `fn` se REPITE: sin efectos fuera de la base. Un error de `fn`
 * deshace todo y no se reintenta.
 */
export async function transaccionConSql<R>(
  pool: pg.Pool, fn: (t: OperacionesTransaccion, sql: pg.ClientBase) => Promise<R>
): Promise<R> {
  for (let intento = 1; ; intento += 1) {
    try {
      return await intentar(pool, fn);
    } catch (err) {
      if (intento === INTENTOS_TRANSACCION || !seCruzo(err)) throw errorDeBase(err);
      await esperar(Math.random() * ESPERA_REINTENTO_MS * 2 ** (intento - 1));
    }
  }
}

// ---------------------------------------------------------------------------
// Almacén
// ---------------------------------------------------------------------------

export function crearBaseDocumentos(pool: pg.Pool): BaseDocumentos {
  const conErrores = async <R>(op: () => Promise<R>): Promise<R> => {
    try { return await op(); } catch (err) { throw errorDeBase(err); }
  };
  const transaccion = <R>(fn: (t: OperacionesTransaccion) => Promise<R>) => transaccionConSql(pool, fn);
  return {
    leer: (coleccion, id) => conErrores(() => leerCon(pool, coleccion, id)),
    consultar: (c) => conErrores(async () => {
      const { tabla, texto, valores } = clausulas(c);
      const { rows } = await pool.query<FilaBase>(`SELECT ${seleccion(tabla)} ${texto}`, valores);
      return rows.map((f) => ({ id: String(f[ID.columna]), datos: aDocumento(tabla, f) }));
    }),
    contar: (c) => conErrores(async () => {
      const { texto, valores } = clausulas(c);
      const { rows } = await pool.query<{ total: number }>(`SELECT count(*)::integer AS total FROM (SELECT 1 ${texto}) AS t`, valores);
      return rows[0]?.total ?? 0;
    }),
    // También en transacción serializable: una escritura suelta debe chocar con quien leyó ese documento.
    escribir: (coleccion, id, datos) => transaccion((t) => {
      t.escribir(coleccion, id, datos);
      return Promise.resolve();
    }),
    transaccion
  };
}
