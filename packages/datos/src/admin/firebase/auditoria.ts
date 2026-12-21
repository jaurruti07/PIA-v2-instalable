// Bitácora en la MISMA transacción que el cambio (hallazgo A09-01 de docs/seguridad/owasp-top10.md).
//
// `transaccion(fn, entrada)` corre `fn` dentro de runTransaction con una transacción que anota lo que
// lee y escribe. Al terminar `fn`, si escribió algo, agrega en la misma transacción:
//   1. la entrada de `pia_audit_logs` con `cambios` (antes -> después de cada campo, ../auditoria.ts) y
//      `rutas` (los documentos escritos), y
//   2. el sello `pia_audit_sellos/{uid}` que apunta a esa entrada.
// Las reglas de cada colección exigen, con getAfter(), que el sello del autor se haya escrito en la
// misma operación y que su entrada nombre el documento: sin entrada no hay cambio (ni desde el panel ni
// con el SDK a mano). Si `fn` no escribió nada (sin cambios, conflicto), no se anota nada.
//
// El «antes» sale de lo que la transacción leyó con get(); lo leído fuera de ella se declara con
// conocido(). Un documento que no se leyó ni se declaró cuenta como creado (antes = null).

import {
  doc, runTransaction, serverTimestamp, setDoc,
  type DocumentData, type DocumentReference, type DocumentSnapshot, type Firestore
} from 'firebase/firestore/lite';
import { calcularCambios, difiereDelGuardado, valoresCambiados, type DocumentoCambiado } from '../auditoria';
import { ErrorDatos, MENSAJES } from '../errores';
import { COLECCION_PAQUETES, COLECCION_PUBLICACION_PENDIENTE, COLECCION_SELLOS_BITACORA } from '../constantes';
import { espaciosNormalizados, limpiarTexto, textosCrudos, type EspaciosNormalizados, type TextoCrudo } from '../limpiar-texto';
import { bitacoraADoc } from '../modelo';

type Obj = Record<string, unknown>;

/** Lo que se anota de un cambio (la pantalla y el registro en palabras; ver ../bitacora.ts). */
export interface EntradaAuditoria { action: string; module: string; recordId?: string; details?: string; target?: string }

/** Autor de la entrada: debe coincidir con la cuenta autenticada (las reglas lo comprueban). */
export interface AutorBitacora { uid: string; email: string; role: string }

interface TransaccionAuditada {
  get(ref: DocumentReference): Promise<DocumentSnapshot>;
  set(ref: DocumentReference, data: DocumentData): TransaccionAuditada;
  delete(ref: DocumentReference): TransaccionAuditada;
  /** Datos previos de un documento leído fuera de la transacción (para el antes/después). */
  conocido(ref: DocumentReference, datos: Obj | null): void;
  /** `nuevo` reemplaza a `anterior` (cambio de placa): se anota como un solo registro modificado. */
  reemplaza(nuevo: DocumentReference, anterior: DocumentReference): void;
}

export interface Auditoria {
  transaccion: <R>(fn: (tx: TransaccionAuditada) => Promise<R>, entrada: EntradaAuditoria | ((r: R) => EntradaAuditoria)) => Promise<R>;
  /** Entrada sin cambio de datos (exportación, inicio de sesión, correo de restablecimiento). */
  registrar: (entrada: EntradaAuditoria) => Promise<void>;
  /**
   * Espacios especiales que la última transacción confirmada normalizó en campos editados (se leen una
   * vez: el resultado de la escritura los lleva al aviso). El panel guarda un formulario a la vez.
   */
  tomarNormalizados: () => EspaciosNormalizados[];
  /**
   * Valores de texto TAL COMO LOS ENVIÓ el formulario (antes de la limpieza de la validación), de la
   * escritura en curso: con ellos se cuentan los espacios especiales escritos o pegados (8.ª ronda).
   */
  anotarEntrada: (args: readonly unknown[]) => void;
}


