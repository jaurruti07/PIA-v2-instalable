// Motor del panel para Tu Gobierno en Números (módulo `tableros`), Riesgo en la Mira
// (módulo `riesgo`) y las Métricas de portada principal (módulo `portal`).
//
// Port de admin/js/api-local/handlers/modules.js (specs `tableros` y `riesgo`) y de
// handlers/portal-metricas.js, con las diferencias deliberadas del panel nuevo:
// - Tableros e instituciones de riesgo: concurrencia POR REGISTRO (cada lectura trae `version`; la
//   escritura va en una transacción que relee el documento). El heredado usaba el hash del módulo.
// - Riesgo: el documento del ciclo (año) se reescribe en cada cambio de sus instituciones (cinta de
//   cifras y fecha); su `updatedAt` sirve de cerrojo: si otro operador cambió el ciclo entre la
//   lectura de la lista y la transacción, se vuelve a calcular la cinta y se reintenta.
// - Métricas: viven en un solo documento (`portal_1`), así que la concurrencia es por documento,
//   igual que el ETag del heredado.
//
// ./datos.ts crea el contexto (sesión, bitácora, publicación) y mezcla estas operaciones en AdminData.

import {
  doc, getDoc, serverTimestamp, Timestamp, where,
  type DocumentData, type BaseDocumentos, type QueryConstraint
} from '../almacen';
import type { BundleKey } from '../../tipos';
import type { ResultadoEscritura } from '../admin-data';
import { COLECCIONES, type ClaveModulo } from '../constantes';
import { ErrorDatos, MENSAJES } from '../errores';
import {
  agregarMetrica, cambiarMetrica, docsAPortal, DOC_METRICAS_PORTAL, normalizarPortal, payloadPortal, portalADocs,
  quitarMetrica, reordenarMetricasPortal, validarMetrica,
  type AdminDataMetricas, type EstadoMetricasPortal, type MetricaPortal, type PortalJson
} from '../metricas';
import { nombreConSiglas } from '../bitacora';
import { paqueteADoc, type DocPia } from '../modelo';
import type { PerfilOperador } from '../permisos';
import {
  ESTADOS_RECOLECCION, cicloRiesgoADoc, cicloRiesgoDocId, cintaRiesgo, docAInstitucionRiesgo, docARiesgoFrecuente, docsARiesgo,
  institucionRiesgoADoc, institucionRiesgoDocId, payloadRiesgo, registroInstitucionRiesgo, validarAnioRiesgo,
  validarEstadoRecoleccion, validarInstitucionRiesgo,
  type AdminDataRiesgo, type CicloRiesgoAdmin, type InstitucionRiesgo, type InstitucionRiesgoAdmin
} from '../riesgo';
import {
  docATablero, payloadTableros, registroTablero, tableroADoc, validarTablero,
  type AdminDataTableros, type TableroAdmin
} from '../tableros';
import { hoyIso, porNumero } from '../tableros-riesgo-metricas-comun';
import { versionDe } from '../utilidades';
import type { Auditoria, EntradaAuditoria } from './auditoria';

type Obj = Record<string, unknown>;

/** «Ministerio de Finanzas Públicas (MINFIN) · Unidad X»: el tablero en palabras para la bitácora. */
function nombreTablero(t: { nombre_institucion: string; siglas: string; dependencia: string }): string {
  const base = nombreConSiglas(t.nombre_institucion, t.siglas);
  return t.dependencia.trim() ? `${base} · ${t.dependencia.trim()}` : base;
}

const textoRecoleccion = (v: string) => ESTADOS_RECOLECCION.find((e) => e.valor === v)?.texto ?? v;

type EntradaBitacoraTRM = EntradaAuditoria;

