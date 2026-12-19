// AdminData de la rama Firebase: escrituras directas a Firestore desde el navegador.
//
// Port de admin/js/api-local/ (store.js + handlers) sin el adaptador HTTP simulado. Diferencias
// deliberadas con el panel heredado (ver docs/admin-next.md):
// - La flota NUNCA se descarga para editar o contar: búsqueda por placa / páginas de 25, conteos con
//   consultas de agregación por rangos (../conteo.ts).
// - Concurrencia por registro: cada lectura trae `version`; la escritura va en una transacción que
//   relee el documento y rechaza con 'conflicto' si cambió (el heredado usaba el hash de todo el módulo).
// - Los totales de vehículos por institución del paquete `vehiculos_instituciones` se recuentan solo
//   para las instituciones afectadas; «Republicar» recuenta todas.

import {
  collection, doc, documentId, endBefore, getCount, getDoc, getDocs, limit, orderBy, query, runTransaction,
  serverTimestamp, setDoc, startAfter, startAt, Timestamp, where, writeBatch,
  type DocumentData, type DocumentSnapshot, type Firestore, type QueryConstraint
} from 'firebase/firestore/lite';
import { sendPasswordResetEmail } from 'firebase/auth';
import { formatPlateInput, normalizePlate, plateCandidates, vehicleDocId } from '../../placa';
import { parseBundleDoc, sectorMapFromInstitutions, vehicleDocToJson, vehiculoInstitucionDocId } from '../../firebase/modelo';
import { BUNDLE_KEYS, PAGE_KEYS, isBundleKey, type BundleKey } from '../../tipos';
import { CRITERIOS_VEHICULARES } from '../../vehiculos';
import {
  COLECCIONES, COLECCION_PAQUETES, PAGINAS_PORTAL, TAMANO_PAGINA_MAXIMO, TITULOS_CRITERIOS, type ClaveModulo
} from '../constantes';
import { alfabetoVehiculos, contarPorPrefijo } from '../conteo';
import { ErrorDatos, MENSAJES, aErrorDatos } from '../errores';
import {
  CLAVES_HEREDADAS, CONJUNTOS_EXPORTACION, coleccionesDePaquete, conjuntosExportacion, payloadHeredado
} from '../heredado';
import {
  bitacoraADoc, docABitacora, docAInstitucion, docAPerfil, docsACatalogo, docsAVisibilidad, institucionADocs,
  paqueteADoc, usuarioADoc, vehiculoADoc, visibilidadADocs, type DocPia, type EntradaBitacora, type InstitucionCatalogo
} from '../modelo';
import { esAdmin, puedeGestionar, puedePublicar, rolBitacora, type PerfilOperador } from '../permisos';
import { jsonEstable, versionDe } from '../utilidades';
import {
  validarCambiosUsuario, validarInstitucion, validarUsuarioNuevo, validarVehiculo,
  type EntradaInstitucion, type InstitucionValidada
} from '../validacion';
import type {
  AdminData, EstadoVisibilidad, FiltroVehiculos, InstitucionAdmin, Pagina, ResultadoEscritura, ResumenTablero,
  UsuarioAdmin, VehiculoAdmin
} from '../admin-data';
import { serviciosFirebase, type ConfigAdminFirebase } from './app';
import { crearCuentaAcceso } from './cuentas';
import { crearOperacionesDirectorioCanales, regeneradoresDirectorioCanales } from './directorio-canales';
import { operacionesTRM, regeneradoresTRM } from './tableros-riesgo-metricas';
import type { ContextoEscritura } from './textos-contexto';
import type { SesionAdmin } from './sesion';

type Obj = Record<string, unknown>;

const PAQUETE_VEHICULOS: BundleKey = 'vehiculos_instituciones';
const CLAVE_PENDIENTES = 'pia_admin_publicacion_pendiente';
const TTL_INSTITUCIONES_MS = 60_000;
const NOTA_CUENTA = 'La cuenta de acceso de Firebase Authentication sigue existiendo; para borrarla definitivamente use la consola de Firebase (Authentication > Usuarios).';

function marca(data: DocumentData | undefined): string {
  const t = data?.updatedAt as unknown;
  return t instanceof Timestamp ? String(t.toMillis()) : '';
}

function versionDoc(snap: DocumentSnapshot): string {
  return snap.exists() ? versionDe(snap.data(), marca(snap.data())) : '';
}

function txt(v: unknown): string {
  return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';
}

function ahora(): string {
  return new Date().toISOString();
}

// ---------------------------------------------------------------------------
// Publicación pendiente: en memoria + sessionStorage (solo claves de paquete, nada sensible).
// ---------------------------------------------------------------------------