/**
 * Un campo de texto que el formulario solo normalizó (espacios de no separación, espacios al final;
 * limpiarTexto) se escribe EXACTAMENTE como estaba guardado: sin correcciones silenciosas, y «sin
 * cambios» es verdad cuando la persona no tocó nada (R5-B4). Solo campos de primer nivel.
 */
export function conservarSinTocar(guardado: Obj | null, nuevo: DocumentData): DocumentData {
  if (!guardado) return nuevo;
  let out: DocumentData | null = null;
  for (const [k, v] of Object.entries(nuevo)) {
    const g = guardado[k];
    if (typeof v === 'string' && typeof g === 'string' && v !== g && limpiarTexto(g) === v) {
      out ??= { ...nuevo };
      out[k] = g;
    }
  }
  return out ?? nuevo;
}

/**
 * El nombre del registro y el detalle los arma la pantalla con los valores ya limpios («zona 1»), pero
 * un campo sin tocar se escribe como estaba guardado («zona<U+202F>1», conservarSinTocar). Para que la
 * bitácora muestre (y marque) lo que de verdad quedó escrito, el texto limpio se reemplaza por el
 * guardado (8.ª ronda, Luis).
 */
export function conValoresGuardados(e: EntradaAuditoria, escritos: readonly (Obj | null)[]): EntradaAuditoria {
  let { target, details } = e;
  for (const d of escritos) {
    for (const v of Object.values(d ?? {})) {
      if (typeof v !== 'string') continue;
      const limpio = limpiarTexto(v);
      if (limpio === v || limpio.length < 3) continue;
      if (target?.includes(limpio)) target = target.split(limpio).join(v);
      if (details?.includes(limpio)) details = details.split(limpio).join(v);
    }
  }
  return { ...e, ...(target !== undefined ? { target } : {}), ...(details !== undefined ? { details } : {}) };
}

