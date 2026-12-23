import { bitacoraADoc, rolBitacora, type EntradaBitacoraNueva, type PerfilOperador } from '@pia/datos/admin';
import { serverTimestamp, type OperacionesTransaccion } from '@pia/datos/admin/almacen';

/** Quién firma la entrada: la cuenta con sesión, o el comando de administración. */
export type Autor = Pick<EntradaBitacoraNueva, 'uid' | 'email' | 'role'>;

export const firma = (p: PerfilOperador): Autor => ({ uid: p.uid, email: p.email, role: rolBitacora(p) });

/** Entrada de bitácora que se confirma junto con el resto de la transacción (o no queda ninguna de las dos). */
export function anotar(
  t: OperacionesTransaccion, autor: Autor,
  entrada: Pick<EntradaBitacoraNueva, 'action' | 'module' | 'target' | 'recordId' | 'details'>
): void {
  const d = bitacoraADoc({ ...autor, ...entrada });
  t.escribir(d.collection, d.id, { ...d.data, updatedAt: serverTimestamp() });
}
