/**
 * Fila de un solo turno: cada tarea espera a que termine la anterior. Las transacciones cortas que tocan
 * las cuentas pasan por aquí para no chocar entre sí (la base las repetiría, pero solo unas cuantas veces).
 */
export function crearFila(): <T>(tarea: () => Promise<T>) => Promise<T> {
  let ultima: Promise<unknown> = Promise.resolve();
  return (tarea) => {
    const turno = ultima.then(tarea);
    ultima = turno.catch(() => undefined);
    return turno;
  };
}
export type Fila = ReturnType<typeof crearFila>;
