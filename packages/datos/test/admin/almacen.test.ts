// Lo que decide el almacén por sí mismo; las consultas y transacciones reales, en apps/servidor/test/bd.
import { describe, expect, it } from 'vitest';
import {
  Timestamp, collection, doc, documentId, esMarcaServidor, getDoc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp, where,
  type BaseDocumentos, type OperacionesTransaccion
} from '../../src/admin/almacen';

const pedidos: string[] = [];
const operaciones: OperacionesTransaccion = {
  leer: (c, id) => { pedidos.push(`leer ${c}/${id}`); return Promise.resolve(id === 'a' ? { docId: 'a' } : null); },
  escribir: (c, id) => { pedidos.push(`escribir ${c}/${id}`); },
  borrar: (c, id) => { pedidos.push(`borrar ${c}/${id}`); }
};
const db: BaseDocumentos = {
  leer: (c, id) => operaciones.leer(c, id),
  consultar: () => Promise.resolve([{ id: 'a', datos: { docId: 'a' } }]),
  contar: () => Promise.resolve(1),
  escribir: () => Promise.resolve(),
  transaccion: (fn) => fn(operaciones)
};

describe('almacén de documentos', () => {
  it('Timestamp guarda milisegundos enteros y rechaza una fecha no válida', () => {
    expect(Timestamp.fromMillis(1_790_000_000_123.9).toMillis()).toBe(1_790_000_000_123);
    expect(Timestamp.fromDate(new Date('2026-12-22T10:00:00.5Z')).toDate().toISOString()).toBe('2026-12-22T10:00:00.500Z');
    expect(() => Timestamp.fromDate(new Date('x'))).toThrow(RangeError);
  });

  it('solo serverTimestamp() es la marca del servidor: un objeto parecido llegado de fuera no', () => {
    expect(esMarcaServidor(serverTimestamp())).toBe(true);
    expect(esMarcaServidor(JSON.parse(JSON.stringify(serverTimestamp())))).toBe(false);
    expect(esMarcaServidor({ tipo: 'hora-del-servidor' })).toBe(false);
  });

  it('doc() acepta la base o una colección, y rechaza un id vacío o con barra', () => {
    expect(doc(db, 'col', 'x').path).toBe('col/x');
    expect(doc(collection(db, 'col'), 'x')).toEqual(doc(db, 'col', 'x'));
    for (const id of ['', 'a/b']) expect(() => doc(db, 'col', id)).toThrow('Identificador de documento no válido.');
  });

  it('query() acumula restricciones sin cambiar la consulta de origen', () => {
    const base = query(collection(db, 'col'), where('a', '==', 1));
    const pagina = query(base, orderBy(documentId()), limit(5));
    expect(base.restricciones).toHaveLength(1);
    expect(pagina.restricciones.map((r) => r.tipo)).toEqual(['where', 'orderBy', 'limit']);
  });

  it('un documento que no existe da undefined; una consulta da documentos con su referencia', async () => {
    const [si, no] = await Promise.all([getDoc(doc(db, 'col', 'a')), getDoc(doc(db, 'col', 'b'))]);
    expect([si.exists(), si.data(), no.exists(), no.data()]).toEqual([true, { docId: 'a' }, false, undefined]);
    const r = await getDocs(collection(db, 'col'));
    expect([r.size, r.empty, r.docs[0]?.ref.path]).toEqual([1, false, 'col/a']);
  });

  it('en una transacción, leer después de escribir es un error', async () => {
    pedidos.length = 0;
    await runTransaction(db, async (t) => {
      await t.get(doc(db, 'col', 'a'));
      t.set(doc(db, 'col', 'a'), {}).delete(doc(db, 'col', 'b'));
    });
    expect(pedidos).toEqual(['leer col/a', 'escribir col/a', 'borrar col/b']);
    await expect(runTransaction(db, async (t) => { t.delete(doc(db, 'col', 'b')); await t.get(doc(db, 'col', 'a')); }))
      .rejects.toThrow('las lecturas van antes que las escrituras');
  });
});
