// AdminData de la rama Firebase para Directorio de Acceso, Canales por la Integridad y la
// configuración de la página de Canales (módulos `directorio` y `canales`).
//
// Port de admin/js/api-local/handlers/modules.js (specs `directorio` y `canales`) y de
// handlers/canales-config.js, con dos diferencias deliberadas (iguales a vehículos/instituciones):
// - Concurrencia por registro: cada lectura trae `version`; la escritura va en una transacción que
//   relee el documento padre y rechaza con 'conflicto' si cambió (el heredado usaba el hash de todo
//   el módulo, así que cualquier cambio de otro registro también bloqueaba).
// - Solo se escriben los documentos del registro tocado (el heredado comparaba el módulo completo).
//
// ./datos.ts crea el contexto (sesión, bitácora, publicación) y mezcla estas operaciones en AdminData.

import {
  doc, getDoc, runTransaction, serverTimestamp, Timestamp, where, writeBatch,
  type DocumentData, type Firestore, type QueryConstraint
} from 'firebase/firestore/lite';
import type { BundleKey } from '../../tipos';
import type { AdminData, ResultadoEscritura } from '../admin-data';
import {
  canalADoc, canalDocId, canalValidadoARegistro, configCanalesADocs, docARegistroCanal,
  docsACanales, docsAConfigCanales, DOC_CONFIG_CANALES, validarCanal,
  type CambioConfigCanales, type ConfigCanalesAdmin, type EntradaCanal, type RegistroCanalAdmin
} from '../canales';
import { COLECCIONES, type ClaveModulo } from '../constantes';
import { agruparPor, porNumero } from '../directorio-canales-comun';
import {
  directorioDocId, docARegistroDirectorio, docsADirectorio, fechaActualizacionDirectorio, registroDirectorioADocs,
  validarDirectorio, type EntradaDirectorio, type RegistroDirectorio, type RegistroDirectorioAdmin
} from '../directorio';
import { ErrorDatos, MENSAJES } from '../errores';
import { paqueteADoc, type DocPia } from '../modelo';
import type { PerfilOperador } from '../permisos';
import { jsonEstable, versionDe } from '../utilidades';

type Obj = Record<string, unknown>;

/** Entrada de bitácora (misma forma que bitacora() de ./datos.ts). */
export interface EntradaBitacoraModulo { action: string; module: string; recordId?: string; details?: string; target?: string }

/** Lo que ./datos.ts comparte con este módulo (mismas funciones internas que usan vehículos). */
export interface ContextoModulos {
  db: Firestore;
  exigirModulo(claves: ClaveModulo | readonly ClaveModulo[]): PerfilOperador;
  protegido<T>(fn: () => Promise<T>): Promise<T>;
  listarTodo(nombre: string, ...filtros: QueryConstraint[]): Promise<Obj[]>;
  escribirDoc(d: DocPia): Promise<void>;
  regenerar(claves: readonly BundleKey[], regenerador: (k: BundleKey) => Promise<void>): Promise<BundleKey[]>;
  terminar<T>(valor: T, publicar: () => Promise<BundleKey[]>, entrada: EntradaBitacoraModulo): Promise<ResultadoEscritura<T>>;
  firma(p: PerfilOperador): string;
  correoCuenta(): string;
}

export type OperacionesDirectorioCanales = Pick<AdminData,
  'listarDirectorio' | 'crearRegistroDirectorio' | 'actualizarRegistroDirectorio' | 'eliminarRegistroDirectorio' |
  'listarCanales' | 'crearCanal' | 'actualizarCanal' | 'eliminarCanal' | 'leerConfigCanales' | 'cambiarConfigCanales'>;

/** Intentos al crear con el siguiente id libre (otro operador pudo tomar el mismo id a la vez). */
const INTENTOS_ID = 5;

function marca(data: DocumentData | undefined): string {
  const t = data?.updatedAt as unknown;
  return t instanceof Timestamp ? String(t.toMillis()) : '';
}

/** Versión de un documento simple (canales): huella de sus campos + updatedAt. */
function versionDatos(data: Obj): string {
  return versionDe(data, marca(data));
}

function ahora(): string {
  return new Date().toISOString();
}

function siguienteId(docs: readonly Obj[]): number {
  return docs.reduce((max, d) => Math.max(max, Number(d.id) || 0), 0) + 1;
}

