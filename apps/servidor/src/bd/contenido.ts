// Lo común a los comandos que cargan contenido completo (semilla, flota, respaldo).
import { COLECCIONES, COLECCION_CONTADORES } from '@pia/datos/admin';
import { serverTimestamp, type OperacionesTransaccion } from '@pia/datos/admin/almacen';
import type pg from 'pg';
import { CATALOGO } from './catalogo';

/** Cuentas, contadores y bitácora no son contenido: ningún comando de carga los borra. */
const NO_ES_CONTENIDO: ReadonlySet<string> = new Set([COLECCIONES.usersRoles, COLECCION_CONTADORES, COLECCIONES.auditLogs]);

/** Colecciones de contenido, paquetes públicos incluidos. */
export const COLECCIONES_CONTENIDO: readonly string[] = [...CATALOGO.keys()].filter((c) => !NO_ES_CONTENIDO.has(c));

function tablaDeContenido(coleccion: string): string {
  const t = CATALOGO.get(coleccion);
  if (!t || NO_ES_CONTENIDO.has(coleccion)) throw new Error(`«${coleccion}» no es una colección de contenido.`);
  return `"${t.tabla}"`;
}

/** Documentos de cada colección pedida que tenga alguno. */
export async function contarContenido(sql: Pick<pg.ClientBase, 'query'>, colecciones: readonly string[]): Promise<Map<string, number>> {
  const total = new Map<string, number>();
  for (const c of colecciones) {
    const { rows } = await sql.query<{ n: number }>(`SELECT count(*)::integer AS n FROM ${tablaDeContenido(c)}`);
    if (rows[0]?.n) total.set(c, rows[0].n);
  }
  return total;
}

/** Vacía las colecciones pedidas; las llaves foráneas se comprueban al confirmar, ya con lo nuevo. */
export async function vaciarContenido(sql: Pick<pg.ClientBase, 'query'>, colecciones: readonly string[]): Promise<void> {
  for (const c of colecciones) await sql.query(`DELETE FROM ${tablaDeContenido(c)}`);
}

/** Documento sin su hora de escritura, como los arman los conversores de @pia/datos (DocPia). */
export interface DocumentoNuevo {
  readonly collection: string;
  readonly id: string;
  readonly data: object;
}

export function escribirDocumentos(t: OperacionesTransaccion, documentos: Iterable<DocumentoNuevo>): void {
  for (const d of documentos) t.escribir(d.collection, d.id, { ...d.data, updatedAt: serverTimestamp() });
}

/** Error de uso o de datos de un comando: se muestra tal cual, sin traza. */
export class ErrorComando extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorComando';
  }
}
