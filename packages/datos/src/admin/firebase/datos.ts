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
  collection, doc, documentId, endBefore, getCount, getDoc, getDocs, limit, orderBy, query,
  serverTimestamp, setDoc, startAfter, startAt, Timestamp, where,
  type DocumentData, type DocumentSnapshot, type Firestore, type QueryConstraint
} from 'firebase/firestore/lite';
import { sendPasswordResetEmail } from 'firebase/auth';
import { normalizePlate, plateCandidates, vehicleDocId } from '../../placa';
import { parseBundleDoc, sectorMapFromInstitutions, vehicleDocToJson, vehiculoInstitucionDocId } from '../../firebase/modelo';
import { BUNDLE_KEYS, PAGE_KEYS, isBundleKey, type BundleKey } from '../../tipos';
import { CRITERIOS_VEHICULARES } from '../../vehiculos';
import {
  COLECCIONES, COLECCION_PAQUETES, COLECCION_PUBLICACION_PENDIENTE, NOMBRES_PAQUETE, PAGINAS_PORTAL, TAMANO_PAGINA_MAXIMO,
  TITULOS_CRITERIOS, nombreModuloAsignable, pantallaDePaquete, type ClaveModulo
} from '../constantes';
import { alfabetoVehiculos, contarPorPrefijo } from '../conteo';
import { ErrorDatos, MENSAJES, aErrorDatos } from '../errores';
import { MAX_PLACAS_SIN_TIPO, busquedaPlaca, visibilidadDePaquete } from '../busqueda-placa';
import { CONJUNTOS_EXPORTACION, CONJUNTO_FLOTA, conjuntosExportables, conjuntosExportacion, puedeExportar } from '../conjuntos';
import {
  docABitacora, docAInstitucion, docAPerfil, docsACatalogo, docsAVisibilidad, institucionADocs,
  paqueteADoc, usuarioADoc, vehiculoADoc, visibilidadADocs, type DocPia, type EntradaBitacora, type InstitucionCatalogo
} from '../modelo';
import { ETIQUETAS_ROL, NOMBRES_PANTALLA, esAdmin, puedeGestionar, puedePublicar, rolBitacora, type PerfilOperador } from '../permisos';
import { nombreConSiglas } from '../bitacora';
import { inicioDiaGuatemala } from '../auditoria';
import { resumenCicloRiesgo } from '../riesgo';
import { jsonEstable, versionDe } from '../utilidades';
import { crearAuditoria, type EntradaAuditoria } from './auditoria';
import {
  validarCambiosUsuario, validarInstitucion, validarVehiculo,
  type EntradaInstitucion, type InstitucionValidada
} from '../validacion';
import type {
  AdminData, ConteoResumen, EstadoCuota, EstadoVisibilidad, FiltroBitacora, FiltroVehiculos, InstitucionAdmin, Pagina,
  PublicacionPendiente, ResultadoEscritura, ResumenTablero, UsuarioAdmin, VehiculoAdmin, VerificacionPaquete
} from '../admin-data';
import { compararPaquete } from '../verificacion';
import { MAX_EXPORTACION_BITACORA } from '../admin-data';
import { serviciosFirebase, type ConfigAdminFirebase } from './app';
import { crearAltaUsuario } from './alta-usuario';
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
// Publicación pendiente: en Firestore (pia_publicacion_pendiente/{clave}, la ven todos los usuarios con
// el módulo y los administradores) y, como respaldo si ni eso se pudo escribir, en esta pestaña
// (memoria + sessionStorage; solo claves de paquete, nada sensible).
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

/** El paquete cambió entre que se leyeron sus fuentes y se iba a escribir: se vuelve a generar. */
class PaqueteCambiado extends Error {}

/** El conteo de la bitácora necesitaba más consultas que su presupuesto. */
class PresupuestoAgotado extends Error {}

/** Consultas de conteo por grupo de la bitácora (cada una 1 lectura; ~10 000 entradas por grupo). */
const PRESUPUESTO_CONTEO = 40;
/** Fecha mínima de la bitácora sin filtro de fechas (antes no hay entradas del PIA). */
const INICIO_BITACORA_MS = Date.UTC(2020, 0, 1);

/** Filtro en palabras para el detalle de la exportación. */
function describirFiltro(f: FiltroBitacora): string {
  const partes: string[] = [];
  if (f.modulos?.length) partes.push(`pantalla ${f.modulos.join('/')}`);
  if (f.acciones?.length) partes.push(`acción ${f.acciones.join('/')}`);
  if (f.usuario) partes.push(`usuario ${f.usuario}`);
  if (f.desde || f.hasta) partes.push(`fechas ${f.desde || '…'} a ${f.hasta || '…'}`);
  return partes.length ? partes.join('; ') : 'ninguno';
}

/** Intentos de regenerar un paquete cuando otro operador lo publicó a la vez. */
const INTENTOS_PUBLICAR = 3;
/** Releer las marcas de publicación pendiente a lo sumo cada minuto (al volver a la pestaña). */
const RELEER_PENDIENTES_MS = 60_000;

