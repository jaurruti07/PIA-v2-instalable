// Respaldo y restauración del emulador de Firestore para las pruebas de integración.
//
// Cada archivo de integración comparte el mismo emulador (y la misma semilla) con los demás y con las
// pruebas de Playwright. Por eso:
//   - el respaldo se toma COMPLETO en beforeAll, antes de que la prueba escriba nada (nunca a mitad de
//     camino: un respaldo tardío guarda el estado sucio de otra prueba y luego lo "restaura");
//   - se respaldan colecciones enteras (no solo los documentos que la prueba cree tocar), porque una
//     publicación puede regenerar paquetes de otros módulos y una prueba que falla a mitad deja
//     documentos que nadie anotó;
//   - restaurar() corre en afterAll, que Vitest ejecuta aunque falle una prueba, y solo escribe lo que
//     cambió (borra lo que sobra y reescribe lo distinto con su updatedAt original).
// Además, vitest.config.ts corre los archivos en serie cuando PIA_PRUEBAS_EMULADOR=1.
import type { Firestore as AdminFirestore, DocumentData, WriteBatch } from 'firebase-admin/firestore';
import type { Auth as AdminAuth } from 'firebase-admin/auth';

/** Forma comparable de un documento (claves ordenadas; Timestamp como texto ISO con nanosegundos). */
function canonico(v: unknown): unknown {
  if (v === null || v === undefined) return null;
  if (Array.isArray(v)) return v.map(canonico);
  if (typeof v === 'object') {
    const o = v as Record<string, unknown> & { toDate?: () => Date; nanoseconds?: number };
    if (typeof o.toDate === 'function') return `ts:${o.toDate().toISOString()}:${String(o.nanoseconds ?? '')}`;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(o).sort()) out[k] = canonico(o[k]);
    return out;
  }
  return v;
}

const igual = (a: unknown, b: unknown) => JSON.stringify(canonico(a)) === JSON.stringify(canonico(b));

export interface RespaldoEmulador {
  /** Respalda colecciones completas (llamar en beforeAll, antes de escribir). */
  colecciones(nombres: readonly string[]): Promise<void>;
  /** Respalda documentos sueltos (ruta `coleccion/id`); null = no existía. */
  documentos(rutas: readonly string[]): Promise<void>;
  /** Deja lo respaldado exactamente como estaba. Devuelve cuántos documentos tuvo que escribir/borrar. */
  restaurar(): Promise<number>;
}

export function crearRespaldo(adb: AdminFirestore): RespaldoEmulador {
  const cols = new Map<string, Map<string, DocumentData>>();
  const docs = new Map<string, DocumentData | null>();

  async function enLotes(ops: ((b: WriteBatch) => void)[]): Promise<void> {
    for (let i = 0; i < ops.length; i += 400) {
      const b = adb.batch();
      for (const op of ops.slice(i, i + 400)) op(b);
      await b.commit();
    }
  }

  return {
    async colecciones(nombres) {
      for (const c of nombres) {
        if (cols.has(c)) continue;
        const snap = await adb.collection(c).get();
        cols.set(c, new Map(snap.docs.map((d) => [d.id, d.data()])));
      }
    },

    async documentos(rutas) {
      for (const r of rutas) {
        if (docs.has(r)) continue;
        const s = await adb.doc(r).get();
        docs.set(r, s.exists ? (s.data() ?? null) : null);
      }
    },

    async restaurar() {
      const ops: ((b: WriteBatch) => void)[] = [];
      for (const [c, antes] of cols) {
        const ahora = await adb.collection(c).get();
        const vistos = new Set<string>();
        for (const d of ahora.docs) {
          vistos.add(d.id);
          const original = antes.get(d.id);
          if (!original) ops.push((b) => b.delete(d.ref));
          else if (!igual(original, d.data())) ops.push((b) => b.set(d.ref, original));
        }
        for (const [id, data] of antes) if (!vistos.has(id)) ops.push((b) => b.set(adb.doc(`${c}/${id}`), data));
      }
      for (const [ruta, original] of docs) {
        const s = await adb.doc(ruta).get();
        if (original === null) {
          if (s.exists) ops.push((b) => b.delete(s.ref));
        } else if (!s.exists || !igual(original, s.data())) {
          ops.push((b) => b.set(s.ref, original));
        }
      }
      await enLotes(ops);
      return ops.length;
    }
  };
}

/** Borra las cuentas desechables: bitácora, rol y usuario de Authentication. Tolera fallos parciales. */
export async function borrarCuentas(adb: AdminFirestore, aauth: AdminAuth, uids: readonly string[]): Promise<void> {
  for (const uid of uids) {
    const logs = await adb.collection('pia_audit_logs').where('user_oid', '==', uid).get();
    for (const d of logs.docs) await d.ref.delete();
    await adb.doc(`pia_users_roles/${uid}`).delete();
    await adb.doc(`pia_audit_sellos/${uid}`).delete();
    await aauth.deleteUser(uid).catch(() => undefined);
  }
}