/** Regeneradores de los paquetes de estos módulos (para publicar() / republicarTodo()). */
export function regeneradoresDirectorioCanales(ctx: Pick<ContextoModulos, 'listarTodo' | 'escribirDoc'>): Partial<Record<BundleKey, () => Promise<void>>> {
  return {
    directorio: async () => {
      const [padres, enlaces] = await Promise.all([ctx.listarTodo(COLECCIONES.directorio), ctx.listarTodo(COLECCIONES.directorioEnlaces)]);
      await ctx.escribirDoc(paqueteADoc('directorio', docsADirectorio(padres, enlaces)) as unknown as DocPia);
    },
    canales: async () => {
      await ctx.escribirDoc(paqueteADoc('canales', docsACanales(await ctx.listarTodo(COLECCIONES.canales))) as unknown as DocPia);
    },
    canales_settings: async () => {
      await ctx.escribirDoc(paqueteADoc('canales_settings', docsAConfigCanales(await ctx.listarTodo(COLECCIONES.canalesConfig))) as unknown as DocPia);
    }
  };
}

export function crearOperacionesDirectorioCanales(ctx: ContextoModulos): OperacionesDirectorioCanales {
  const { db } = ctx;
  const regeneradores = regeneradoresDirectorioCanales(ctx);
  const publicarClave = (clave: BundleKey) => {
    const r = regeneradores[clave];
    if (!r) throw new Error(`Paquete sin regenerador: ${clave}`);
    return r();
  };
  const publicar = (clave: BundleKey) => () => ctx.regenerar([clave], publicarClave);

  // --- directorio --------------------------------------------------------------

  function aDirectorioAdmin(padre: Obj, enlaces: readonly Obj[]): RegistroDirectorioAdmin {
    const json = docARegistroDirectorio(padre, enlaces);
    return { ...json, docId: String(padre.docId), version: versionDe(json, marca(padre)) };
  }

  async function leerDirectorio(id: number): Promise<{ docId: string; padre: Obj; enlaces: Obj[]; valor: RegistroDirectorioAdmin }> {
    const docId = directorioDocId(id);
    const [snap, enlaces] = await Promise.all([
      getDoc(doc(db, COLECCIONES.directorio, docId)),
      ctx.listarTodo(COLECCIONES.directorioEnlaces, where('fk_directorio_doc_id', '==', docId))
    ]);
    if (!snap.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
    const padre = { ...snap.data(), docId };
    return { docId, padre, enlaces, valor: aDirectorioAdmin(padre, enlaces) };
  }

  function idValido(id: number): number {
    if (!Number.isInteger(id) || id < 0 || id > 1000000) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
    return id;
  }

  // --- canales -----------------------------------------------------------------

  function aCanalAdmin(data: Obj, docId: string): RegistroCanalAdmin {
    return { ...docARegistroCanal(data), docId, version: versionDatos({ ...data, docId: data.docId ?? docId }) };
  }

  async function leerCanal(id: number): Promise<RegistroCanalAdmin> {
    const docId = canalDocId(id);
    const snap = await getDoc(doc(db, COLECCIONES.canales, docId));
    if (!snap.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
    return aCanalAdmin(snap.data(), docId);
  }

  async function leerConfig(): Promise<ConfigCanalesAdmin> {
    const c = docsAConfigCanales(await ctx.listarTodo(COLECCIONES.canalesConfig));
    return { showProtocolos: c.showProtocolos, showDashboardCnc: c.showDashboardCnc, actualizado: c.updatedAt };
  }

  /** Crea el documento con el siguiente id libre (transacción: si otro lo tomó, prueba el siguiente). */
  async function crearConIdLibre(coleccion: string, docIdDe: (id: number) => string, armar: (id: number) => Obj): Promise<number> {
    let id = siguienteId(await ctx.listarTodo(coleccion));
    for (let intento = 0; intento < INTENTOS_ID; intento++, id++) {
      const ref = doc(db, coleccion, docIdDe(id));
      const libre = await runTransaction(db, async (tx) => {
        if ((await tx.get(ref)).exists()) return false;
        tx.set(ref, { ...armar(id), updatedAt: serverTimestamp() });
        return true;
      });
      if (libre) return id;
    }
    throw new ErrorDatos('conflicto', 'Otros operadores están creando registros al mismo tiempo. Intente de nuevo.');
  }

  return {
    // =========================================================================
    // DIRECTORIO DE ACCESO
    // =========================================================================

    listarDirectorio: () => ctx.protegido(async () => {
      ctx.exigirModulo('directorio');
      const [padres, enlaces] = await Promise.all([ctx.listarTodo(COLECCIONES.directorio), ctx.listarTodo(COLECCIONES.directorioEnlaces)]);
      const porPadre = agruparPor(enlaces, 'fk_directorio_doc_id');
      return [...padres].sort(porNumero('id')).map((p) => aDirectorioAdmin(p, porPadre.get(p.docId) ?? []));
    }),

    crearRegistroDirectorio: (entrada: EntradaDirectorio) => ctx.protegido(async () => {
      const p = ctx.exigirModulo('directorio');
      const v = validarDirectorio(entrada);
      const registro = (id: number): RegistroDirectorio => ({ id, ...v, latitud: 0, longitud: 0, ultima_actualizacion: fechaActualizacionDirectorio() });
      // Fase 1: el documento padre (las reglas de los enlaces verifican con exists() que ya exista).
      const id = await crearConIdLibre(COLECCIONES.directorio, (n) => directorioDocId(n), (n) => registroDirectorioADocs(registro(n))[0].data as unknown as Obj);
      // Fase 2: los enlaces.
      const [, ...enlaces] = registroDirectorioADocs(registro(id));
      if (enlaces.length) {
        try {
          const lote = writeBatch(db);
          for (const e of enlaces) lote.set(doc(db, e.collection, e.id), { ...e.data, updatedAt: serverTimestamp() });
          await lote.commit();
        } catch {
          await ctx.regenerar(['directorio'], publicarClave);
          throw new ErrorDatos('interno', `Se creó el registro #${id} (${v.nombre_institucion}), pero no se pudieron guardar sus enlaces. Edítelo para agregarlos de nuevo.`);
        }
      }
      const { valor } = await leerDirectorio(id);
      return ctx.terminar(valor, publicar('directorio'), {
        action: 'CREACIÓN', module: 'directorio', recordId: String(id),
        details: `Registro ID ${id} creado en FIREBASE por ${ctx.firma(p)}`
      });
    }),

    actualizarRegistroDirectorio: (id, entrada, version) => ctx.protegido(async () => {
      const p = ctx.exigirModulo('directorio');
      const v = validarDirectorio(entrada);
      const actual = await leerDirectorio(idValido(id));
      if (actual.valor.version !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
      const [padre, ...enlaces] = registroDirectorioADocs({
        id, ...v, latitud: actual.valor.latitud, longitud: actual.valor.longitud, ultima_actualizacion: fechaActualizacionDirectorio()
      });
      const deseados = new Map(enlaces.map((e) => [e.id, e]));
      const marcaLeida = marca(actual.padre);
      await runTransaction(db, async (tx) => {
        // El padre se reescribe siempre: su updatedAt es la marca de concurrencia del registro y sus enlaces.
        const ref = doc(db, COLECCIONES.directorio, actual.docId);
        const vigente = await tx.get(ref);
        if (!vigente.exists() || marca(vigente.data()) !== marcaLeida) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        tx.set(ref, { ...padre.data, updatedAt: serverTimestamp() });
        for (const e of actual.enlaces) {
          const enlaceId = String(e.docId);
          const deseado = deseados.get(enlaceId);
          if (!deseado) tx.delete(doc(db, COLECCIONES.directorioEnlaces, enlaceId));
          else if (jsonEstable(deseado.data) === jsonEstable(e)) deseados.delete(enlaceId);
        }
        for (const e of deseados.values()) tx.set(doc(db, e.collection, e.id), { ...e.data, updatedAt: serverTimestamp() });
      });
      const { valor } = await leerDirectorio(id);
      return ctx.terminar(valor, publicar('directorio'), {
        action: 'ACTUALIZACIÓN', module: 'directorio', recordId: String(id),
        details: `Registro ID ${id} actualizado en FIREBASE por ${ctx.firma(p)}`
      });
    }),

    eliminarRegistroDirectorio: (id, version) => ctx.protegido(async () => {
      const p = ctx.exigirModulo('directorio');
      const actual = await leerDirectorio(idValido(id));
      if (actual.valor.version !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
      const marcaLeida = marca(actual.padre);
      await runTransaction(db, async (tx) => {
        const ref = doc(db, COLECCIONES.directorio, actual.docId);
        const vigente = await tx.get(ref);
        if (!vigente.exists() || marca(vigente.data()) !== marcaLeida) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        for (const e of actual.enlaces) tx.delete(doc(db, COLECCIONES.directorioEnlaces, String(e.docId)));
        tx.delete(ref);
      });
      return ctx.terminar(null, publicar('directorio'), {
        action: 'ELIMINACIÓN', module: 'directorio', recordId: String(id),
        details: `Registro ID ${id} eliminado en FIREBASE por ${ctx.firma(p)}`
      });
    }),

    // =========================================================================
    // CANALES POR LA INTEGRIDAD
    // =========================================================================

    listarCanales: () => ctx.protegido(async () => {
      ctx.exigirModulo('canales');
      const docs = await ctx.listarTodo(COLECCIONES.canales);
      return [...docs].sort(porNumero('id')).map((d) => aCanalAdmin(d, String(d.docId)));
    }),

    crearCanal: (entrada: EntradaCanal) => ctx.protegido(async () => {
      const p = ctx.exigirModulo('canales');
      const v = validarCanal(entrada);
      const id = await crearConIdLibre(COLECCIONES.canales, (n) => canalDocId(n), (n) => canalADoc(canalValidadoARegistro(n, v)).data as unknown as Obj);
      const valor = await leerCanal(id);
      return ctx.terminar(valor, publicar('canales'), {
        action: 'CREACIÓN', module: 'canales', recordId: String(id),
        details: `Registro ID ${id} creado en FIREBASE por ${ctx.firma(p)}`
      });
    }),

    actualizarCanal: (id, entrada, version) => ctx.protegido(async () => {
      const p = ctx.exigirModulo('canales');
      const docId = canalDocId(idValido(id));
      const v = validarCanal(entrada);
      const d = canalADoc(canalValidadoARegistro(id, v));
      const ref = doc(db, COLECCIONES.canales, docId);
      await runTransaction(db, async (tx) => {
        const actual = await tx.get(ref);
        if (!actual.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
        if (aCanalAdmin(actual.data(), docId).version !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        tx.set(ref, { ...d.data, updatedAt: serverTimestamp() });
      });
      const valor = await leerCanal(id);
      return ctx.terminar(valor, publicar('canales'), {
        action: 'ACTUALIZACIÓN', module: 'canales', recordId: String(id),
        details: `Registro ID ${id} actualizado en FIREBASE por ${ctx.firma(p)}`
      });
    }),

    eliminarCanal: (id, version) => ctx.protegido(async () => {
      const p = ctx.exigirModulo('canales');
      const docId = canalDocId(idValido(id));
      const ref = doc(db, COLECCIONES.canales, docId);
      await runTransaction(db, async (tx) => {
        const actual = await tx.get(ref);
        if (!actual.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
        if (aCanalAdmin(actual.data(), docId).version !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        tx.delete(ref);
      });
      return ctx.terminar(null, publicar('canales'), {
        action: 'ELIMINACIÓN', module: 'canales', recordId: String(id),
        details: `Registro ID ${id} eliminado en FIREBASE por ${ctx.firma(p)}`
      });
    }),

    // --- configuración de la página -------------------------------------------

    leerConfigCanales: () => ctx.protegido(async () => {
      ctx.exigirModulo('canales');
      return leerConfig();
    }),

    cambiarConfigCanales: (cambio: CambioConfigCanales) => ctx.protegido(async () => {
      ctx.exigirModulo('canales');
      const tieneProt = cambio.showProtocolos !== undefined;
      const tieneDash = cambio.showDashboardCnc !== undefined;
      if (!tieneProt && !tieneDash) throw new ErrorDatos('validacion', 'Debe indicar al menos una opción de configuración.');
      if ((tieneProt && typeof cambio.showProtocolos !== 'boolean') || (tieneDash && typeof cambio.showDashboardCnc !== 'boolean')) {
        throw new ErrorDatos('validacion', 'El valor de cada opción debe ser verdadero o falso.');
      }
      // Cada interruptor cambia solo su bandera y conserva la otra tal como está guardada (sin versión,
      // igual que el heredado): la transacción relee el documento para no pisar un cambio simultáneo.
      const ref = doc(db, COLECCIONES.canalesConfig, DOC_CONFIG_CANALES);
      let siguiente = { showProtocolos: false, showDashboardCnc: false, updatedAt: '', updatedBy: '' };
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        const previo = docsAConfigCanales(snap.exists() ? [snap.data()] : []);
        siguiente = {
          showProtocolos: tieneProt ? cambio.showProtocolos === true : previo.showProtocolos,
          showDashboardCnc: tieneDash ? cambio.showDashboardCnc === true : previo.showDashboardCnc,
          updatedAt: ahora(),
          updatedBy: ctx.correoCuenta()
        };
        const [d] = configCanalesADocs(siguiente);
        if (!d) throw new ErrorDatos('interno', MENSAJES.interno);
        tx.set(ref, { ...d.data, updatedAt: serverTimestamp() });
      });
      const valor: ConfigCanalesAdmin = { showProtocolos: siguiente.showProtocolos, showDashboardCnc: siguiente.showDashboardCnc, actualizado: siguiente.updatedAt };
      return ctx.terminar(valor, publicar('canales_settings'), {
        action: 'ACTUALIZACIÓN', module: 'canales', target: 'canales_settings (FIREBASE)', recordId: 'config',
        details: `Configuración de visibilidad pública de Canales actualizada (Protocolos: ${valor.showProtocolos ? 'Visible' : 'Oculto'}, Dashboard CNC: ${valor.showDashboardCnc ? 'Visible' : 'Oculto'})`
      });
    })
  };
}