/** Lo que ./datos.ts comparte con estos módulos (las mismas funciones internas que usan vehículos). */
export interface ContextoTRM {
  db: BaseDocumentos;
  exigirModulo(claves: ClaveModulo | readonly ClaveModulo[]): PerfilOperador;
  protegido<T>(fn: () => Promise<T>): Promise<T>;
  listarTodo(nombre: string, ...filtros: QueryConstraint[]): Promise<Obj[]>;
  escribirDoc(d: DocPia): Promise<void>;
  regenerar(claves: readonly BundleKey[], regenerador: (k: BundleKey) => Promise<void>): Promise<BundleKey[]>;
  /** Transacción con la bitácora en la misma escritura (./auditoria.ts). */
  transaccion: Auditoria['transaccion'];
  /** Publica después de guardar y arma el ResultadoEscritura (la bitácora ya se escribió). */
  terminar<T>(valor: T, publicar: () => Promise<BundleKey[]>): Promise<ResultadoEscritura<T>>;
  firma(p: PerfilOperador): string;
}

export type OperacionesTRM = AdminDataTableros & AdminDataRiesgo & AdminDataMetricas;

/** Intentos al crear con el siguiente id libre o al recalcular la cinta de un ciclo. */
const INTENTOS = 5;

function marca(data: DocumentData | undefined): string {
  const t = data?.updatedAt;
  return t instanceof Timestamp ? String(t.toMillis()) : '';
}

/** Señal interna: el estado cambió entre la lectura y la transacción; se vuelve a intentar. */
class Reintentar extends Error {}

function siguienteId(lista: readonly { id?: unknown }[]): number {
  return lista.reduce((max, x) => Math.max(max, Number(x.id) || 0), 0) + 1;
}

// --- versiones (misma función en la lectura y dentro de la transacción) ----------------------------

function versionTablero(data: Obj): string {
  return versionDe(docATablero(data), marca(data));
}

function versionInstitucionRiesgo(data: Obj): string {
  return versionDe(docAInstitucionRiesgo(data), marca(data));
}

function cicloJson(data: Obj): Omit<CicloRiesgoAdmin, 'totalInstituciones' | 'version'> {
  const anio = typeof data.anio === 'string' ? data.anio : '';
  const y = docsARiesgo([data]).years[anio];
  return { anio, estadoRecoleccion: y?.estadoRecoleccion ?? '', fechaActualizacion: y?.fechaActualizacion ?? '', ribbonStats: y?.ribbonStats ?? [] };
}

function versionCiclo(data: Obj): string {
  return versionDe(cicloJson(data), marca(data));
}

function portalDe(data: Obj | undefined): PortalJson {
  return normalizarPortal(docsAPortal(data ? [data] : []) as PortalJson & Obj);
}

function versionPortal(data: Obj | undefined): string {
  return versionDe(portalDe(data), marca(data));
}

/** Regeneradores de los paquetes de estos módulos (para publicar() / republicarTodo()). */
export function regeneradoresTRM(ctx: Pick<ContextoTRM, 'listarTodo' | 'escribirDoc'>): Partial<Record<BundleKey, () => Promise<void>>> {
  return {
    tableros: async () => {
      const docs = await ctx.listarTodo(COLECCIONES.tableros);
      await ctx.escribirDoc(paqueteADoc('tableros', payloadTableros(docs)) as unknown as DocPia);
    },
    riesgo: async () => {
      const [ciclos, insts, frecs] = await Promise.all([
        ctx.listarTodo(COLECCIONES.riesgoCiclos), ctx.listarTodo(COLECCIONES.riesgoInstituciones), ctx.listarTodo(COLECCIONES.riesgoFrecuentes)
      ]);
      await ctx.escribirDoc(paqueteADoc('riesgo', payloadRiesgo(ciclos, insts, frecs)) as unknown as DocPia);
    },
    portal: async () => {
      const docs = await ctx.listarTodo(COLECCIONES.portalMetricas);
      await ctx.escribirDoc(paqueteADoc('portal', payloadPortal(docs)) as unknown as DocPia);
    }
  };
}