export function createFirebaseAdminData(cfg: ConfigAdminFirebase, sesion: SesionAdmin): AdminData {
  const s = serviciosFirebase(cfg);
  const db: Firestore = s.db;
  // Alta de usuarios con la función del servidor (el navegador no crea cuentas: registro cerrado).
  const alta = crearAltaUsuario(s, (e) => bitacora(e));
  const pendientes = leerPendientes();
  const persistidas = new Map<BundleKey, PublicacionPendiente>();
  let persistidasLeidas = 0;
  const oyentesPendientes = new Set<(c: BundleKey[]) => void>();
  let cuota: EstadoCuota = { agotada: false, desde: '' };
  const oyentesCuota = new Set<(e: EstadoCuota) => void>();
  /** Marca (updatedAt) que tenía cada paquete cuando se empezó a regenerar (control optimista). */
  const marcasEsperadas = new Map<string, string>();
  /** «Verificar publicación»: mientras no es null, los paquetes se capturan aquí en lugar de escribirse. */
  let capturaPaquetes: Map<string, DocPia> | null = null;
  /** «Verificar publicación»: documentos leídos al recalcular (null fuera de la verificación). */
  let lecturasVerificacion: number | null = null;
  let cacheInstituciones: { en: number; docs: Obj[] } | null = null;

  // --- utilidades internas ---------------------------------------------------

  function perfil(): PerfilOperador {
    const p = sesion.perfil();
    if (!p) throw new ErrorDatos('sesion', MENSAJES.sesion);
    return p;
  }

  const auditoria = crearAuditoria(db, () => {
    const p = perfil();
    return { uid: p.uid, email: sesion.correoCuenta(), role: rolBitacora(p) };
  });

  function exigir(condicion: boolean, mensaje = 'Su cuenta no tiene permiso para esta operación.'): void {
    if (!condicion) throw new ErrorDatos('permiso', mensaje);
  }

  function exigirModulo(claves: ClaveModulo | readonly ClaveModulo[]): PerfilOperador {
    const p = perfil();
    exigir(puedeGestionar(p, claves), 'Su cuenta no tiene asignado este módulo.');
    return p;
  }

  /** Pendientes que ve esta cuenta: las de esta pestaña y las guardadas de los paquetes que puede publicar. */
  function listaPendientes(): BundleKey[] {
    const p = sesion.perfil();
    const visibles = [...persistidas.keys()].filter((k) => esAdmin(p) || puedePublicar(p, k));
    return [...new Set([...pendientes, ...visibles])].sort();
  }

  function notificarPendientes(): void {
    try { almacen()?.setItem(CLAVE_PENDIENTES, JSON.stringify([...pendientes])); } catch { /* sin almacenamiento */ }
    const lista = listaPendientes();
    for (const o of oyentesPendientes) o(lista);
  }

  /** Relee las marcas guardadas (una consulta; sin marcas cobra 1 lectura). */
  async function releerPendientes(): Promise<void> {
    if (!sesion.perfil()) return;
    persistidasLeidas = Date.now();
    try {
      const snap = await getDocs(query(collection(db, COLECCION_PUBLICACION_PENDIENTE), limit(100)));
      persistidas.clear();
      for (const d of snap.docs) {
        if (!isBundleKey(d.id)) continue;
        const t = d.data().updatedAt as unknown;
        persistidas.set(d.id, {
          clave: d.id,
          desde: t instanceof Timestamp ? t.toDate().toISOString() : '',
          por: txt(d.data().marcado_por)
        });
      }
      notificarPendientes();
    } catch (err) {
      fijarCuota(aErrorDatos(err).codigo === 'cuota');
    }
  }

  /** Deja la marca en Firestore para que la vea todo el panel; si no se puede, queda en esta pestaña. */
  async function marcarPendiente(clave: BundleKey): Promise<void> {
    pendientes.add(clave);
    try {
      await setDoc(doc(db, COLECCION_PUBLICACION_PENDIENTE, clave), {
        docId: clave, marcado_por: sesion.correoCuenta(), updatedAt: serverTimestamp()
      });
      persistidas.set(clave, { clave, desde: ahora(), por: sesion.correoCuenta() });
    } catch { /* sin red o sin cuota: queda la marca de esta pestaña */ }
  }

  function fijarCuota(agotada: boolean): void {
    if (agotada === cuota.agotada) return;
    cuota = { agotada, desde: agotada ? ahora() : '' };
    for (const o of oyentesCuota) o(cuota);
  }

  async function protegido<T>(fn: () => Promise<T>): Promise<T> {
    try {
      const r = await fn();
      fijarCuota(false);
      return r;
    } catch (err) {
      const e = aErrorDatos(err);
      if (e.codigo === 'cuota') fijarCuota(true);
      // Las reglas lo rechazaron: puede que un administrador haya desactivado la cuenta o cambiado sus
      // módulos mientras trabajaba. Se relee el perfil: si ya no tiene acceso, la sesión se cierra con
      // el motivo (pantalla de ingreso); si cambió de módulos, el menú se actualiza.
      if (e.codigo === 'permiso') await sesion.recargarPerfil().catch(() => undefined);
      throw e;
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
      if (lecturasVerificacion !== null) lecturasVerificacion += Math.max(1, snap.size);
      for (const d of snap.docs) out.push({ ...d.data(), docId: d.id });
      if (snap.size < TAMANO_PAGINA_MAXIMO) break;
      ultimo = snap.docs[snap.docs.length - 1]?.id ?? null;
    }
    return out;
  }

  /**
   * Escribe un paquete público. En una transacción: comprueba que nadie lo publicó desde que se empezó
   * a regenerar (si no, PaqueteCambiado y `regenerar` lo vuelve a armar con datos frescos), lo escribe
   * y borra su marca de publicación pendiente (las reglas solo dejan borrarla junto con el paquete).
   */
  async function escribirPaquete(d: DocPia): Promise<void> {
    if (capturaPaquetes) { capturaPaquetes.set(d.id, d); return; }
    const ref = doc(db, COLECCION_PAQUETES, d.id);
    const refMarca = doc(db, COLECCION_PUBLICACION_PENDIENTE, d.id);
    const esperada = marcasEsperadas.get(d.id);
    const nombre = (NOMBRES_PAQUETE as Readonly<Record<string, string>>)[d.id] ?? d.id;
    // Toda escritura de un paquete lleva su entrada de bitácora en la misma operación (las reglas lo
    // exigen, hallazgo A01-04/A09-01): una entrada PUBLICACIÓN por paquete, bajo su pantalla.
    await auditoria.transaccion(async (tx) => {
      const actual = await tx.get(ref);
      if (esperada !== undefined && marca(actual.data()) !== esperada) throw new PaqueteCambiado();
      const marcaPendiente = await tx.get(refMarca);
      tx.set(ref, { ...d.data, updatedAt: serverTimestamp() });
      if (marcaPendiente.exists()) tx.delete(refMarca);
    }, {
      action: 'PUBLICACIÓN', module: pantallaDePaquete(d.id), target: `Sitio público · ${nombre}`,
      details: `Paquete público «${nombre}» (${d.id}) regenerado desde las colecciones por ${firma(perfil())}.`
    });
  }

  /**
   * Escritura directa de un documento SIN bitácora: solo paquetes públicos (los datos se escriben con
   * auditoria.transaccion, que anota el cambio en la misma operación).
   */
  async function escribirDoc(d: DocPia): Promise<void> {
    if (d.collection !== COLECCION_PAQUETES) throw new Error(`Escritura sin bitácora no permitida: ${d.collection}`);
    await escribirPaquete(d);
  }

  /** Registra en la bitácora una entrada sin cambio de datos; false si no se pudo. */
  async function bitacora(e: EntradaAuditoria): Promise<boolean> {
    try {
      await auditoria.registrar(e);
      return true;
    } catch {
      return false;
    }
  }

  /** Quién hizo el cambio, para el detalle de la bitácora: «Unidad de Transparencia (N.º 3)». */
  function firma(p: PerfilOperador): string {
    return `${p.nombre || p.email} (N.º ${p.indiceOperador})`;
  }

  /**
   * Regenera paquetes. Control optimista: se toma la marca del paquete antes de leer sus fuentes y se
   * comprueba al escribir; si otro operador publicó en medio, se vuelve a generar (hasta 3 veces). Así
   * el último en publicar siempre leyó después del último cambio. Lo que falla queda marcado como
   * pendiente (en Firestore, para todo el panel).
   */
  async function regenerar(claves: readonly BundleKey[], regenerador: (k: BundleKey) => Promise<void>): Promise<BundleKey[]> {
    const fallidas: BundleKey[] = [];
    for (const k of claves) {
      let ok = false;
      for (let intento = 0; intento < INTENTOS_PUBLICAR && !ok; intento++) {
        try {
          marcasEsperadas.set(k, marca((await getDoc(doc(db, COLECCION_PAQUETES, k))).data()));
          await regenerador(k);
          ok = true;
        } catch (err) {
          if (!(err instanceof PaqueteCambiado)) {
            if (aErrorDatos(err).codigo === 'cuota') fijarCuota(true);
            break;
          }
        } finally {
          marcasEsperadas.delete(k);
        }
      }
      if (ok) {
        pendientes.delete(k);
        persistidas.delete(k);
      } else {
        fallidas.push(k);
        await marcarPendiente(k);
      }
    }
    notificarPendientes();
    return fallidas;
  }

  /** Después de guardar (la bitácora ya se escribió con el cambio): publica y arma el resultado. */
  async function terminar<T>(valor: T, publicar: () => Promise<BundleKey[]>): Promise<ResultadoEscritura<T>> {
    const espacios = auditoria.tomarNormalizados();
    const publicacionPendiente = await publicar();
    return { valor, publicacionPendiente, bitacoraFallida: false, ...(espacios.length ? { espaciosNormalizados: espacios } : {}) };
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
      if (lecturasVerificacion !== null) lecturasVerificacion += 1; // un conteo cobra al menos una lectura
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
    db, perfil, exigirModulo, correo: () => sesion.correoCuenta(), firma, protegido, listarTodo, escribirDoc, regenerar, terminar,
    transaccion: auditoria.transaccion, bitacora
  };
  // Carga diferida: los catálogos generados (textos del sitio, guía por defecto) pesan cientos de KB
  // y solo los necesitan estas tres pantallas y la regeneración de sus paquetes.
  const perezoso = <T,>(cargar: () => Promise<T>) => { let p: Promise<T> | null = null; return () => (p ??= cargar()); };
  const textosFb = perezoso(() => import('./textos').then((m) => m.crearTextosFirebase(ctxEscritura)));
  const uiFb = perezoso(() => import('./ui-config').then((m) => m.crearUiConfigFirebase(ctxEscritura)));
  const multiFb = perezoso(() => import('./multilingue').then((m) => m.crearMultilingueFirebase(ctxEscritura)));
  const tradFb = perezoso(() => import('./traducciones').then((m) => m.crearTraduccionesFirebase(ctxEscritura)));

  // ===========================================================================

  function alVolver(): void {
    if (Date.now() - persistidasLeidas >= RELEER_PENDIENTES_MS) void releerPendientes();
  }

  // --- bitácora: consultas con filtro ---------------------------------------------

  /** Filtros de la consulta (sin orden ni fechas). */
  function filtrosBitacora(f: FiltroBitacora): QueryConstraint[] {
    const partes: QueryConstraint[] = [];
    const modulos = [...new Set(f.modulos ?? [])].filter(Boolean).slice(0, 3);
    const acciones = [...new Set(f.acciones ?? [])].filter(Boolean).slice(0, 10);
    if (modulos.length === 1) partes.push(where('module', '==', modulos[0]));
    else if (modulos.length > 1) partes.push(where('module', 'in', modulos));
    if (acciones.length === 1) partes.push(where('action', '==', acciones[0]));
    else if (acciones.length > 1) partes.push(where('action', 'in', acciones));
    const usuario = (f.usuario ?? '').trim().toLowerCase();
    if (usuario) partes.push(where('user_email', '==', usuario));
    return partes;
  }

  /** Rango [desde, hasta) en milisegundos (fechas de Guatemala, «hasta» inclusive). */
  function rangoBitacora(f: FiltroBitacora): [number, number] {
    const desde = f.desde ? inicioDiaGuatemala(f.desde) : null;
    const hasta = f.hasta ? inicioDiaGuatemala(f.hasta) : null;
    return [desde ? desde.getTime() : INICIO_BITACORA_MS, hasta ? hasta.getTime() + 86_400_000 : Date.now() + 86_400_000];
  }

  async function paginaBitacora(f: FiltroBitacora, n: number, antesDe: string | null): Promise<Pagina<EntradaBitacora>> {
    const [desde, hasta] = rangoBitacora(f);
    const partes: QueryConstraint[] = [
      ...filtrosBitacora(f),
      where('updatedAt', '>=', Timestamp.fromMillis(desde)), where('updatedAt', '<', Timestamp.fromMillis(hasta)),
      orderBy('updatedAt', 'desc'), orderBy(documentId(), 'desc')
    ];
    if (antesDe) {
      const corte = antesDe.indexOf('|');
      const ms = Number(antesDe.slice(0, corte));
      if (Number.isFinite(ms)) partes.push(startAfter(Timestamp.fromMillis(ms), antesDe.slice(corte + 1)));
    }
    partes.push(limit(n + 1));
    const snap = await getDocs(query(collection(db, COLECCIONES.auditLogs), ...partes));
    const docs = snap.docs.slice(0, n);
    const ultimo = docs[docs.length - 1];
    const t = ultimo?.data().updatedAt as unknown;
    return {
      elementos: docs.map((d) => docABitacora(d.data())),
      siguiente: snap.size > n && ultimo && t instanceof Timestamp ? `${t.toMillis()}|${ultimo.id}` : null
    };
  }

  /**
   * Cuenta las entradas del filtro con consultas de conteo de hasta 500 (las reglas exigen `limit`);
   * si una llega al tope, se parte el rango de fechas en dos. Cada consulta cobra 1 lectura. null si
   * hacen falta más de PRESUPUESTO_CONTEO consultas.
   */
  async function contarBitacoraEn(f: FiltroBitacora): Promise<number | null> {
    const base = filtrosBitacora(f);
    let presupuesto = PRESUPUESTO_CONTEO;
    const contar = async (desde: number, hasta: number): Promise<number> => {
      if (presupuesto-- <= 0) throw new PresupuestoAgotado();
      const q = query(collection(db, COLECCIONES.auditLogs), ...base,
        where('updatedAt', '>=', Timestamp.fromMillis(desde)), where('updatedAt', '<', Timestamp.fromMillis(hasta)),
        // Mismo orden que el listado: usa los mismos índices compuestos (firestore.indexes.json).
        orderBy('updatedAt', 'desc'), orderBy(documentId(), 'desc'), limit(TAMANO_PAGINA_MAXIMO));
      const c = (await getCount(q)).data().count;
      if (c < TAMANO_PAGINA_MAXIMO || hasta - desde <= 1) return c;
      const mitad = Math.floor((desde + hasta) / 2);
      return (await contar(desde, mitad)) + (await contar(mitad, hasta));
    };
    try {
      return await contar(...rangoBitacora(f));
    } catch (e) {
      if (e instanceof PresupuestoAgotado) return null;
      throw e;
    }
  }

  const api: AdminData = {
    motor: 'firebase',

    resumen: () => protegido(async () => {
      const p = perfil();
      const conError = new Set<ConteoResumen>();
      const anotarError = (k: ConteoResumen) => (err: unknown) => {
        conError.add(k);
        if (aErrorDatos(err).codigo === 'cuota') fijarCuota(true);
        return null;
      };
      const leerConteo = async (clave: BundleKey, k: ConteoResumen): Promise<{ n: number | null; payload: unknown }> => {
        try {
          const snap = await getDoc(doc(db, COLECCION_PAQUETES, clave));
          if (!snap.exists()) return { n: null, payload: null };
          const n = Number(snap.data().itemCount);
          return { n: Number.isFinite(n) ? n : null, payload: clave === 'riesgo' ? parseBundleDoc(snap.data()) : null };
        } catch (err) {
          anotarError(k)(err);
          return { n: null, payload: null };
        }
      };
      const [directorio, canales, tableros, riesgo, instVeh] = await Promise.all([
        leerConteo('directorio', 'instituciones'), leerConteo('canales', 'canales'), leerConteo('tableros', 'tableros'),
        leerConteo('riesgo', 'riesgo'), leerConteo(PAQUETE_VEHICULOS, 'institucionesVehiculos')
      ]);
      // Riesgo: instituciones del ciclo vigente (el heredado fijaba 2025; ver resumenCicloRiesgo).
      const cicloRiesgo = resumenCicloRiesgo(riesgo.payload, riesgo.n);
      const [vehiculos, usuariosActivos, actividad] = await Promise.all([
        puedeGestionar(p, 'vehiculos') ? contarVehiculos().catch(anotarError('vehiculos')) : Promise.resolve(null),
        esAdmin(p)
          ? listarTodo(COLECCIONES.usersRoles).then((l) => l.filter((u) => u.status === 'active').length).catch(anotarError('usuariosActivos'))
          : Promise.resolve(null),
        puedeGestionar(p, 'audit') ? api.listarBitacora({ tamano: 7 }).then((r) => r.elementos).catch(() => []) : Promise.resolve([])
      ]);
      const resumen: ResumenTablero = {
        instituciones: directorio.n, canales: canales.n, tableros: tableros.n,
        riesgo: cicloRiesgo.total, cicloRiesgo: cicloRiesgo.ciclo,
        institucionesVehiculos: instVeh.n, vehiculos, usuariosActivos, actividadReciente: actividad,
        conError: [...conError]
      };
      return resumen;
    }),

    // --- vehículos -----------------------------------------------------------

    // Búsqueda tolerante (../busqueda-placa.ts). Lecturas en el peor caso, por página:
    // - con tipo («O-12», «O-123ABC»): la consulta por rango (≤ tamano + 1 documentos) y, si el texto es
    //   una placa M/MO completa, 1 lectura puntual de la otra lectura (M <-> MO), solo en la 1.ª página;
    // - número sin tipo («123ABC»): UNA consulta `in` sobre ≤ 14 ids (TIPOS_PLACA_CONOCIDOS de placa.ts), que
    //   cobra los documentos encontrados (mínimo 1); sin paginación.
    // El catálogo de instituciones sale del caché de 60 s (institucionesDocs).
    buscarVehiculos: (filtro: FiltroVehiculos = {}) => protegido(async () => {
      exigirModulo('vehiculos');
      const tamano = Math.max(1, Math.min(100, Math.trunc(filtro.tamano ?? 25)));
      const busqueda = busquedaPlaca(filtro.prefijoPlaca);
      const deLaInstitucion = (d: DocumentSnapshot) =>
        !filtro.institucionDocId || d.data()?.fk_institucion_doc_id === filtro.institucionDocId;

      if (busqueda.modo === 'sin-tipo') {
        if (filtro.despuesDe) return { elementos: [], siguiente: null } satisfies Pagina<VehiculoAdmin>;
        const ids = busqueda.placas.map(vehicleDocId).filter(Boolean);
        const q = query(collection(db, COLECCIONES.vehiculos), where(documentId(), 'in', ids), limit(MAX_PLACAS_SIN_TIPO));
        const [snap, insts] = await Promise.all([getDocs(q), institucionesDocs()]);
        const docs = snap.docs.filter(deLaInstitucion).sort((a, b) => a.id.localeCompare(b.id));
        return { elementos: docs.map((d) => aVehiculoAdmin(d, insts)), siguiente: null } satisfies Pagina<VehiculoAdmin>;
      }

      const prefijo = busqueda.modo === 'prefijo' ? busqueda.prefijo : '';
      const partes: QueryConstraint[] = [];
      if (filtro.institucionDocId) partes.push(where('fk_institucion_doc_id', '==', filtro.institucionDocId));
      partes.push(orderBy(documentId()));
      if (filtro.despuesDe) partes.push(startAfter(filtro.despuesDe));
      else if (prefijo) partes.push(startAt(`veh_${prefijo}`));
      if (prefijo) partes.push(endBefore(`veh_${prefijo}\uf8ff`));
      partes.push(limit(tamano + 1));
      const alternas = busqueda.modo === 'prefijo' && !filtro.despuesDe ? busqueda.alternas : [];
      const [snap, insts, extra] = await Promise.all([
        getDocs(query(collection(db, COLECCIONES.vehiculos), ...partes)),
        institucionesDocs(),
        Promise.all(alternas.map((p) => getDoc(doc(db, COLECCIONES.vehiculos, vehicleDocId(p)))))
      ]);
      const docs: DocumentSnapshot[] = snap.docs.slice(0, tamano);
      // M <-> MO: la otra lectura de la placa va al final de la 1.ª página (puede pasar de `tamano` en 1).
      for (const e of extra) if (e.exists() && deLaInstitucion(e) && !docs.some((d) => d.id === e.id)) docs.push(e);
      return {
        elementos: docs.map((d) => aVehiculoAdmin(d, insts)),
        siguiente: snap.size > tamano ? (snap.docs[tamano - 1]?.id ?? null) : null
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
      const depto = txt(d.data.department);
      await auditoria.transaccion(async (tx) => {
        const actual = await tx.get(ref);
        if (actual.exists()) throw new ErrorDatos('duplicado', `Ya existe un vehículo registrado con la placa ${v.plate}.`, { plate: 'Esta placa ya está registrada.' });
        tx.set(ref, { ...d.data, updatedAt: serverTimestamp() });
      }, {
        action: 'CREACIÓN', module: 'vehiculos', recordId: v.plate, target: `${v.plate} · ${depto}`,
        details: `Vehículo ${v.plate} de «${depto}» registrado por ${firma(p)}.`
      });
      const guardado = aVehiculoAdmin(await getDoc(ref), insts);
      const fk = d.data.fk_institucion_doc_id;
      return terminar(guardado, () => (fk ? regenerar([PAQUETE_VEHICULOS], () => publicarVehiculos(new Set([fk]))) : Promise.resolve([])));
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
      const depto = txt(d.data.department);
      const extra = refNueva.id !== refAnterior.id ? ` (placa anterior ${anterior})` : '';
      await auditoria.transaccion(async (tx) => {
        const actual = await tx.get(refAnterior);
        if (!actual.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
        if (versionDoc(actual) !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        fkAnterior = txt(actual.data().fk_institucion_doc_id);
        if (refNueva.id !== refAnterior.id) {
          if ((await tx.get(refNueva)).exists()) {
            throw new ErrorDatos('duplicado', `Ya existe un vehículo registrado con la placa ${v.plate}.`, { plate: 'Esta placa ya está registrada.' });
          }
          tx.delete(refAnterior);
          tx.reemplaza(refNueva, refAnterior);
        }
        tx.set(refNueva, { ...d.data, updatedAt: serverTimestamp() });
      }, {
        action: 'ACTUALIZACIÓN', module: 'vehiculos', recordId: v.plate, target: `${v.plate} · ${depto}`,
        details: `Vehículo ${v.plate} de «${depto}» actualizado${extra} por ${firma(p)}.`
      });
      const guardado = aVehiculoAdmin(await getDoc(refNueva), insts);
      const afectadas = new Set([fkAnterior, d.data.fk_institucion_doc_id].filter(Boolean));
      return terminar(guardado, () => (afectadas.size ? regenerar([PAQUETE_VEHICULOS], () => publicarVehiculos(afectadas)) : Promise.resolve([])));
    }),

    eliminarVehiculo: (placa, version) => protegido(async () => {
      const p = exigirModulo('vehiculos');
      const canonica = normalizePlate(placa);
      if (!canonica) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
      const ref = doc(db, COLECCIONES.vehiculos, vehicleDocId(canonica));
      let fk = '';
      let institucion = '';
      await auditoria.transaccion(async (tx) => {
        const actual = await tx.get(ref);
        if (!actual.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
        if (versionDoc(actual) !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        fk = txt(actual.data().fk_institucion_doc_id);
        institucion = txt(actual.data().department);
        tx.delete(ref);
      }, () => ({
        action: 'ELIMINACIÓN', module: 'vehiculos', recordId: canonica, target: institucion ? `${canonica} · ${institucion}` : canonica,
        details: `Vehículo ${canonica}${institucion ? ` de «${institucion}»` : ''} eliminado por ${firma(p)}.`
      }));
      return terminar(null, () => (fk ? regenerar([PAQUETE_VEHICULOS], () => publicarVehiculos(new Set([fk]))) : Promise.resolve([])));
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
      // Una sola transacción: padre, criterios, documentos y bitácora. Las reglas de los hijos verifican
      // con existsAfter() que el padre exista al terminar, así que nunca queda a medio crear.
      await auditoria.transaccion(async (tx) => {
        if ((await tx.get(refPadre)).exists()) {
          throw new ErrorDatos('duplicado', 'Ya existe una institución con un nombre equivalente (mismo identificador).', { nombre: 'Nombre equivalente a una institución existente.' });
        }
        tx.set(refPadre, { ...padre.data, updatedAt: serverTimestamp() });
        for (const h of hijos) tx.set(doc(db, h.collection, h.id), { ...h.data, updatedAt: serverTimestamp() });
      }, {
        action: 'CREACIÓN', module: 'vehiculos-instituciones', recordId: padre.id, target: nombreConSiglas(v.nombre, v.siglas),
        details: `Institución vehicular «${nombreConSiglas(v.nombre, v.siglas)}» creada por ${firma(p)}.`
      });
      cacheInstituciones = null;
      const leida = await leerInstitucion(v.nombre);
      const total = await contarVehiculosDe(leida.docId);
      const valor: InstitucionAdmin = { ...leida.json, docId: leida.docId, totalVehiculos: total, version: leida.version };
      return terminar(valor, () => regenerar([PAQUETE_VEHICULOS], () => publicarVehiculos(new Set([leida.docId]))));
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
      await auditoria.transaccion(async (tx) => {
        // El padre se reescribe siempre: su updatedAt es la marca de concurrencia de toda la institución.
        const refPadre = doc(db, padre.collection, padre.id);
        const vigente = await tx.get(refPadre);
        if (!vigente.exists() || marca(vigente.data()) !== marcaLeida) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        tx.set(refPadre, { ...padre.data, updatedAt: serverTimestamp() });
        for (const { col, d } of existentes) {
          const ruta = `${col}/${txt(d.docId)}`;
          const deseado = deseadosPorRuta.get(ruta);
          tx.conocido(doc(db, col, txt(d.docId)), d);
          if (!deseado) tx.delete(doc(db, col, txt(d.docId)));
          else if (jsonEstable(deseado.data) === jsonEstable(d)) deseadosPorRuta.delete(ruta);
        }
        for (const h of deseadosPorRuta.values()) tx.set(doc(db, h.collection, h.id), { ...h.data, updatedAt: serverTimestamp() });
      }, {
        action: 'ACTUALIZACIÓN', module: 'vehiculos-instituciones', recordId: actual.docId, target: nombreConSiglas(actual.json.nombre, v.siglas),
        details: `Institución vehicular «${nombreConSiglas(actual.json.nombre, v.siglas)}» actualizada por ${firma(p)}.`
      });
      cacheInstituciones = null;
      const leida = await leerInstitucion(id);
      const previos = totalesDe(await paqueteActual(PAQUETE_VEHICULOS).catch(() => null));
      const valor: InstitucionAdmin = {
        ...leida.json, docId: leida.docId, version: leida.version,
        totalVehiculos: previos.get(leida.docId) ?? await contarVehiculosDe(leida.docId)
      };
      return terminar(valor, () => regenerar([PAQUETE_VEHICULOS], () => publicarVehiculos(new Set())));
    }),

    eliminarInstitucion: (id, version) => protegido(async () => {
      const p = exigirModulo('vehiculos');
      const actual = await leerInstitucion(id);
      if (actual.version !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
      const total = await contarVehiculosDe(actual.docId);
      if (total > 0) {
        throw new ErrorDatos('validacion', `No se puede eliminar "${actual.json.nombre}": tiene ${total === 1 ? '1 vehículo registrado' : `${total} vehículos registrados`}. Reasígnelos o elimínelos primero.`);
      }
      const marcaLeida = marca(actual.padre.data());
      await auditoria.transaccion(async (tx) => {
        const refPadre = doc(db, COLECCIONES.vehiculosInstituciones, actual.docId);
        const vigente = await tx.get(refPadre);
        if (!vigente.exists() || marca(vigente.data()) !== marcaLeida) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        tx.delete(refPadre);
        for (const d of actual.hijos.crits) {
          const ref = doc(db, COLECCIONES.vehiculosCriterios, txt(d.docId));
          tx.conocido(ref, d);
          tx.delete(ref);
        }
        for (const d of actual.hijos.docs) {
          const ref = doc(db, COLECCIONES.vehiculosDocumentos, txt(d.docId));
          tx.conocido(ref, d);
          tx.delete(ref);
        }
      }, {
        action: 'ELIMINACIÓN', module: 'vehiculos-instituciones', recordId: actual.docId, target: nombreConSiglas(actual.json.nombre, actual.json.siglas),
        details: `Institución vehicular «${nombreConSiglas(actual.json.nombre, actual.json.siglas)}» eliminada por ${firma(p)}.`
      });
      cacheInstituciones = null;
      return terminar(null, () => regenerar([PAQUETE_VEHICULOS], () => publicarVehiculos(new Set())));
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

    visibilidadPublicada: () => protegido(async () => {
      const snap = await getDoc(doc(db, COLECCION_PAQUETES, 'pages_visibility'));
      return visibilidadDePaquete(snap.exists() ? parseBundleDoc(snap.data()) : null);
    }),

    cambiarVisibilidad: (pagina, visible) => protegido(async () => {
      const p = exigirModulo(['page-visibility', 'portal']);
      if (!(PAGE_KEYS as readonly string[]).includes(pagina)) throw new ErrorDatos('validacion', `La página "${pagina}" no pertenece al catálogo configurable del portal.`);
      if (typeof visible !== 'boolean') throw new ErrorDatos('validacion', 'El valor de visibilidad debe ser verdadero o falso.');
      const d = visibilidadADocs({ pages: { [pagina]: visible }, updatedAt: ahora(), updatedBy: sesion.correoCuenta() })
        .find((x) => x.data.page_key === pagina);
      if (!d) throw new ErrorDatos('interno', MENSAJES.interno);
      const titulo = PAGINAS_PORTAL.find((x) => x.clave === pagina)?.titulo ?? pagina;
      const ref = doc(db, d.collection, d.id);
      await auditoria.transaccion(async (tx) => {
        await tx.get(ref);
        tx.set(ref, { ...d.data, updatedAt: serverTimestamp() });
      }, {
        action: visible ? 'PÁGINA MOSTRADA' : 'PÁGINA OCULTADA', module: 'paginas', target: titulo, recordId: pagina,
        details: `Página «${titulo}» ${visible ? 'visible' : 'oculta'} en el sitio público, por ${firma(p)}.`
      });
      const estado = await api.leerVisibilidad();
      return terminar(estado, () => regenerar(['pages_visibility'], publicarVisibilidad));
    }),

    // --- usuarios ----------------------------------------------------------------

    listarUsuarios: () => protegido(async () => {
      exigir(esAdmin(perfil()), 'Solo un administrador puede ver los usuarios.');
      const snap = await getDocs(query(collection(db, COLECCIONES.usersRoles), orderBy(documentId()), limit(TAMANO_PAGINA_MAXIMO)));
      return snap.docs.map(aUsuarioAdmin).sort((a, b) => a.indiceOperador - b.indiceOperador);
    }),

    actualizarUsuario: (uid, cambios, version) => protegido(async () => {
      const p = perfil();
      exigir(esAdmin(p), 'Solo un administrador puede modificar usuarios.');
      const c = validarCambiosUsuario(cambios);
      if (uid === p.uid && c.rol !== undefined && c.rol !== 'admin') throw new ErrorDatos('validacion', 'No puede quitarse a sí mismo el rol de administrador.');
      if (uid === p.uid && c.estado === 'inactive') throw new ErrorDatos('validacion', 'No puede desactivar su propia cuenta.');
      const ref = doc(db, COLECCIONES.usersRoles, uid);
      // La entrada de bitácora de una cuenta anota solo rol, módulos y estado (../auditoria.ts): el
      // correo identifica la cuenta del panel, nunca el nombre de una persona.
      const entrada = (a: PerfilOperador): EntradaAuditoria => {
        let accion = 'ACTUALIZACIÓN DE USUARIO';
        let detalle = `Usuario ${a.email} actualizado`;
        if (c.estado !== undefined && c.estado !== a.estado) {
          accion = c.estado === 'active' ? 'ACTIVACIÓN DE USUARIO' : 'DESACTIVACIÓN DE USUARIO';
          detalle = `Usuario ${a.email} ${c.estado === 'active' ? 'activado' : 'desactivado'}`;
        } else if (c.rol !== undefined && c.rol !== a.rol) {
          accion = 'ACTUALIZACIÓN DE ROL';
          detalle = `Rol de ${a.email}: ${ETIQUETAS_ROL[c.rol]}`;
        } else if (c.modulos !== undefined) {
          accion = 'ACTUALIZACIÓN DE PERMISOS';
          detalle = `Módulos de ${a.email}: ${c.modulos.length ? c.modulos.map(nombreModuloAsignable).join(', ') : 'todos los módulos'}`;
        }
        return { action: accion, module: 'usuarios', target: a.email, recordId: a.email, details: `${detalle}.` };
      };
      await auditoria.transaccion(async (tx) => {
        const actual = await tx.get(ref);
        if (!actual.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
        if (versionDoc(actual) !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        const a = docAPerfil({ ...actual.data(), docId: uid });
        const d = usuarioADoc(uid, {
          email: a.email, displayName: c.nombre ?? a.nombre, role: c.rol ?? a.rol, modules: c.modulos ?? a.modulos,
          status: c.estado ?? a.estado, operatorIndex: a.indiceOperador, updatedAt: ahora()
        });
        tx.set(ref, { ...d.data, updatedAt: serverTimestamp() });
        return a;
      }, entrada);
      const valor = aUsuarioAdmin(await getDoc(ref));
      if (uid === p.uid) await sesion.recargarPerfil();
      return terminar(valor, () => Promise.resolve([]));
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
      const ok = await bitacora({
        action: 'RESTABLECIMIENTO DE CONTRASEÑA', module: 'usuarios', target: correo, recordId: correo,
        details: `Correo de restablecimiento de contraseña enviado a ${correo}.`
      });
      return { valor: null, publicacionPendiente: [], bitacoraFallida: !ok };
    }),

    altaUsuariosDisponible: () => alta.disponible(),

    crearUsuario: (entrada) => protegido(async () => {
      exigir(esAdmin(perfil()), 'Solo un administrador puede crear usuarios.');
      return alta.crear(entrada);
    }),

    eliminarUsuario: (uid, version) => protegido(async () => {
      const p = perfil();
      exigir(esAdmin(p), 'Solo un administrador puede quitar usuarios.');
      if (uid === p.uid) throw new ErrorDatos('validacion', 'No puede eliminar su propia cuenta.');
      const ref = doc(db, COLECCIONES.usersRoles, uid);
      let correo = '';
      await auditoria.transaccion(async (tx) => {
        const actual = await tx.get(ref);
        if (!actual.exists()) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
        if (versionDoc(actual) !== version) throw new ErrorDatos('conflicto', MENSAJES.conflicto);
        correo = txt(actual.data().email);
        tx.delete(ref);
      }, () => ({
        action: 'ELIMINACIÓN DE USUARIO', module: 'usuarios', target: correo, recordId: correo,
        details: `Usuario ${correo} quitado del panel. ${NOTA_CUENTA}`
      }));
      return terminar(null, () => Promise.resolve([]));
    }),

    // --- bitácora ----------------------------------------------------------------

    listarBitacora: ({ tamano = 100, antesDe = null, filtro = {} } = {}) => protegido(async () => {
      exigirModulo('audit');
      const n = Math.max(1, Math.min(TAMANO_PAGINA_MAXIMO - 1, Math.trunc(tamano)));
      return paginaBitacora(filtro, n, antesDe);
    }),

    contarBitacora: (filtro, grupos) => protegido(async () => {
      exigirModulo('audit');
      const out: Record<string, number | null> = {};
      for (const [nombre, acciones] of Object.entries(grupos)) {
        out[nombre] = await contarBitacoraEn({ ...filtro, acciones });
      }
      return out;
    }),

    exportarBitacora: (filtro, formato) => protegido(async () => {
      const p = exigirModulo('audit');
      const entradas: EntradaBitacora[] = [];
      let cursor: string | null = null;
      let truncada = false;
      for (;;) {
        const pagina = await paginaBitacora(filtro, TAMANO_PAGINA_MAXIMO - 1, cursor);
        entradas.push(...pagina.elementos);
        cursor = pagina.siguiente;
        if (!cursor) break;
        if (entradas.length >= MAX_EXPORTACION_BITACORA) { truncada = true; break; }
      }
      if (entradas.length > MAX_EXPORTACION_BITACORA) { entradas.length = MAX_EXPORTACION_BITACORA; truncada = true; }
      const anotada = await bitacora({
        action: 'EXPORTACIÓN', module: 'bitacora', target: NOMBRES_PANTALLA.bitacora, recordId: 'bitacora',
        details: `Bitácora exportada en ${formato.toUpperCase()}: ${entradas.length} entradas${truncada ? ` (tope de ${MAX_EXPORTACION_BITACORA}; había más)` : ''}; filtro: ${describirFiltro(filtro)}. Por ${firma(p)}.`.slice(0, 1500)
      });
      return { entradas, truncada, anotada };
    }),

    // --- publicación y exportación -------------------------------------------------

    publicar: (claves) => protegido(async () => {
      const p = perfil();
      const pedidas = [...new Set(claves)].filter(isBundleKey);
      const permitidas = pedidas.filter((k) => puedePublicar(p, k));
      const fallidas = await regenerar(permitidas, publicarClave);
      return { publicados: permitidas.filter((k) => !fallidas.includes(k)), pendientes: listaPendientes() };
    }),

    republicarTodo: () => protegido(async () => {
      const p = perfil();
      exigir(esAdmin(p), 'Solo un administrador puede republicar todos los datos públicos.');
      const fallidas = await regenerar(BUNDLE_KEYS, publicarClave);
      const publicados = BUNDLE_KEYS.filter((k) => !fallidas.includes(k));
      await releerPendientes();
      await bitacora({
        action: 'PUBLICACIÓN', module: 'tablero', target: 'Todos los datos públicos', recordId: 'published_data',
        details: `Se regeneraron ${publicados.length} de ${BUNDLE_KEYS.length} paquetes públicos desde las colecciones relacionales.`
      });
      return { publicados, pendientes: listaPendientes() };
    }),

    verificarPublicacion: (claves) => protegido(async () => {
      const p = perfil();
      exigir(esAdmin(p), 'Solo un administrador puede verificar la publicación.');
      const elegidas = claves?.length ? BUNDLE_KEYS.filter((k) => claves.includes(k)) : [...BUNDLE_KEYS];
      const paquetes: VerificacionPaquete[] = [];
      lecturasVerificacion = 0;
      for (const clave of elegidas) {
        capturaPaquetes = new Map();
        try {
          await publicarClave(clave);
          const nuevo = capturaPaquetes.get(clave);
          const snap = await getDoc(doc(db, COLECCION_PAQUETES, clave));
          lecturasVerificacion += 1;
          paquetes.push(compararPaquete(clave, snap.exists() ? snap.data() : null, nuevo?.data ?? null));
        } catch (err) {
          if (aErrorDatos(err).codigo === 'cuota') throw err;
          paquetes.push({ clave, estado: 'error', publicados: null, recalculados: null, detalle: aErrorDatos(err).message, diferencias: [] });
        } finally {
          capturaPaquetes = null;
        }
      }
      const lecturas = lecturasVerificacion;
      lecturasVerificacion = null;
      const distintos = paquetes.filter((x) => x.estado !== 'igual');
      const anotada = await bitacora({
        action: 'VERIFICACIÓN DE PUBLICACIÓN', module: 'tablero',
        target: elegidas.length === BUNDLE_KEYS.length ? 'Todos los datos públicos' : elegidas.map((k) => NOMBRES_PAQUETE[k]).join(', '),
        // Resumen por parte con conteos («Canales: 3 diferencias: 1 registro solo publicado…»).
        details: ((distintos.length
          ? `${distintos.length} de ${paquetes.length} partes no coinciden con los datos del panel. ` +
            distintos.map((x) => `${NOMBRES_PAQUETE[x.clave]}: ${x.estado === 'distinto' ? x.detalle : x.estado === 'sin-publicar' ? 'sin publicar.' : `no se pudo verificar (${x.detalle}).`}`).join(' ')
          : `Las ${paquetes.length} partes verificadas coinciden con los datos del panel.`) + ` Lecturas: ${lecturas}.`).slice(0, 1500)
      });
      return { paquetes, lecturas, anotada };
    }),

    exportarTodo: () => protegido(async () => {
      const p = perfil();
      // La flota NO va en el respaldo general (exportarFlota, solo administradores, con aviso de costo).
      const conjuntos = Object.entries(CONJUNTOS_EXPORTACION).filter(([n, [, acceso]]) => n !== CONJUNTO_FLOTA && puedeExportar(p, acceso));
      const cols = [...new Set(conjuntos.flatMap(([, [c]]) => c))];
      const leidas = await Promise.all(cols.map((c) => listarTodo(c)));
      const porColeccion = Object.fromEntries(cols.map((c, i) => [c, leidas[i] ?? []]));
      const nombres = conjuntosExportables(p).map((c) => c.nombre);
      await bitacora({
        action: 'EXPORTACIÓN', module: 'tablero', target: 'Exportar todo (respaldo JSON)', recordId: 'exportar-todo',
        details: `Respaldo descargado por ${firma(p)} con: ${nombres.join('; ')}.`
      });
      return {
        exportedAt: ahora(),
        exportedBy: sesion.correoCuenta(),
        ...conjuntosExportacion(porColeccion, conjuntos.map(([n]) => n))
      };
    }),

    exportarFlota: () => protegido(async () => {
      const p = perfil();
      exigir(esAdmin(p), 'Solo un administrador puede descargar la flota completa.');
      const [cols] = CONJUNTOS_EXPORTACION[CONJUNTO_FLOTA] ?? [[]];
      const leidas = await Promise.all(cols.map((c) => listarTodo(c)));
      const porColeccion = Object.fromEntries(cols.map((c, i) => [c, leidas[i] ?? []]));
      const total = leidas.reduce((n, l) => n + l.length, 0);
      const anotada = await bitacora({
        action: 'EXPORTACIÓN', module: 'tablero', target: 'Flota completa de vehículos (JSON)', recordId: 'exportar-flota',
        details: `Flota completa descargada por ${firma(p)}: ${total} documentos leídos.`
      });
      if (!anotada) throw new ErrorDatos('interno', 'No se pudo anotar la descarga en la bitácora: no se entrega el archivo. Intente de nuevo.');
      return { exportedAt: ahora(), exportedBy: sesion.correoCuenta(), ...conjuntosExportacion(porColeccion, [CONJUNTO_FLOTA]) };
    }),

    registrarExportacion: (pantalla, detalle) => protegido(async () => {
      const p = perfil();
      return bitacora({
        action: 'EXPORTACIÓN', module: pantalla, target: NOMBRES_PANTALLA[pantalla], recordId: pantalla,
        details: `${detalle} Por ${firma(p)}.`
      });
    }),

    registrarAccion: (pantalla, accion, detalle) => protegido(async () => {
      const p = perfil();
      return bitacora({
        action: accion.trim().slice(0, 150) || 'EVENTO', module: pantalla, target: NOMBRES_PANTALLA[pantalla], recordId: pantalla,
        details: `${detalle} Por ${firma(p)}.`.slice(0, 1500)
      });
    }),

    // --- directorio, canales y configuración de canales (./directorio-canales.ts) ---
    ...crearOperacionesDirectorioCanales({
      db, exigirModulo, protegido, listarTodo, escribirDoc, regenerar, terminar, firma, transaccion: auditoria.transaccion,
      correoCuenta: () => sesion.correoCuenta()
    }),

    // --- tableros, riesgo en la mira y métricas del portal (./tableros-riesgo-metricas.ts) ---
    ...operacionesTRM({ db, exigirModulo, protegido, listarTodo, escribirDoc, regenerar, terminar, firma, transaccion: auditoria.transaccion }),

    // --- textos, KPIs/imágenes de fondo y guía multilingüe ---
    leerTextos: async (...a: Parameters<AdminData['leerTextos']>) => (await textosFb()).leerTextos(...a),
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

    pendientes: () => listaPendientes(),
    publicacionesPendientes: () => listaPendientes().map((k) => persistidas.get(k) ?? { clave: k, desde: '', por: '' }),
    alCambiarPendientes(oyente) {
      oyentesPendientes.add(oyente);
      if (oyentesPendientes.size === 1) {
        void releerPendientes();
        if (typeof window !== 'undefined') window.addEventListener('focus', alVolver);
      }
      return () => {
        oyentesPendientes.delete(oyente);
        if (!oyentesPendientes.size && typeof window !== 'undefined') window.removeEventListener('focus', alVolver);
      };
    },
    actualizarPendientes: () => releerPendientes(),

    estadoCuota: () => cuota,
    alCambiarCuota(oyente) {
      oyentesCuota.add(oyente);
      return () => { oyentesCuota.delete(oyente); };
    }
  };
  // Las operaciones de escritura anotan la entrada cruda del formulario (antes de que la validación la
  // limpie) para contar los espacios especiales que se normalizan (aviso de «guardado», 8.ª ronda).
  const ESCRITURA = /^(crear|actualizar(?!Pendientes)|cambiar|guardar|aplicar)/;
  for (const [nombre, f] of Object.entries(api)) {
    if (typeof f !== 'function' || !ESCRITURA.test(nombre)) continue;
    const original = f as (...a: unknown[]) => unknown;
    (api as unknown as Record<string, unknown>)[nombre] = (...a: unknown[]) => {
      auditoria.anotarEntrada(a);
      return original(...a);
    };
  }
  return api;
}