function almacen(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

function leerPendientes(): Set<BundleKey> {
  try {
    const crudo = JSON.parse(almacen()?.getItem(CLAVE_PENDIENTES) ?? '[]') as unknown;
    return new Set(Array.isArray(crudo) ? crudo.filter(isBundleKey) : []);
  } catch {
    return new Set();
  }
}

export function createFirebaseAdminData(cfg: ConfigAdminFirebase, sesion: SesionAdmin): AdminData {
  const s = serviciosFirebase(cfg);
  const db: Firestore = s.db;
  const pendientes = leerPendientes();
  const oyentesPendientes = new Set<(c: BundleKey[]) => void>();
  let cacheInstituciones: { en: number; docs: Obj[] } | null = null;

  // --- utilidades internas ---------------------------------------------------

  function perfil(): PerfilOperador {
    const p = sesion.perfil();
    if (!p) throw new ErrorDatos('sesion', MENSAJES.sesion);
    return p;
  }

  function exigir(condicion: boolean, mensaje = 'Su cuenta no tiene permiso para esta operación.'): void {
    if (!condicion) throw new ErrorDatos('permiso', mensaje);
  }

  function exigirModulo(claves: ClaveModulo | readonly ClaveModulo[]): PerfilOperador {
    const p = perfil();
    exigir(puedeGestionar(p, claves), 'Su cuenta no tiene asignado este módulo.');
    return p;
  }

  function notificarPendientes(): void {
    const lista = [...pendientes];
    try { almacen()?.setItem(CLAVE_PENDIENTES, JSON.stringify(lista)); } catch { /* sin almacenamiento */ }
    for (const o of oyentesPendientes) o(lista);
  }

  async function protegido<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      throw aErrorDatos(err);
    }
  }

  /** Lee una colección completa en páginas de 500 (lo máximo que permiten las reglas). */
  async function listarTodo(nombre: string, ...filtros: QueryConstraint[]): Promise<Obj[]> {
    const out: Obj[] = [];
    let ultimo: string | null = null;
    for (;;) {
      const partes: QueryConstraint[] = [...filtros, orderBy(documentId()), limit(TAMANO_PAGINA_MAXIMO)];
      if (ultimo) partes.push(startAfter(ultimo));
      const snap = await getDocs(query(collection(db, nombre), ...partes));
      for (const d of snap.docs) out.push({ ...d.data(), docId: d.id });
      if (snap.size < TAMANO_PAGINA_MAXIMO) break;
      ultimo = snap.docs[snap.docs.length - 1]?.id ?? null;
    }
    return out;
  }

  async function escribirDoc(d: DocPia): Promise<void> {
    await setDoc(doc(db, d.collection, d.id), { ...d.data, updatedAt: serverTimestamp() });
  }

  /** Registra en la bitácora; devuelve false si no se pudo (la escritura principal ya se hizo). */
  async function bitacora(e: { action: string; module: string; recordId?: string; details?: string; target?: string }): Promise<boolean> {
    try {
      const p = perfil();
      const d = bitacoraADoc({
        uid: p.uid,
        email: sesion.correoCuenta(),
        role: rolBitacora(p),
        target: e.target ?? `${e.module} (FIREBASE)`,
        ...e
      });
      await escribirDoc(d as unknown as DocPia);
      return true;
    } catch {
      return false;
    }
  }

  function firma(p: PerfilOperador): string {
    return `Operador ${p.indiceOperador} (${p.nombre})`;
  }

  async function regenerar(claves: readonly BundleKey[], regenerador: (k: BundleKey) => Promise<void>): Promise<BundleKey[]> {
    const fallidas: BundleKey[] = [];
    for (const k of claves) {
      try {
        await regenerador(k);
        pendientes.delete(k);
      } catch {
        fallidas.push(k);
        pendientes.add(k);
      }
    }
    notificarPendientes();
    return fallidas;
  }

  async function terminar<T>(valor: T, publicar: () => Promise<BundleKey[]>, entrada: Parameters<typeof bitacora>[0]): Promise<ResultadoEscritura<T>> {
    const publicacionPendiente = await publicar();
    const ok = await bitacora(entrada);
    return { valor, publicacionPendiente, bitacoraFallida: !ok };
  }

  // --- catálogo de instituciones y paquete vehiculos_instituciones --------------

  async function institucionesDocs(fresco = false): Promise<Obj[]> {
    if (!fresco && cacheInstituciones && Date.now() - cacheInstituciones.en < TTL_INSTITUCIONES_MS) return cacheInstituciones.docs;
    const docs = await listarTodo(COLECCIONES.vehiculosInstituciones);
    cacheInstituciones = { en: Date.now(), docs };
    return docs;
  }

  async function contarVehiculos(...filtros: QueryConstraint[]): Promise<number> {
    const { total } = await contarPorPrefijo(async (desde, hasta) => {
      const q = query(collection(db, COLECCIONES.vehiculos), ...filtros, orderBy(documentId()), startAt(desde), endBefore(hasta), limit(TAMANO_PAGINA_MAXIMO));
      return (await getCount(q)).data().count;
    }, 'veh_', { alfabeto: alfabetoVehiculos });
    return total;
  }

  function contarVehiculosDe(instDocId: string): Promise<number> {
    return contarVehiculos(where('fk_institucion_doc_id', '==', instDocId));
  }

  async function paqueteActual(clave: BundleKey): Promise<unknown> {
    const snap = await getDoc(doc(db, COLECCION_PAQUETES, clave));
    return snap.exists() ? parseBundleDoc(snap.data()) : null;
  }

  async function catalogoRelacional(): Promise<InstitucionCatalogo[]> {
    const [insts, crits, docs] = await Promise.all([
      institucionesDocs(true),
      listarTodo(COLECCIONES.vehiculosCriterios),
      listarTodo(COLECCIONES.vehiculosDocumentos)
    ]);
    return docsACatalogo(insts, crits, docs);
  }

  function totalesDe(payload: unknown): Map<string, number> {
    const m = new Map<string, number>();
    const lista = payload && typeof payload === 'object' ? (payload as { catalogInstituciones?: unknown }).catalogInstituciones : null;
    if (!Array.isArray(lista)) return m;
    for (const i of lista as Obj[]) {
      const total = Number(i.totalVehiculos);
      if (Number.isFinite(total) && total >= 0) m.set(vehiculoInstitucionDocId(i.id || i.nombre), Math.trunc(total));
    }
    return m;
  }

  /**
   * Regenera `vehiculos_instituciones`: catálogo desde las colecciones relacionales y totales del
   * paquete anterior, salvo las instituciones a recontar ('todas' = todas) o sin total previo.
   */
  async function publicarVehiculos(recontar: ReadonlySet<string> | 'todas'): Promise<void> {
    const [catalogo, anterior] = await Promise.all([catalogoRelacional(), paqueteActual(PAQUETE_VEHICULOS)]);
    const previos = totalesDe(anterior);
    const conTotales = await Promise.all(catalogo.map(async (inst) => {
      const id = vehiculoInstitucionDocId(inst.id || inst.nombre);
      const previo = previos.get(id);
      const total = recontar === 'todas' || recontar.has(id) || previo === undefined ? await contarVehiculosDe(id) : previo;
      return { ...inst, totalVehiculos: total };
    }));
    await escribirDoc(paqueteADoc(PAQUETE_VEHICULOS, { catalogInstituciones: conTotales }) as unknown as DocPia);
  }

  async function publicarVisibilidad(): Promise<void> {
    const docs = await listarTodo(COLECCIONES.pagesVisibility);
    await escribirDoc(paqueteADoc('pages_visibility', docsAVisibilidad(docs)) as unknown as DocPia);
  }

  async function publicarHeredado(clave: BundleKey): Promise<void> {
    const cols = coleccionesDePaquete(clave);
    const leidas = await Promise.all(cols.map((c) => listarTodo(c)));
    const porColeccion = Object.fromEntries(cols.map((c, i) => [c, leidas[i] ?? []]));
    await escribirDoc(paqueteADoc(clave, payloadHeredado(clave, porColeccion)) as unknown as DocPia);
  }

  async function publicarClave(clave: BundleKey): Promise<void> {
    if (clave === PAQUETE_VEHICULOS) return publicarVehiculos('todas');
    if (clave === 'pages_visibility') return publicarVisibilidad();
    const dirCanales = regeneradoresDirectorioCanales({ listarTodo, escribirDoc })[clave];
    if (dirCanales) return dirCanales();
    const trm = regeneradoresTRM({ listarTodo, escribirDoc })[clave];
    if (trm) return trm();
    if (clave.startsWith('texts_')) return (await textosFb()).publicarTextos(clave);
    if (clave === 'ui_config') return (await uiFb()).publicarUiConfig();
    if (clave === 'multilingual') return (await multiFb()).publicarMultilingue();
    if (CLAVES_HEREDADAS.includes(clave)) return publicarHeredado(clave);
    throw new Error(`Paquete sin regenerador: ${clave}`);
  }

  // --- vehículos -------------------------------------------------------------

  function aVehiculoAdmin(snap: DocumentSnapshot, insts: Obj[]): VehiculoAdmin {
    const data = snap.data() ?? {};
    const sectores = sectorMapFromInstitutions(insts.map((i) => ({ id: txt(i.id), nombre: txt(i.nombre), sector: txt(i.sector) })));
    return {
      ...vehicleDocToJson(data, sectores),
      institucionDocId: typeof data.fk_institucion_doc_id === 'string' ? data.fk_institucion_doc_id : '',
      version: versionDoc(snap)
    };
  }

  function prefijoBusqueda(entrada: string | undefined): string {
    const crudo = (entrada ?? '').trim();
    if (!crudo) return '';
    return normalizePlate(crudo) || formatPlateInput(crudo);
  }

  // --- instituciones -----------------------------------------------------------

  async function leerInstitucion(id: string): Promise<{ docId: string; padre: DocumentSnapshot; hijos: { crits: Obj[]; docs: Obj[] }; json: InstitucionCatalogo; version: string }> {
    const docId = vehiculoInstitucionDocId(id);
    const ref = doc(db, COLECCIONES.vehiculosInstituciones, docId);
    const [padre, crits, docs] = await Promise.all([
      getDoc(ref),
      listarTodo(COLECCIONES.vehiculosCriterios, where('fk_institucion_doc_id', '==', docId)),
      listarTodo(COLECCIONES.vehiculosDocumentos, where('fk_institucion_doc_id', '==', docId))
    ]);
    if (!padre.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
    const json = docAInstitucion({ ...padre.data(), docId }, crits, docs);
    return { docId, padre, hijos: { crits, docs }, json, version: versionDe(json, marca(padre.data())) };
  }

  function criteriosParaDocs(v: InstitucionValidada, previos: InstitucionCatalogo['criterios'] = {}): Record<string, Obj> {
    // Se conservan los criterios previos que no son de los 7 del lineamiento (datos heredados).
    const out: Record<string, Obj> = Object.fromEntries(Object.entries(previos).map(([k, c]) => [k, { ...c }]));
    for (const clave of CRITERIOS_VEHICULARES) {
      const c = v.criterios[clave];
      if (!c) continue;
      out[clave] = {
        label: previos[clave]?.label || TITULOS_CRITERIOS[clave] || clave,
        cumple: c.cumple,
        estado: c.estado,
        docUrl: c.docUrl,
        docNombre: c.docNombre
      };
    }
    return out;
  }

  async function aInstitucionesAdmin(catalogo: InstitucionCatalogo[], padres: Map<string, Obj>): Promise<InstitucionAdmin[]> {
    const previos = totalesDe(await paqueteActual(PAQUETE_VEHICULOS).catch(() => null));
    return Promise.all(catalogo.map(async (inst) => {
      const docId = vehiculoInstitucionDocId(inst.id || inst.nombre);
      const total = previos.get(docId) ?? await contarVehiculosDe(docId);
      return { ...inst, docId, totalVehiculos: total, version: versionDe(inst, marca(padres.get(docId))) };
    }));
  }

  // --- usuarios ----------------------------------------------------------------

  function aUsuarioAdmin(snap: DocumentSnapshot): UsuarioAdmin {
    const data = snap.data() ?? {};
    return {
      ...docAPerfil({ ...data, docId: snap.id }),
      actualizado: typeof data.updated_at_iso === 'string' ? data.updated_at_iso : '',
      version: versionDoc(snap)
    };
  }

  // --- textos, KPIs/imágenes de fondo y guía multilingüe (./textos.ts, ./ui-config.ts, ./multilingue.ts) ---

  const ctxEscritura: ContextoEscritura = {
    db, perfil, exigirModulo, correo: () => sesion.correoCuenta(), firma, protegido, listarTodo, escribirDoc, regenerar, terminar
  };
  // Carga diferida: los catálogos generados (textos del sitio, guía por defecto) pesan cientos de KB
  // y solo los necesitan estas tres pantallas y la regeneración de sus paquetes.
  const perezoso = <T,>(cargar: () => Promise<T>) => { let p: Promise<T> | null = null; return () => (p ??= cargar()); };
  const textosFb = perezoso(() => import('./textos').then((m) => m.crearTextosFirebase(ctxEscritura)));
  const uiFb = perezoso(() => import('./ui-config').then((m) => m.crearUiConfigFirebase(ctxEscritura)));
  const multiFb = perezoso(() => import('./multilingue').then((m) => m.crearMultilingueFirebase(ctxEscritura)));
  const tradFb = perezoso(() => import('./traducciones').then((m) => m.crearTraduccionesFirebase(ctxEscritura)));

  // ===========================================================================

  const api: AdminData = {
    motor: 'firebase',

    resumen: () => protegido(async () => {
      const p = perfil();
      const leerConteo = async (clave: BundleKey): Promise<{ n: number | null; payload: unknown }> => {
        try {
          const snap = await getDoc(doc(db, COLECCION_PAQUETES, clave));
          if (!snap.exists()) return { n: null, payload: null };
          const n = Number(snap.data().itemCount);
          return { n: Number.isFinite(n) ? n : null, payload: clave === 'riesgo' ? parseBundleDoc(snap.data()) : null };
        } catch {
          return { n: null, payload: null };
        }
      };
      const [directorio, canales, tableros, riesgo, instVeh] = await Promise.all([
        leerConteo('directorio'), leerConteo('canales'), leerConteo('tableros'), leerConteo('riesgo'), leerConteo(PAQUETE_VEHICULOS)
      ]);
      // Riesgo: instituciones del ciclo 2025 (lo que mostraba el panel heredado).
      const ciclo = (riesgo.payload as { years?: Record<string, { instituciones?: unknown[] }> } | null)?.years?.['2025'];
      const riesgo2025 = Array.isArray(ciclo?.instituciones) ? ciclo.instituciones.length : riesgo.n;
      const [vehiculos, usuariosActivos, actividad] = await Promise.all([
        puedeGestionar(p, 'vehiculos') ? contarVehiculos().catch(() => null) : Promise.resolve(null),
        esAdmin(p)
          ? listarTodo(COLECCIONES.usersRoles).then((l) => l.filter((u) => u.status === 'active').length).catch(() => null)
          : Promise.resolve(null),
        puedeGestionar(p, 'audit') ? api.listarBitacora({ tamano: 7 }).then((r) => r.elementos).catch(() => []) : Promise.resolve([])
      ]);
      const resumen: ResumenTablero = {
        instituciones: directorio.n, canales: canales.n, tableros: tableros.n, riesgo: riesgo2025,
        institucionesVehiculos: instVeh.n, vehiculos, usuariosActivos, actividadReciente: actividad
      };
      return resumen;
    }),

    // --- vehículos -----------------------------------------------------------

    buscarVehiculos: (filtro: FiltroVehiculos = {}) => protegido(async () => {
      exigirModulo('vehiculos');
      const tamano = Math.max(1, Math.min(100, Math.trunc(filtro.tamano ?? 25)));
      const prefijo = prefijoBusqueda(filtro.prefijoPlaca);
      const partes: QueryConstraint[] = [];
      if (filtro.institucionDocId) partes.push(where('fk_institucion_doc_id', '==', filtro.institucionDocId));
      partes.push(orderBy(documentId()));
      if (filtro.despuesDe) partes.push(startAfter(filtro.despuesDe));
      else if (prefijo) partes.push(startAt(`veh_${prefijo}`));
      if (prefijo) partes.push(endBefore(`veh_${prefijo}\uf8ff`));
      partes.push(limit(tamano + 1));
      const [snap, insts] = await Promise.all([getDocs(query(collection(db, COLECCIONES.vehiculos), ...partes)), institucionesDocs()]);
      const docs = snap.docs.slice(0, tamano);
      return {
        elementos: docs.map((d) => aVehiculoAdmin(d, insts)),
        siguiente: snap.size > tamano ? (docs[docs.length - 1]?.id ?? null) : null
      } satisfies Pagina<VehiculoAdmin>;
    }),

    obtenerVehiculo: (placa) => protegido(async () => {
      exigirModulo('vehiculos');
      const insts = await institucionesDocs();
      for (const p of plateCandidates(placa)) {
        const snap = await getDoc(doc(db, COLECCIONES.vehiculos, vehicleDocId(p)));
        if (snap.exists()) return aVehiculoAdmin(snap, insts);
      }
      return null;
    }),

    crearVehiculo: (entrada) => protegido(async () => {
      const p = exigirModulo('vehiculos');
      const v = validarVehiculo(entrada);
      const insts = await institucionesDocs(true);
      const d = vehiculoADoc({ ...v, lastUpdate: ahora() }, insts.map((i) => ({ ...i, docId: txt(i.docId) })));
      if (!d) throw new ErrorDatos('validacion', 'Placa inválida.', { plate: 'Placa inválida.' });
      const ref = doc(db, d.collection, d.id);
      await runTransaction(db, async (tx) => {
        const actual = await tx.get(ref);
        if (actual.exists()) throw new ErrorDatos('duplicado', `Ya existe un vehículo registrado con la placa ${v.plate}.`, { plate: 'Esta placa ya está registrada.' });
        tx.set(ref, { ...d.data, updatedAt: serverTimestamp() });
      });
      const guardado = aVehiculoAdmin(await getDoc(ref), insts);
      const fk = d.data.fk_institucion_doc_id;
      return terminar(guardado, () => (fk ? regenerar([PAQUETE_VEHICULOS], () => publicarVehiculos(new Set([fk]))) : Promise.resolve([])), {
        action: 'CREACIÓN', module: 'vehiculos', recordId: v.plate,
        details: `Vehículo ${v.plate} registrado en FIREBASE por ${firma(p)}`
      });
    }),

    actualizarVehiculo: (placaActual, entrada, version) => protegido(async () => {
      const p = exigirModulo('vehiculos');
      const anterior = normalizePlate(placaActual);
      if (!anterior) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
      const v = validarVehiculo(entrada);
      const insts = await institucionesDocs(true);
      const d = vehiculoADoc({ ...v, lastUpdate: ahora() }, insts.map((i) => ({ ...i, docId: txt(i.docId) })));
      if (!d) throw new ErrorDatos('validacion', 'Placa inválida.', { plate: 'Placa inválida.' });
      const refAnterior = doc(db, COLECCIONES.vehiculos, vehicleDocId(anterior));
      const refNueva = doc(db, d.collection, d.id);
      let fkAnterior = '';
      await runTransaction(db, async (tx) => {
        const actual = await tx.get(refAnterior);
        if (!actual.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
        if (versionDoc(actual) !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        fkAnterior = txt(actual.data().fk_institucion_doc_id);
        if (refNueva.id !== refAnterior.id) {
          if ((await tx.get(refNueva)).exists()) {
            throw new ErrorDatos('duplicado', `Ya existe un vehículo registrado con la placa ${v.plate}.`, { plate: 'Esta placa ya está registrada.' });
          }
          tx.delete(refAnterior);
        }
        tx.set(refNueva, { ...d.data, updatedAt: serverTimestamp() });
      });
      const guardado = aVehiculoAdmin(await getDoc(refNueva), insts);
      const afectadas = new Set([fkAnterior, d.data.fk_institucion_doc_id].filter(Boolean));
      const extra = refNueva.id !== refAnterior.id ? ` (placa anterior ${anterior})` : '';
      return terminar(guardado, () => (afectadas.size ? regenerar([PAQUETE_VEHICULOS], () => publicarVehiculos(afectadas)) : Promise.resolve([])), {
        action: 'ACTUALIZACIÓN', module: 'vehiculos', recordId: v.plate,
        details: `Vehículo ${v.plate} actualizado${extra} en FIREBASE por ${firma(p)}`
      });
    }),

    eliminarVehiculo: (placa, version) => protegido(async () => {
      const p = exigirModulo('vehiculos');
      const canonica = normalizePlate(placa);
      if (!canonica) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
      const ref = doc(db, COLECCIONES.vehiculos, vehicleDocId(canonica));
      let fk = '';
      await runTransaction(db, async (tx) => {
        const actual = await tx.get(ref);
        if (!actual.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
        if (versionDoc(actual) !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        fk = txt(actual.data().fk_institucion_doc_id);
        tx.delete(ref);
      });
      return terminar(null, () => (fk ? regenerar([PAQUETE_VEHICULOS], () => publicarVehiculos(new Set([fk]))) : Promise.resolve([])), {
        action: 'ELIMINACIÓN', module: 'vehiculos', recordId: canonica,
        details: `Vehículo ${canonica} eliminado en FIREBASE por ${firma(p)}`
      });
    }),

    // --- catálogo de instituciones ---------------------------------------------

    listarInstituciones: () => protegido(async () => {
      exigirModulo('vehiculos');
      const [insts, crits, docs] = await Promise.all([
        institucionesDocs(true), listarTodo(COLECCIONES.vehiculosCriterios), listarTodo(COLECCIONES.vehiculosDocumentos)
      ]);
      const padres = new Map(insts.map((i) => [txt(i.docId), i]));
      return aInstitucionesAdmin(docsACatalogo(insts, crits, docs), padres);
    }),

    crearInstitucion: (entrada: EntradaInstitucion) => protegido(async () => {
      const p = exigirModulo('vehiculos');
      const v = validarInstitucion(entrada);
      const insts = await institucionesDocs(true);
      if (insts.some((i) => txt(i.id).trim() === v.nombre || txt(i.nombre).trim() === v.nombre)) {
        throw new ErrorDatos('duplicado', `Ya existe una institución con el nombre "${v.nombre}".`, { nombre: 'Ya existe una institución con este nombre.' });
      }
      const docs = institucionADocs({
        id: v.nombre, nombre: v.nombre, siglas: v.siglas, sector: v.sector,
        criterios: criteriosParaDocs(v), documentosPublicos: v.documentosPublicos
      });
      const [padre, ...hijos] = docs;
      if (!padre) throw new ErrorDatos('interno', MENSAJES.interno);
      const refPadre = doc(db, padre.collection, padre.id);
      // Fase 1: el padre (las reglas de los hijos verifican con exists() que ya exista).
      await runTransaction(db, async (tx) => {
        if ((await tx.get(refPadre)).exists()) {
          throw new ErrorDatos('duplicado', 'Ya existe una institución con un nombre equivalente (mismo identificador).', { nombre: 'Nombre equivalente a una institución existente.' });
        }
        tx.set(refPadre, { ...padre.data, updatedAt: serverTimestamp() });
      });
      // Fase 2: criterios y documentos.
      const lote = writeBatch(db);
      for (const h of hijos) lote.set(doc(db, h.collection, h.id), { ...h.data, updatedAt: serverTimestamp() });
      await lote.commit();
      cacheInstituciones = null;
      const leida = await leerInstitucion(v.nombre);
      const total = await contarVehiculosDe(leida.docId);
      const valor: InstitucionAdmin = { ...leida.json, docId: leida.docId, totalVehiculos: total, version: leida.version };
      return terminar(valor, () => regenerar([PAQUETE_VEHICULOS], () => publicarVehiculos(new Set([leida.docId]))), {
        action: 'CREACIÓN', module: 'vehiculos_instituciones', recordId: v.nombre,
        details: `Registro ID ${v.nombre} creado en FIREBASE por ${firma(p)}`
      });
    }),

    actualizarInstitucion: (id, entrada, version) => protegido(async () => {
      const p = exigirModulo('vehiculos');
      const actual = await leerInstitucion(id);
      if (actual.version !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
      // El nombre es el identificador: no cambia (igual que el panel heredado).
      const v = validarInstitucion({ ...entrada, nombre: actual.json.nombre });
      const deseados = institucionADocs({
        id: actual.json.id, nombre: actual.json.nombre, siglas: v.siglas, sector: v.sector,
        criterios: criteriosParaDocs(v, actual.json.criterios), documentosPublicos: v.documentosPublicos
      });
      const [padre, ...hijos] = deseados;
      if (!padre) throw new ErrorDatos('interno', MENSAJES.interno);
      const existentes = [
        ...actual.hijos.crits.map((d) => ({ col: COLECCIONES.vehiculosCriterios, d })),
        ...actual.hijos.docs.map((d) => ({ col: COLECCIONES.vehiculosDocumentos, d }))
      ];
      const deseadosPorRuta = new Map(hijos.map((h) => [`${h.collection}/${h.id}`, h]));
      const marcaLeida = marca(actual.padre.data());
      await runTransaction(db, async (tx) => {
        // El padre se reescribe siempre: su updatedAt es la marca de concurrencia de toda la institución.
        const refPadre = doc(db, padre.collection, padre.id);
        const vigente = await tx.get(refPadre);
        if (!vigente.exists() || marca(vigente.data()) !== marcaLeida) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        tx.set(refPadre, { ...padre.data, updatedAt: serverTimestamp() });
        for (const { col, d } of existentes) {
          const ruta = `${col}/${txt(d.docId)}`;
          const deseado = deseadosPorRuta.get(ruta);
          if (!deseado) tx.delete(doc(db, col, txt(d.docId)));
          else if (jsonEstable(deseado.data) === jsonEstable(d)) deseadosPorRuta.delete(ruta);
        }
        for (const h of deseadosPorRuta.values()) tx.set(doc(db, h.collection, h.id), { ...h.data, updatedAt: serverTimestamp() });
      });
      cacheInstituciones = null;
      const leida = await leerInstitucion(id);
      const previos = totalesDe(await paqueteActual(PAQUETE_VEHICULOS).catch(() => null));
      const valor: InstitucionAdmin = {
        ...leida.json, docId: leida.docId, version: leida.version,
        totalVehiculos: previos.get(leida.docId) ?? await contarVehiculosDe(leida.docId)
      };
      return terminar(valor, () => regenerar([PAQUETE_VEHICULOS], () => publicarVehiculos(new Set())), {
        action: 'ACTUALIZACIÓN', module: 'vehiculos_instituciones', recordId: actual.json.id,
        details: `Registro ID ${actual.json.id} actualizado en FIREBASE por ${firma(p)}`
      });
    }),

    eliminarInstitucion: (id, version) => protegido(async () => {
      const p = exigirModulo('vehiculos');
      const actual = await leerInstitucion(id);
      if (actual.version !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
      const total = await contarVehiculosDe(actual.docId);
      if (total > 0) {
        throw new ErrorDatos('validacion', `No se puede eliminar "${actual.json.nombre}": tiene ${total} vehículo(s) registrados. Reasígnelos o elimínelos primero.`);
      }
      const marcaLeida = marca(actual.padre.data());
      await runTransaction(db, async (tx) => {
        const refPadre = doc(db, COLECCIONES.vehiculosInstituciones, actual.docId);
        const vigente = await tx.get(refPadre);
        if (!vigente.exists() || marca(vigente.data()) !== marcaLeida) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        for (const d of actual.hijos.crits) tx.delete(doc(db, COLECCIONES.vehiculosCriterios, txt(d.docId)));
        for (const d of actual.hijos.docs) tx.delete(doc(db, COLECCIONES.vehiculosDocumentos, txt(d.docId)));
        tx.delete(refPadre);
      });
      cacheInstituciones = null;
      return terminar(null, () => regenerar([PAQUETE_VEHICULOS], () => publicarVehiculos(new Set())), {
        action: 'ELIMINACIÓN', module: 'vehiculos_instituciones', recordId: actual.json.id,
        details: `Registro ID ${actual.json.id} eliminado en FIREBASE por ${firma(p)}`
      });
    }),

    // --- visibilidad de páginas -----------------------------------------------

    leerVisibilidad: () => protegido(async () => {
      exigirModulo(['page-visibility', 'portal']);
      const v = docsAVisibilidad(await listarTodo(COLECCIONES.pagesVisibility));
      const estado: EstadoVisibilidad = {
        paginas: v.pages, catalogo: PAGINAS_PORTAL, actualizado: v.updatedAt, actualizadoPor: v.updatedBy
      };
      return estado;
    }),

    cambiarVisibilidad: (pagina, visible) => protegido(async () => {
      const p = exigirModulo(['page-visibility', 'portal']);
      if (!(PAGE_KEYS as readonly string[]).includes(pagina)) throw new ErrorDatos('validacion', `La página "${pagina}" no pertenece al catálogo configurable del portal.`);
      if (typeof visible !== 'boolean') throw new ErrorDatos('validacion', 'El valor de visibilidad debe ser verdadero o falso.');
      const d = visibilidadADocs({ pages: { [pagina]: visible }, updatedAt: ahora(), updatedBy: sesion.correoCuenta() })
        .find((x) => x.data.page_key === pagina);
      if (!d) throw new ErrorDatos('interno', MENSAJES.interno);
      await escribirDoc(d as unknown as DocPia);
      const estado = await api.leerVisibilidad();
      const titulo = PAGINAS_PORTAL.find((x) => x.clave === pagina)?.titulo ?? pagina;
      return terminar(estado, () => regenerar(['pages_visibility'], publicarVisibilidad), {
        action: 'ACTUALIZACIÓN', module: 'portal', target: 'pages_visibility (FIREBASE)', recordId: pagina,
        details: `Visibilidad de páginas actualizada (${titulo}: ${visible ? 'Visible' : 'Oculta'}) por ${firma(p)}`
      });
    }),

    // --- usuarios ----------------------------------------------------------------

    listarUsuarios: () => protegido(async () => {
      exigir(esAdmin(perfil()), 'Solo un administrador puede ver los usuarios.');
      const snap = await getDocs(query(collection(db, COLECCIONES.usersRoles), orderBy(documentId()), limit(TAMANO_PAGINA_MAXIMO)));
      return snap.docs.map(aUsuarioAdmin).sort((a, b) => a.indiceOperador - b.indiceOperador);
    }),

    crearUsuario: (entrada) => protegido(async () => {
      const p = perfil();
      exigir(esAdmin(p), 'Solo un administrador puede crear usuarios.');
      const v = validarUsuarioNuevo(entrada);
      const existentes = await api.listarUsuarios();
      if (existentes.some((u) => u.email === v.email)) {
        throw new ErrorDatos('duplicado', `El usuario ${v.email} ya existe en el panel.`, { email: 'Este correo ya tiene usuario en el panel.' });
      }
      const uid = await crearCuentaAcceso(s, v.email, v.contrasena);
      const indice = existentes.reduce((m, u) => Math.max(m, u.indiceOperador), 0) + 1;
      const d = usuarioADoc(uid, {
        email: v.email, displayName: v.nombre, role: v.rol, modules: v.modulos, status: 'active', operatorIndex: indice, updatedAt: ahora()
      });
      try {
        await escribirDoc(d as unknown as DocPia);
      } catch (err) {
        const e = aErrorDatos(err);
        throw new ErrorDatos(e.codigo, `Se creó la cuenta de acceso de ${v.email}, pero no su rol en el panel (${e.message}). La cuenta no tiene acceso; vuelva a intentarlo desde la consola o pida soporte.`);
      }
      const valor = aUsuarioAdmin(await getDoc(doc(db, d.collection, d.id)));
      return terminar(valor, () => Promise.resolve([]), {
        action: 'CREACIÓN DE USUARIO', module: 'users', target: 'pia_users_roles (FIREBASE)', recordId: v.email,
        details: `Usuario ${v.email} creado con rol ${v.rol} y módulos: ${v.modulos.length ? v.modulos.join(', ') : 'todos'}`
      });
    }),

    actualizarUsuario: (uid, cambios, version) => protegido(async () => {
      const p = perfil();
      exigir(esAdmin(p), 'Solo un administrador puede modificar usuarios.');
      const c = validarCambiosUsuario(cambios);
      if (uid === p.uid && c.rol !== undefined && c.rol !== 'admin') throw new ErrorDatos('validacion', 'No puede quitarse a sí mismo el rol de administrador.');
      if (uid === p.uid && c.estado === 'inactive') throw new ErrorDatos('validacion', 'No puede desactivar su propia cuenta.');
      const ref = doc(db, COLECCIONES.usersRoles, uid);
      let antes: PerfilOperador | null = null;
      await runTransaction(db, async (tx) => {
        const actual = await tx.get(ref);
        if (!actual.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
        if (versionDoc(actual) !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        const a = docAPerfil({ ...actual.data(), docId: uid });
        antes = a;
        const d = usuarioADoc(uid, {
          email: a.email, displayName: c.nombre ?? a.nombre, role: c.rol ?? a.rol, modules: c.modulos ?? a.modulos,
          status: c.estado ?? a.estado, operatorIndex: a.indiceOperador, updatedAt: ahora()
        });
        tx.set(ref, { ...d.data, updatedAt: serverTimestamp() });
      });
      const a = antes as PerfilOperador | null;
      const valor = aUsuarioAdmin(await getDoc(ref));
      if (uid === p.uid) await sesion.recargarPerfil();
      let accion = 'ACTUALIZACIÓN DE USUARIO';
      let detalle = `Usuario ${valor.email} actualizado`;
      if (a && c.estado !== undefined && c.estado !== a.estado) {
        accion = c.estado === 'active' ? 'ACTIVACIÓN DE USUARIO' : 'DESACTIVACIÓN DE USUARIO';
        detalle = `Usuario ${valor.email} ${c.estado === 'active' ? 'activado' : 'desactivado'}`;
      } else if (a && c.rol !== undefined && c.rol !== a.rol) {
        accion = 'ACTUALIZACIÓN DE ROL';
        detalle = `Rol de ${valor.email}: ${c.rol}`;
      } else if (c.modulos !== undefined) {
        accion = 'ACTUALIZACIÓN DE PERMISOS';
        detalle = `Módulos de ${valor.email}: ${c.modulos.length ? c.modulos.join(', ') : 'todos'}`;
      }
      return terminar(valor, () => Promise.resolve([]), {
        action: accion, module: 'users', target: 'pia_users_roles (FIREBASE)', recordId: valor.email, details: detalle
      });
    }),

    enviarRestablecimiento: (uid) => protegido(async () => {
      exigir(esAdmin(perfil()), 'Solo un administrador puede enviar restablecimientos.');
      const snap = await getDoc(doc(db, COLECCIONES.usersRoles, uid));
      if (!snap.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
      const correo = txt(snap.data().email);
      try {
        await sendPasswordResetEmail(s.auth, correo);
      } catch {
        throw new ErrorDatos('sin-conexion', 'No fue posible enviar el correo de restablecimiento. Intente de nuevo.');
      }
      return terminar(null, () => Promise.resolve([]), {
        action: 'RESTABLECIMIENTO DE CONTRASEÑA', module: 'users', target: 'pia_users_roles (FIREBASE)', recordId: correo,
        details: `Correo de restablecimiento enviado a ${correo}`
      });
    }),

    eliminarUsuario: (uid, version) => protegido(async () => {
      const p = perfil();
      exigir(esAdmin(p), 'Solo un administrador puede quitar usuarios.');
      if (uid === p.uid) throw new ErrorDatos('validacion', 'No puede eliminar su propia cuenta.');
      const ref = doc(db, COLECCIONES.usersRoles, uid);
      let correo = '';
      await runTransaction(db, async (tx) => {
        const actual = await tx.get(ref);
        if (!actual.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
        if (versionDoc(actual) !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        correo = txt(actual.data().email);
        tx.delete(ref);
      });
      return terminar(null, () => Promise.resolve([]), {
        action: 'ELIMINACIÓN DE USUARIO', module: 'users', target: 'pia_users_roles (FIREBASE)', recordId: correo,
        details: `Usuario ${correo} eliminado del panel. ${NOTA_CUENTA}`
      });
    }),

    // --- bitácora ----------------------------------------------------------------

    listarBitacora: ({ tamano = 100, antesDe = null } = {}) => protegido(async () => {
      exigirModulo('audit');
      const n = Math.max(1, Math.min(TAMANO_PAGINA_MAXIMO - 1, Math.trunc(tamano)));
      const partes: QueryConstraint[] = [orderBy('timestamp_iso', 'desc'), orderBy(documentId(), 'desc')];
      if (antesDe) {
        const corte = antesDe.lastIndexOf('|');
        partes.push(startAfter(antesDe.slice(0, corte), antesDe.slice(corte + 1)));
      }
      partes.push(limit(n + 1));
      const snap = await getDocs(query(collection(db, COLECCIONES.auditLogs), ...partes));
      const docs = snap.docs.slice(0, n);
      const ultimo = docs[docs.length - 1];
      const pagina: Pagina<EntradaBitacora> = {
        elementos: docs.map((d) => docABitacora(d.data())),
        siguiente: snap.size > n && ultimo ? `${txt(ultimo.data().timestamp_iso)}|${ultimo.id}` : null
      };
      return pagina;
    }),

    // --- publicación y exportación -------------------------------------------------

    publicar: (claves) => protegido(async () => {
      const p = perfil();
      const pedidas = [...new Set(claves)].filter(isBundleKey);
      const permitidas = pedidas.filter((k) => puedePublicar(p, k));
      const fallidas = await regenerar(permitidas, publicarClave);
      return { publicados: permitidas.filter((k) => !fallidas.includes(k)), pendientes: [...pendientes] };
    }),

    republicarTodo: () => protegido(async () => {
      const p = perfil();
      exigir(esAdmin(p), 'Solo un administrador puede republicar todos los datos públicos.');
      const fallidas = await regenerar(BUNDLE_KEYS, publicarClave);
      const publicados = BUNDLE_KEYS.filter((k) => !fallidas.includes(k));
      await bitacora({
        action: 'PUBLICACIÓN', module: 'portal', recordId: 'published_data',
        details: `Se regeneraron ${publicados.length} de ${BUNDLE_KEYS.length} paquetes públicos desde las colecciones relacionales.`
      });
      return { publicados, pendientes: [...pendientes] };
    }),

    exportarTodo: () => protegido(async () => {
      const p = perfil();
      const conjuntos = Object.entries(CONJUNTOS_EXPORTACION).filter(([, [, mods]]) => !mods || puedeGestionar(p, mods));
      const cols = [...new Set(conjuntos.flatMap(([, [c]]) => c))];
      const leidas = await Promise.all(cols.map((c) => listarTodo(c)));
      const porColeccion = Object.fromEntries(cols.map((c, i) => [c, leidas[i] ?? []]));
      return {
        exportedAt: ahora(),
        exportedBy: sesion.correoCuenta(),
        ...conjuntosExportacion(porColeccion, conjuntos.map(([n]) => n))
      };
    }),

    // --- directorio, canales y configuración de canales (./directorio-canales.ts) ---
    ...crearOperacionesDirectorioCanales({
      db, exigirModulo, protegido, listarTodo, escribirDoc, regenerar, terminar, firma,
      correoCuenta: () => sesion.correoCuenta()
    }),

    // --- tableros, riesgo en la mira y métricas del portal (./tableros-riesgo-metricas.ts) ---
    ...operacionesTRM({ db, exigirModulo, protegido, listarTodo, escribirDoc, regenerar, terminar, firma }),

    // --- textos, KPIs/imágenes de fondo y guía multilingüe ---
    resumenTextos: async (...a: Parameters<AdminData['resumenTextos']>) => (await textosFb()).resumenTextos(...a),
    leerTextos: async (...a: Parameters<AdminData['leerTextos']>) => (await textosFb()).leerTextos(...a),
    guardarTextos: async (...a: Parameters<AdminData['guardarTextos']>) => (await textosFb()).guardarTextos(...a),
    restaurarTextos: async (...a: Parameters<AdminData['restaurarTextos']>) => (await textosFb()).restaurarTextos(...a),
    leerUiModulo: async (...a: Parameters<AdminData['leerUiModulo']>) => (await uiFb()).leerUiModulo(...a),
    guardarKpis: async (...a: Parameters<AdminData['guardarKpis']>) => (await uiFb()).guardarKpis(...a),
    guardarFondos: async (...a: Parameters<AdminData['guardarFondos']>) => (await uiFb()).guardarFondos(...a),
    guardarImagenSeccion: async (...a: Parameters<AdminData['guardarImagenSeccion']>) => (await uiFb()).guardarImagenSeccion(...a),
    restaurarUi: async (...a: Parameters<AdminData['restaurarUi']>) => (await uiFb()).restaurarUi(...a),
    leerMultilingue: async (...a: Parameters<AdminData['leerMultilingue']>) => (await multiFb()).leerMultilingue(...a),
    guardarGuiaPortal: async (...a: Parameters<AdminData['guardarGuiaPortal']>) => (await multiFb()).guardarGuiaPortal(...a),
    guardarGuiaCanales: async (...a: Parameters<AdminData['guardarGuiaCanales']>) => (await multiFb()).guardarGuiaCanales(...a),
    guardarDiccionario: async (...a: Parameters<AdminData['guardarDiccionario']>) => (await multiFb()).guardarDiccionario(...a),
    restaurarMultilingue: async (...a: Parameters<AdminData['restaurarMultilingue']>) => (await multiFb()).restaurarMultilingue(...a),
    leerTextosIdioma: async (...a: Parameters<AdminData['leerTextosIdioma']>) => (await tradFb()).leerTextosIdioma(...a),
    guardarTexto: async (...a: Parameters<AdminData['guardarTexto']>) => (await tradFb()).guardarTexto(...a),
    aplicarCambiosTextos: async (...a: Parameters<AdminData['aplicarCambiosTextos']>) => (await tradFb()).aplicarCambiosTextos(...a),
    republicarTextos: async (...a: Parameters<AdminData['republicarTextos']>) => (await tradFb()).republicarTextos(...a),

    pendientes: () => [...pendientes],
    alCambiarPendientes(oyente) {
      oyentesPendientes.add(oyente);
      return () => { oyentesPendientes.delete(oyente); };
    }
  };
  return api;
}