export function operacionesTRM(ctx: ContextoTRM): OperacionesTRM {
  const { db } = ctx;
  const regeneradores = regeneradoresTRM(ctx);
  const publicarClave = (clave: BundleKey) => async () => {
    const r = regeneradores[clave];
    return ctx.regenerar([clave], async () => { if (r) await r(); });
  };

  // ===========================================================================
  // TABLEROS
  // ===========================================================================

  const refTablero = (id: number) => doc(db, COLECCIONES.tableros, tableroADoc({ id }).id);

  async function leerTablero(id: number): Promise<TableroAdmin> {
    const snap = await getDoc(refTablero(id));
    if (!snap.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
    const data = snap.data();
    return { ...docATablero(data), docId: snap.id, version: versionTablero(data) };
  }

  const tableros: AdminDataTableros = {
    listarTableros: () => ctx.protegido(async () => {
      ctx.exigirModulo('tableros');
      const docs = await ctx.listarTodo(COLECCIONES.tableros);
      return [...docs].sort(porNumero('id')).map((d) => ({ ...docATablero(d), docId: String(d.docId), version: versionTablero(d) }));
    }),

    crearTablero: (entrada) => ctx.protegido(async () => {
      const p = ctx.exigirModulo('tableros');
      const v = validarTablero(entrada);
      for (let intento = 0; intento < INTENTOS; intento++) {
        const id = siguienteId(await ctx.listarTodo(COLECCIONES.tableros));
        const d = tableroADoc(registroTablero(id, v) as unknown as Obj);
        const ref = doc(db, d.collection, d.id);
        const nombre = nombreTablero(docATablero(d.data as unknown as Obj));
        try {
          await ctx.transaccion(async (tx) => {
            if ((await tx.get(ref)).exists()) throw new Reintentar();
            tx.set(ref, { ...d.data, updatedAt: serverTimestamp() });
          }, {
            action: 'CREACIÓN', module: 'tableros', recordId: String(id), target: nombre,
            details: `Tablero #${id} «${nombre}» creado por ${ctx.firma(p)}.`
          });
        } catch (e) {
          if (e instanceof Reintentar) continue;
          throw e;
        }
        const valor = await leerTablero(id);
        return ctx.terminar(valor, publicarClave('tableros'));
      }
      throw new ErrorDatos('conflicto', 'Otros operadores están creando tableros al mismo tiempo. Intente de nuevo.');
    }),

    actualizarTablero: (id, entrada, version) => ctx.protegido(async () => {
      const p = ctx.exigirModulo('tableros');
      const v = validarTablero(entrada);
      const ref = refTablero(id);
      let antes = '';
      const d = tableroADoc(registroTablero(id, v) as unknown as Obj);
      const nombre = nombreTablero(docATablero(d.data as unknown as Obj));
      await ctx.transaccion(async (tx) => {
        const actual = await tx.get(ref);
        if (!actual.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
        if (versionTablero(actual.data()) !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        antes = nombreTablero(docATablero(actual.data()));
        tx.set(ref, { ...d.data, updatedAt: serverTimestamp() });
      }, () => ({
        action: 'ACTUALIZACIÓN', module: 'tableros', recordId: String(id), target: nombre,
        details: `Tablero #${id} «${nombre}» actualizado${antes && antes !== nombre ? ` (antes «${antes}»)` : ''} por ${ctx.firma(p)}.`
      }));
      const valor = await leerTablero(id);
      return ctx.terminar(valor, publicarClave('tableros'));
    }),

    eliminarTablero: (id, version) => ctx.protegido(async () => {
      const p = ctx.exigirModulo('tableros');
      const ref = refTablero(id);
      let nombre = '';
      await ctx.transaccion(async (tx) => {
        const actual = await tx.get(ref);
        if (!actual.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
        if (versionTablero(actual.data()) !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        nombre = nombreTablero(docATablero(actual.data()));
        tx.delete(ref);
      }, () => ({
        action: 'ELIMINACIÓN', module: 'tableros', recordId: String(id), target: nombre,
        details: `Tablero #${id} «${nombre}» eliminado por ${ctx.firma(p)}.`
      }));
      return ctx.terminar(null, publicarClave('tableros'));
    })
  };

  // ===========================================================================
  // RIESGO EN LA MIRA
  // ===========================================================================

  const refCiclo = (anio: string) => doc(db, COLECCIONES.riesgoCiclos, cicloRiesgoDocId(anio));
  const refInstRiesgo = (anio: string, id: number) => doc(db, COLECCIONES.riesgoInstituciones, institucionRiesgoDocId(anio, id));

  async function leerCiclo(anio: string): Promise<CicloRiesgoAdmin> {
    const [snap, insts] = await Promise.all([
      getDoc(refCiclo(anio)), ctx.listarTodo(COLECCIONES.riesgoInstituciones, where('anio', '==', anio))
    ]);
    if (!snap.exists()) throw new ErrorDatos('no-encontrado', `No existe el ciclo ${anio}.`);
    return { ...cicloJson(snap.data()), totalInstituciones: insts.length, version: versionCiclo(snap.data()) };
  }

  async function leerInstRiesgo(anio: string, id: number): Promise<InstitucionRiesgoAdmin> {
    const snap = await getDoc(refInstRiesgo(anio, id));
    if (!snap.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
    const data = snap.data();
    return { ...docAInstitucionRiesgo(data), anio, docId: snap.id, version: versionInstitucionRiesgo(data) };
  }

  /**
   * Cambia UNA institución de un ciclo y reescribe el ciclo con la cinta recalculada (como
   * withRecords de handlers/modules.js). `id` null = crear con el siguiente id del ciclo.
   */
  async function mutarInstitucion(
    anio: string,
    op: { id: number | null; version?: string; registro?: (id: number) => InstitucionRiesgo; borrar?: boolean },
    entrada: (id: number, previo: InstitucionRiesgo | undefined) => EntradaAuditoria
  ): Promise<{ id: number; previo: InstitucionRiesgo | undefined }> {
    const rCiclo = refCiclo(anio);
    for (let intento = 0; intento < INTENTOS; intento++) {
      const [cicloSnap, docs] = await Promise.all([
        getDoc(rCiclo), ctx.listarTodo(COLECCIONES.riesgoInstituciones, where('anio', '==', anio))
      ]);
      if (!cicloSnap.exists()) throw new ErrorDatos('no-encontrado', `No existe el ciclo ${anio}. Créelo antes de agregar instituciones.`);
      const marcaCiclo = marca(cicloSnap.data());
      const lista = [...docs].sort(porNumero('id')).map(docAInstitucionRiesgo);
      const id = op.id ?? siguienteId(lista);
      const previoInst = lista.find((i) => i.id === id);
      let nueva: InstitucionRiesgo[];
      let docInst: DocPia | null = null;
      if (op.borrar) {
        nueva = lista.filter((i) => i.id !== id);
      } else {
        const registro = op.registro?.(id);
        if (!registro) throw new ErrorDatos('interno', MENSAJES.interno);
        nueva = lista.some((i) => i.id === id) ? lista.map((i) => (i.id === id ? registro : i)) : [...lista, registro];
        docInst = institucionRiesgoADoc(anio, registro as unknown as Obj) as unknown as DocPia;
      }
      const previo = cicloJson(cicloSnap.data());
      const docCiclo = cicloRiesgoADoc(anio, {
        estadoRecoleccion: previo.estadoRecoleccion, fechaActualizacion: hoyIso(), ribbonStats: cintaRiesgo(nueva, anio)
      });
      const ref = refInstRiesgo(anio, id);
      try {
        await ctx.transaccion(async (tx) => {
          const c = await tx.get(rCiclo);
          if (!c.exists() || marca(c.data()) !== marcaCiclo) throw new Reintentar();
          const actual = await tx.get(ref);
          if (op.id === null) {
            if (actual.exists()) throw new Reintentar();
          } else {
            if (!actual.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
            if (versionInstitucionRiesgo(actual.data()) !== op.version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
          }
          if (docInst) tx.set(ref, { ...docInst.data, updatedAt: serverTimestamp() });
          else tx.delete(ref);
          tx.set(rCiclo, { ...docCiclo.data, updatedAt: serverTimestamp() });
        }, () => entrada(id, previoInst));
        return { id, previo: previoInst };
      } catch (e) {
        if (e instanceof Reintentar) continue;
        throw e;
      }
    }
    throw new ErrorDatos('conflicto', 'Otros operadores están modificando este ciclo al mismo tiempo. Intente de nuevo.');
  }

  function anioValido(anio: string): string {
    return validarAnioRiesgo(anio);
  }

  const riesgo: AdminDataRiesgo = {
    listarCiclosRiesgo: () => ctx.protegido(async () => {
      ctx.exigirModulo('riesgo');
      const [ciclos, insts] = await Promise.all([ctx.listarTodo(COLECCIONES.riesgoCiclos), ctx.listarTodo(COLECCIONES.riesgoInstituciones)]);
      const totales = new Map<string, number>();
      for (const i of insts) totales.set(String(i.anio), (totales.get(String(i.anio)) ?? 0) + 1);
      return ciclos
        .map((c) => ({ ...cicloJson(c), totalInstituciones: totales.get(String(c.anio)) ?? 0, version: versionCiclo(c) }))
        .sort((a, b) => a.anio.localeCompare(b.anio));
    }),

    crearCicloRiesgo: (anioEntrada, estado) => ctx.protegido(async () => {
      const p = ctx.exigirModulo('riesgo');
      const anio = anioValido(anioEntrada);
      const estadoRecoleccion = validarEstadoRecoleccion(estado);
      const ref = refCiclo(anio);
      const d = cicloRiesgoADoc(anio, { estadoRecoleccion, fechaActualizacion: hoyIso(), ribbonStats: cintaRiesgo([], anio) });
      await ctx.transaccion(async (tx) => {
        if ((await tx.get(ref)).exists()) throw new ErrorDatos('duplicado', `Ya existe el ciclo ${anio}.`, { anio: 'Ya existe un ciclo con este año.' });
        tx.set(ref, { ...d.data, updatedAt: serverTimestamp() });
      }, {
        action: 'CREACIÓN', module: 'riesgo', recordId: `ciclo ${anio}`, target: `Ciclo ${anio}`,
        details: `Ciclo ${anio} de Riesgo en la Mira creado (recolección: ${textoRecoleccion(estadoRecoleccion)}) por ${ctx.firma(p)}.`
      });
      const valor = await leerCiclo(anio);
      return ctx.terminar(valor, publicarClave('riesgo'));
    }),

    actualizarCicloRiesgo: (anioEntrada, estado, version) => ctx.protegido(async () => {
      const p = ctx.exigirModulo('riesgo');
      const anio = anioValido(anioEntrada);
      const estadoRecoleccion = validarEstadoRecoleccion(estado);
      const ref = refCiclo(anio);
      await ctx.transaccion(async (tx) => {
        const actual = await tx.get(ref);
        if (!actual.exists()) throw new ErrorDatos('no-encontrado', `No existe el ciclo ${anio}.`);
        if (versionCiclo(actual.data()) !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        const previo = cicloJson(actual.data());
        const d = cicloRiesgoADoc(anio, { estadoRecoleccion, fechaActualizacion: hoyIso(), ribbonStats: previo.ribbonStats });
        tx.set(ref, { ...d.data, updatedAt: serverTimestamp() });
      }, {
        action: 'ACTUALIZACIÓN', module: 'riesgo', recordId: `ciclo ${anio}`, target: `Ciclo ${anio}`,
        details: `Estado de recolección del ciclo ${anio}: ${textoRecoleccion(estadoRecoleccion)}. Por ${ctx.firma(p)}.`
      });
      const valor = await leerCiclo(anio);
      return ctx.terminar(valor, publicarClave('riesgo'));
    }),

    listarInstitucionesRiesgo: (anioEntrada) => ctx.protegido(async () => {
      ctx.exigirModulo('riesgo');
      const anio = anioValido(anioEntrada);
      const docs = await ctx.listarTodo(COLECCIONES.riesgoInstituciones, where('anio', '==', anio));
      return [...docs].sort(porNumero('id')).map((d) => ({
        ...docAInstitucionRiesgo(d), anio, docId: String(d.docId), version: versionInstitucionRiesgo(d)
      }));
    }),

    crearInstitucionRiesgo: (anioEntrada, entrada) => ctx.protegido(async () => {
      const p = ctx.exigirModulo('riesgo');
      const anio = anioValido(anioEntrada);
      const v = validarInstitucionRiesgo(entrada);
      const nombre = nombreConSiglas(v.nombre, v.siglas);
      const { id } = await mutarInstitucion(anio, { id: null, registro: (n) => registroInstitucionRiesgo(n, v) }, (n) => ({
        action: 'CREACIÓN', module: 'riesgo', recordId: String(n), target: `${nombre} · ciclo ${anio}`,
        details: `Institución #${n} «${nombre}» agregada al ciclo ${anio} por ${ctx.firma(p)}.`
      }));
      const valor = await leerInstRiesgo(anio, id);
      return ctx.terminar(valor, publicarClave('riesgo'));
    }),

    actualizarInstitucionRiesgo: (anioEntrada, id, entrada, version) => ctx.protegido(async () => {
      const p = ctx.exigirModulo('riesgo');
      const anio = anioValido(anioEntrada);
      const v = validarInstitucionRiesgo(entrada);
      const nombre = nombreConSiglas(v.nombre, v.siglas);
      await mutarInstitucion(anio, { id, version, registro: (n) => registroInstitucionRiesgo(n, v) }, (_n, previo) => {
        const antes = previo ? nombreConSiglas(previo.nombre, previo.siglas) : '';
        return {
          action: 'ACTUALIZACIÓN', module: 'riesgo', recordId: String(id), target: `${nombre} · ciclo ${anio}`,
          details: `Institución #${id} «${nombre}» del ciclo ${anio} actualizada${antes && antes !== nombre ? ` (antes «${antes}»)` : ''} por ${ctx.firma(p)}.`
        };
      });
      const valor = await leerInstRiesgo(anio, id);
      return ctx.terminar(valor, publicarClave('riesgo'));
    }),

    eliminarInstitucionRiesgo: (anioEntrada, id, version) => ctx.protegido(async () => {
      const p = ctx.exigirModulo('riesgo');
      const anio = anioValido(anioEntrada);
      await mutarInstitucion(anio, { id, version, borrar: true }, (_n, previo) => {
        const nombre = previo ? nombreConSiglas(previo.nombre, previo.siglas) : `#${id}`;
        return {
          action: 'ELIMINACIÓN', module: 'riesgo', recordId: String(id), target: `${nombre} · ciclo ${anio}`,
          details: `Institución #${id} «${nombre}» quitada del ciclo ${anio} por ${ctx.firma(p)}.`
        };
      });
      return ctx.terminar(null, publicarClave('riesgo'));
    }),

    listarRiesgosFrecuentes: () => ctx.protegido(async () => {
      ctx.exigirModulo('riesgo');
      const docs = await ctx.listarTodo(COLECCIONES.riesgoFrecuentes);
      return [...docs].sort(porNumero('orden')).map(docARiesgoFrecuente);
    })
  };

  // ===========================================================================
  // MÉTRICAS DEL PORTAL
  // ===========================================================================

  const refPortal = () => doc(db, COLECCIONES.portalMetricas, DOC_METRICAS_PORTAL);

  async function leerPortal(): Promise<EstadoMetricasPortal> {
    const snap = await getDoc(refPortal());
    const data = snap.exists() ? snap.data() : undefined;
    return { portal: portalDe(data), guardado: Boolean(data), version: versionPortal(data) };
  }

  /** Aplica `cambio` al estado vigente si la versión coincide, y escribe portal_1 normalizado. */
  async function mutarPortal(
    version: string,
    cambio: (actual: PortalJson) => { portal: PortalJson; bitacora: Omit<EntradaBitacoraTRM, 'module'> }
  ): Promise<ResultadoEscritura<EstadoMetricasPortal>> {
    const p = ctx.exigirModulo('portal');
    const ref = refPortal();
    let entrada: Omit<EntradaBitacoraTRM, 'module'> = { action: '' };
    await ctx.transaccion(async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.exists() ? snap.data() : undefined;
      if (versionPortal(data) !== version) throw new ErrorDatos('conflicto', 'Otro operador modificó las métricas después de que usted las abrió. Se recargó la lista: revise y repita la acción.');
      const r = cambio(portalDe(data));
      entrada = r.bitacora;
      const [d] = portalADocs(normalizarPortal(r.portal as PortalJson & Obj));
      if (!d) throw new ErrorDatos('interno', MENSAJES.interno);
      tx.set(ref, { ...d.data, updatedAt: serverTimestamp() });
    }, () => ({
      ...entrada, module: 'metricas', target: entrada.target ?? 'Métricas de portada', details: `${entrada.details ?? ''} Por ${ctx.firma(p)}.`.trim()
    }));
    const valor = await leerPortal();
    return ctx.terminar(valor, publicarClave('portal'));
  }

  const sufijoDe = (m: Pick<MetricaPortal, 'valor' | 'sufijo'>) => `${m.valor}${m.sufijo}`;

  const metricas: AdminDataMetricas = {
    leerMetricasPortal: () => ctx.protegido(async () => {
      ctx.exigirModulo('portal');
      return leerPortal();
    }),

    crearMetricaPortal: (entrada, version) => ctx.protegido(async () => {
      ctx.exigirModulo('portal');
      const v = validarMetrica(entrada);
      return mutarPortal(version, (actual) => {
        const { portal, id } = agregarMetrica(actual, v);
        return {
          portal,
          bitacora: {
            action: 'CREACIÓN', recordId: String(id), target: v.titulo,
            details: `Métrica #${id} «${v.titulo}» (${sufijoDe(v)}) creada en la portada.`
          }
        };
      });
    }),

    actualizarMetricaPortal: (id, entrada, version) => ctx.protegido(async () => {
      ctx.exigirModulo('portal');
      const v = validarMetrica(entrada);
      return mutarPortal(version, (actual) => ({
        portal: cambiarMetrica(actual, id, v),
        bitacora: { action: 'ACTUALIZACIÓN', recordId: String(id), target: v.titulo, details: `Métrica #${id} «${v.titulo}» actualizada en la portada.` }
      }));
    }),

    cambiarVisibilidadMetricaPortal: (id, activo, version) => ctx.protegido(async () => {
      ctx.exigirModulo('portal');
      if (typeof activo !== 'boolean') throw new ErrorDatos('validacion', 'El valor de visibilidad debe ser verdadero o falso.');
      return mutarPortal(version, (actual) => {
        const portal = cambiarMetrica(actual, id, { activo });
        const titulo = portal.metricas.find((m) => m.id === id)?.titulo ?? '';
        return {
          portal,
          bitacora: { action: 'ACTUALIZACIÓN', recordId: String(id), target: titulo, details: `Métrica #${id} «${titulo}» ${activo ? 'visible' : 'oculta'} en la portada.` }
        };
      });
    }),

    reordenarMetricasPortal: (ids, version) => ctx.protegido(async () => {
      const lista = Array.isArray(ids) ? ids.filter((n) => Number.isInteger(n) && n > 0) : [];
      return mutarPortal(version, (actual) => ({
        portal: reordenarMetricasPortal(actual, lista),
        bitacora: { action: 'ACTUALIZACIÓN', recordId: 'reorder', target: 'Orden de las métricas', details: `Orden de las métricas de la portada cambiado (${lista.map((n) => `#${n}`).join(', ')}).` }
      }));
    }),

    eliminarMetricaPortal: (id, version) => ctx.protegido(async () => mutarPortal(version, (actual) => {
      const { portal, quitada } = quitarMetrica(actual, id);
      return {
        portal,
        bitacora: { action: 'ELIMINACIÓN', recordId: String(id), target: quitada.titulo, details: `Métrica #${id} «${quitada.titulo}» eliminada de la portada.` }
      };
    }))
  };

  return { ...tableros, ...riesgo, ...metricas };
}