function sinRed(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function crearAuditoria(db: Firestore, autor: () => AutorBitacora): Auditoria {
  let normalizados: EspaciosNormalizados[] = [];
  let crudos: TextoCrudo[] = [];
  return {
    tomarNormalizados() {
      const r = normalizados;
      normalizados = [];
      crudos = [];
      return r;
    },
    anotarEntrada(args) {
      crudos = textosCrudos(args);
    },
    async transaccion(fn, entrada) {
      // Se calcula en cada intento; vale el del intento que se confirma.
      let enEsteIntento: EspaciosNormalizados[] = [];
      normalizados = [];
      const resultado = await runTransaction(db, async (t) => {
        enEsteIntento = [];
        // Sin conexión no se intenta (5.ª ronda): runTransaction reintenta los errores de red hasta 5
        // veces con espera creciente (~8 s); si la conexión volvía en medio, un reintento escribía
        // DESPUÉS de que el panel ya había dicho «no se guardó». Un error lanzado aquí no se reintenta,
        // así que, una vez que el navegador sabe que está sin red, ningún intento posterior escribe.
        if (sinRed()) throw new ErrorDatos('sin-conexion', MENSAJES.sinConexion);
        const antes = new Map<string, Obj | null>();
        const despues = new Map<string, Obj | null>();
        const orden: string[] = [];
        const reemplazos = new Map<string, string>();
        const tocar = (ruta: string) => { if (!orden.includes(ruta)) orden.push(ruta); };
        const tx: TransaccionAuditada = {
          async get(ref) {
            const s = await t.get(ref);
            if (!antes.has(ref.path)) antes.set(ref.path, s.exists() ? s.data() : null);
            return s;
          },
          set(ref, data) {
            data = conservarSinTocar(antes.get(ref.path) ?? null, data);
            if (!ref.path.startsWith(`${COLECCION_PAQUETES}/`)) enEsteIntento.push(...espaciosNormalizados(antes.get(ref.path) ?? null, data, crudos));
            t.set(ref, data);
            tocar(ref.path);
            despues.set(ref.path, data);
            return tx;
          },
          delete(ref) {
            t.delete(ref);
            tocar(ref.path);
            despues.set(ref.path, null);
            return tx;
          },
          conocido(ref, datos) {
            if (!antes.has(ref.path)) antes.set(ref.path, datos);
          },
          reemplaza(nuevo, anterior) {
            reemplazos.set(nuevo.path, anterior.path);
          }
        };
        const r = await fn(tx);
        if (!orden.length) return r;
        const e = conValoresGuardados(typeof entrada === 'function' ? entrada(r) : entrada, orden.map((ruta) => despues.get(ruta) ?? null));
        // El documento principal va primero (las reglas comprueban rutas[0] a fondo y `record_id` es su
        // id): los datos, luego el documento reemplazado (cambio de placa), los paquetes públicos y las
        // marcas de publicación pendiente.
        const sustituidos = new Set(reemplazos.values());
        const rango = (ruta: string) => sustituidos.has(ruta) ? 1
          : ruta.startsWith(`${COLECCION_PAQUETES}/`) ? 2
          : ruta.startsWith(`${COLECCION_PUBLICACION_PENDIENTE}/`) ? 3 : 0;
        orden.sort((x, y) => rango(x) - rango(y));
        // Nada cambió en ningún documento de datos (guardar sin tocar nada): no se escribe y se avisa
        // con un código propio; las reglas también lo rechazarían y el panel mostraría «sin permiso».
        // Los paquetes públicos se regeneran a propósito y no entran en esta comprobación.
        const deDatos = orden.filter((ruta) => !ruta.startsWith(`${COLECCION_PAQUETES}/`) && !ruta.startsWith(`${COLECCION_PUBLICACION_PENDIENTE}/`));
        if (deDatos.length === orden.length && !reemplazos.size &&
          deDatos.every((ruta) => !difiereDelGuardado(antes.get(ruta) ?? null, despues.get(ruta) ?? null))) {
          throw new ErrorDatos('sin-cambios', MENSAJES.sinCambios);
        }
        const docs: DocumentoCambiado[] = orden
          .filter((ruta) => !sustituidos.has(ruta))
          .map((ruta) => {
            const origen = reemplazos.get(ruta);
            return { ruta, antes: (origen ? antes.get(origen) : antes.get(ruta)) ?? null, despues: despues.get(ruta) ?? null };
          });
        // Valores crudos del documento principal con SU estado anterior (las reglas lo comparan con el
        // documento real). En un cambio de placa el documento nuevo se crea: su «antes» es el registro
        // reemplazado, para mostrar qué cambió (las reglas no lo comparan al crear).
        const valoresPrincipal = (ruta: string, d: DocumentoCambiado) => {
          const v = valoresCambiados(antes.get(ruta) ?? null, d.despues);
          return reemplazos.has(ruta) ? { antes: valoresCambiados(d.antes, null).antes, despues: v.despues } : v;
        };
        const a = autor();
        // record_id = id del documento principal (las reglas lo exigen): el nombre en palabras va en target.
        const log = bitacoraADoc({
          uid: a.uid, email: a.email, role: a.role, ...e, target: e.target ?? '', recordId: orden[0]?.split('/')[1] ?? '',
          cambios: calcularCambios(docs), rutas: orden,
          // Valores crudos del documento principal (las reglas los comparan con lo escrito). Un paquete
          // público no se detalla: se deriva de las colecciones.
          ...(docs[0] && !orden[0]?.startsWith(`${COLECCION_PAQUETES}/`) ? { valores: valoresPrincipal(orden[0] ?? '', docs[0]) } : {})
        });
        t.set(doc(db, log.collection, log.id), { ...log.data, updatedAt: serverTimestamp() });
        t.set(doc(db, COLECCION_SELLOS_BITACORA, a.uid), { docId: a.uid, bitacora_doc_id: log.id, updatedAt: serverTimestamp() });
        return r;
      });
      normalizados = enEsteIntento;
      return resultado;
    },

    async registrar(e) {
      const a = autor();
      const log = bitacoraADoc({ uid: a.uid, email: a.email, role: a.role, ...e, target: e.target ?? '' });
      await setDoc(doc(db, log.collection, log.id), { ...log.data, updatedAt: serverTimestamp() });
    }
  };
}
