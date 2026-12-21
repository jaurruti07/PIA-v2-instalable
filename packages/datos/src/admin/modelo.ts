// Conversión JSON <-> documentos de Firestore para los módulos del panel nuevo.
//
// Port en TypeScript de las funciones equivalentes del modelo heredado (js/firebase/model.js, ya
// borrado): vehículos, catálogo de instituciones vehiculares, visibilidad de páginas, usuarios,
// bitácora y paquetes públicos. test/admin/paridad.test.ts compara cada función con los resultados
// congelados del modelo heredado (test/oraculo-heredado.ts). Los demás módulos tienen su propio
// archivo en este directorio; conjuntos.ts arma la semilla y «Exportar todo».

import type { BundleKey } from '../tipos';
import { isBundleKey } from '../tipos';
import { normalizePlate } from '../placa';
import { toSafeDocId, vehiculoInstitucionDocId } from '../firebase/modelo';
import {
  COLECCIONES, COLECCION_PAQUETES, ESTADOS_CRITERIO, MAX_CARACTERES_PAQUETE, MODULOS, VERSION_ESQUEMA
} from './constantes';
import type { PerfilOperador, Rol, EstadoUsuario } from './permisos';
import { bool, esObjeto, int, str, type Obj } from './conversion';
import { MAX_RUTAS_BITACORA, cambiosDeDoc, cambiosVerificados, valoresDeDoc, type Cambios, type ValoresCrudos } from './auditoria';

/** Documento a escribir: colección, id y datos (sin `updatedAt`, que agrega quien escribe). */
export interface DocPia<T extends object = Record<string, unknown>> {
  collection: string;
  id: string;
  data: T & { docId: string };
}


function mkDoc<T extends { docId: string }>(collection: string, data: T): DocPia<T> {
  return { collection, id: data.docId, data };
}

function agrupar<T extends Obj>(lista: readonly T[], campo: string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of lista) {
    const k = str(x[campo]);
    const grupo = m.get(k);
    if (grupo) grupo.push(x);
    else m.set(k, [x]);
  }
  return m;
}

// ============================================================================
// VEHÍCULOS (pia_vehiculos)
// ============================================================================

/** Campos de un documento de vehículo (isValidPiaVehiculos). */
export interface DocVehiculo {
  docId: string;
  fk_institucion_doc_id: string;
  plate: string;
  plate_type: string;
  department: string;
  tipo_inst: string;
  brand: string;
  model: string;
  color: string;
  year: number;
  authorized_use: string;
  vehicle_type: string;
  unidad_ejecutora: string;
  last_update: string;
}

/** Datos de un vehículo en la forma JSON (la de las páginas y del panel heredado). */
export interface VehiculoJson {
  plate?: unknown;
  plateType?: unknown;
  department?: unknown;
  institucion?: unknown;
  tipoInst?: unknown;
  brand?: unknown;
  model?: unknown;
  color?: unknown;
  year?: unknown;
  authorizedUse?: unknown;
  vehicleType?: unknown;
  unidadEjecutora?: unknown;
  lastUpdate?: unknown;
  fk_institucion_doc_id?: unknown;
}

/** Institución mínima para resolver la llave foránea de un vehículo. */
export interface RefInstitucion {
  docId: string;
  id?: unknown;
  nombre?: unknown;
}

/** Resuelve la institución de un vehículo por id o nombre del catálogo ('' si no existe). */
export function resolverInstitucionVehiculo(department: unknown, instituciones: readonly RefInstitucion[] = []): string {
  const objetivo = str(department, 300).trim();
  if (!objetivo) return '';
  const hallada = instituciones.find((i) => str(i.id).trim() === objetivo || str(i.nombre).trim() === objetivo);
  return hallada ? hallada.docId : '';
}

function anioVehiculo(v: unknown): number {
  const n = Number.parseInt(str(v), 10);
  if (!Number.isFinite(n) || n < 1900 || n > 2100) return 0;
  return n;
}

/** Port de vehicleToDoc: vehículo JSON -> documento, o null si la placa no es válida. */
export function vehiculoADoc(v: VehiculoJson | null | undefined, instituciones: readonly RefInstitucion[] = []): DocPia<DocVehiculo> | null {
  const r = v ?? {};
  const plate = normalizePlate(r.plate);
  if (!plate) return null;
  const department = str(r.department || r.institucion, 300) || 'Sin especificar';
  const fk = r.fk_institucion_doc_id !== undefined
    ? str(r.fk_institucion_doc_id, 128)
    : resolverInstitucionVehiculo(department, instituciones);
  return mkDoc(COLECCIONES.vehiculos, {
    docId: `veh_${plate}`,
    fk_institucion_doc_id: fk,
    plate,
    plate_type: str(r.plateType, 40) || plate.split('-')[0] || '',
    department,
    tipo_inst: str(r.tipoInst, 160),
    brand: str(r.brand, 120),
    model: str(r.model, 120),
    color: str(r.color, 80),
    year: anioVehiculo(r.year),
    authorized_use: str(r.authorizedUse, 300),
    vehicle_type: str(r.vehicleType, 120),
    unidad_ejecutora: str(r.unidadEjecutora, 300),
    last_update: str(r.lastUpdate, 60)
  });
}

// ============================================================================
// CATÁLOGO DE INSTITUCIONES VEHICULARES
// ============================================================================

interface DocInstitucionVehicular { docId: string; id: string; nombre: string; siglas: string; sector: string }
interface DocCriterio {
  docId: string; fk_institucion_doc_id: string; institucion_id: string; clave_criterio: string; label: string;
  cumple: boolean; estado: string; doc_url: string; doc_nombre: string;
}
interface DocDocumentoPublico {
  docId: string; fk_institucion_doc_id: string; institucion_id: string; tipo: string; titulo: string; url: string; orden: number;
}

export interface InstitucionJson {
  id?: unknown;
  nombre?: unknown;
  siglas?: unknown;
  sector?: unknown;
  criterios?: unknown;
  documentosPublicos?: unknown;
}

/** Port de vehiculoInstitucionChildDocs: criterios y documentos públicos de una institución. */
export function hijosInstitucionADocs(instDocId: string, rawInstId: unknown, criterios: unknown = {}, documentos: unknown = []): DocPia[] {
  const out: DocPia[] = [];
  let idx = 0;
  for (const [clave, c] of Object.entries(esObjeto(criterios) ? criterios : {})) {
    if (!esObjeto(c)) continue;
    idx += 1;
    const claveLimpia = str(clave, 120) || `criterio_${idx}`;
    const estado = (ESTADOS_CRITERIO as readonly unknown[]).includes(c.estado) ? str(c.estado) : '';
    const data: DocCriterio = {
      docId: toSafeDocId('vcrit', `${instDocId}_${claveLimpia}`, idx - 1),
      fk_institucion_doc_id: instDocId,
      institucion_id: str(rawInstId, 191),
      clave_criterio: claveLimpia,
      label: str(c.label, 350) || claveLimpia,
      cumple: bool(c.cumple),
      estado,
      doc_url: str(c.docUrl, 700),
      doc_nombre: str(c.docNombre, 350)
    };
    out.push(mkDoc(COLECCIONES.vehiculosCriterios, data) as unknown as DocPia);
  }
  (Array.isArray(documentos) ? (documentos as unknown[]) : []).forEach((d, j) => {
    if (!esObjeto(d)) return;
    const data: DocDocumentoPublico = {
      docId: toSafeDocId('vdoc', `${instDocId}_${j + 1}`, j),
      fk_institucion_doc_id: instDocId,
      institucion_id: str(rawInstId, 191),
      tipo: str(d.tipo, 180),
      titulo: str(d.titulo || d.tipo, 350) || `Documento ${j + 1}`,
      url: str(d.url, 700),
      orden: int(j + 1, 0, 500, j + 1)
    };
    out.push(mkDoc(COLECCIONES.vehiculosDocumentos, data) as unknown as DocPia);
  });
  return out;
}

/** Port de vehiculoInstitucionToDocs: [institución, ...criterios, ...documentos]. */
export function institucionADocs(inst: InstitucionJson | null | undefined, idx = 0): DocPia[] {
  const r = inst ?? {};
  const rawInstId = str(r.id || r.nombre, 191).trim() || `inst_${idx + 1}`;
  const docId = vehiculoInstitucionDocId(rawInstId);
  const padre: DocInstitucionVehicular = {
    docId,
    id: rawInstId,
    nombre: str(r.nombre, 300) || rawInstId,
    siglas: str(r.siglas, 100),
    sector: str(r.sector, 160)
  };
  return [mkDoc(COLECCIONES.vehiculosInstituciones, padre) as unknown as DocPia, ...hijosInstitucionADocs(docId, rawInstId, r.criterios, r.documentosPublicos)];
}

export interface InstitucionCatalogo {
  id: string;
  nombre: string;
  siglas: string;
  sector: string;
  criterios: Record<string, { label: string; cumple: boolean; docUrl: string | null; docNombre: string; estado?: string }>;
  documentosPublicos: { tipo: string; titulo: string; url: string }[];
  totalVehiculos?: number;
}

/** Port de vehiculoInstitucionDocToJson. */
export function docAInstitucion(d: Obj, criterios: readonly Obj[] = [], documentos: readonly Obj[] = []): InstitucionCatalogo {
  const crit: InstitucionCatalogo['criterios'] = {};
  for (const c of criterios) {
    if (!c.clave_criterio) continue;
    const item: InstitucionCatalogo['criterios'][string] = {
      label: str(c.label),
      cumple: bool(c.cumple),
      docUrl: c.doc_url ? str(c.doc_url) : null,
      docNombre: str(c.doc_nombre)
    };
    if (c.estado) item.estado = str(c.estado);
    crit[str(c.clave_criterio)] = item;
  }
  return {
    id: str(d.id || d.nombre),
    nombre: str(d.nombre),
    siglas: str(d.siglas),
    sector: str(d.sector),
    criterios: crit,
    documentosPublicos: [...documentos]
      .sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0))
      .map((x) => ({ tipo: str(x.tipo), titulo: str(x.titulo), url: str(x.url) }))
  };
}

/** Port de docsToVehiculosInstituciones (con totales por docId de institución si se dan). */
export function docsACatalogo(
  instituciones: readonly Obj[] = [], criterios: readonly Obj[] = [], documentos: readonly Obj[] = [],
  totales: Readonly<Record<string, number>> | null = null
): InstitucionCatalogo[] {
  const critPorFk = agrupar(criterios, 'fk_institucion_doc_id');
  const docPorFk = agrupar(documentos, 'fk_institucion_doc_id');
  return [...instituciones]
    .sort((a, b) => str(a.nombre).localeCompare(str(b.nombre), 'es'))
    .map((i) => {
      const id = str(i.docId);
      const json = docAInstitucion(i, critPorFk.get(id) ?? [], docPorFk.get(id) ?? []);
      if (totales) json.totalVehiculos = int(totales[id], 0, 1000000000, 0);
      return json;
    });
}

// ============================================================================
// VISIBILIDAD DE PÁGINAS (pia_pages_visibility)
// ============================================================================

const CLAVES_PAGINA = ['directorio', 'vehiculos', 'tableros', 'riesgo', 'canales'] as const;

export interface DocVisibilidad { docId: string; page_key: string; visible: boolean; updated_at_iso: string; updated_by: string }

/** Port de pagesVisibilityToDocs: un documento por página. */
export function visibilidadADocs(obj: { pages?: unknown; updatedAt?: unknown; updatedBy?: unknown } | null | undefined): DocPia<DocVisibilidad>[] {
  const r = obj ?? {};
  const pages = esObjeto(r.pages) ? r.pages : {};
  return CLAVES_PAGINA.map((pk) => mkDoc(COLECCIONES.pagesVisibility, {
    docId: `page_${pk}`,
    page_key: pk,
    visible: pages[pk] === undefined ? pk !== 'vehiculos' : bool(pages[pk]),
    updated_at_iso: str(r.updatedAt, 50),
    updated_by: str(r.updatedBy, 150)
  }));
}

export interface EstadoVisibilidadJson { pages: Record<string, boolean>; updatedAt: string; updatedBy: string }

/** Port de docsToPagesVisibility. */
export function docsAVisibilidad(docs: readonly Obj[] = []): EstadoVisibilidadJson {
  const pages: Record<string, boolean> = {};
  let updatedAt = '';
  let updatedBy = '';
  for (const pk of CLAVES_PAGINA) pages[pk] = pk !== 'vehiculos';
  for (const d of docs) {
    const pk = str(d.page_key);
    if (!(CLAVES_PAGINA as readonly string[]).includes(pk)) continue;
    pages[pk] = bool(d.visible);
    if (str(d.updated_at_iso) >= updatedAt) { updatedAt = str(d.updated_at_iso); updatedBy = str(d.updated_by); }
  }
  return { pages, updatedAt, updatedBy };
}

// ============================================================================
// USUARIOS (pia_users_roles) — ID del documento = uid de Firebase Authentication
// ============================================================================

export interface DocUsuario {
  docId: string; email: string; display_name: string; role: Rol; modules: string[]; status: EstadoUsuario;
  operator_index: number; updated_at_iso: string;
}

export interface UsuarioJson {
  email?: unknown; displayName?: unknown; role?: unknown; modules?: unknown; status?: unknown; operatorIndex?: unknown; updatedAt?: unknown;
}

/** Port de userRoleToDoc. */
export function usuarioADoc(uid: string, u: UsuarioJson = {}, ahora: () => string = () => new Date().toISOString()): DocPia<DocUsuario> {
  return mkDoc(COLECCIONES.usersRoles, {
    docId: str(uid, 128),
    email: str(u.email, 160).trim().toLowerCase(),
    display_name: str(u.displayName ?? u.email, 200) || 'Operador',
    role: u.role === 'admin' ? 'admin' : 'data_operator',
    modules: (Array.isArray(u.modules) ? (u.modules as unknown[]) : [])
      .filter((m): m is string => (MODULOS as readonly unknown[]).includes(m)).slice(0, 30),
    status: u.status === 'inactive' ? 'inactive' : 'active',
    operator_index: int(u.operatorIndex, 1, 999_999, 1),
    updated_at_iso: str(u.updatedAt ?? ahora(), 50)
  });
}

/** Port de userRoleDocToJson, en la forma PerfilOperador del panel nuevo. */
export function docAPerfil(d: Obj): PerfilOperador {
  return {
    uid: str(d.docId),
    email: str(d.email),
    nombre: str(d.display_name),
    rol: d.role === 'admin' ? 'admin' : 'data_operator',
    modulos: Array.isArray(d.modules) ? (d.modules as unknown[]).map((m) => str(m)) : [],
    estado: d.status === 'inactive' ? 'inactive' : 'active',
    indiceOperador: int(d.operator_index, 1, 999_999, 1)
  };
}

// ============================================================================
// BITÁCORA (pia_audit_logs) — solo creación
// ============================================================================

export interface EntradaBitacoraNueva {
  uid: string; email: string; role: string; action: string; module: string;
  target?: string; recordId?: string; details?: string; timestampIso?: string; logId?: string;
  /** Campos que cambiaron, { campo: [antes, después] } (./auditoria.ts). */
  cambios?: Cambios;
  /** Documentos escritos en la misma operación ('coleccion/docId'); las reglas los comprueban. */
  rutas?: readonly string[];
  /** Valores crudos del documento principal (valoresCambiados de ./auditoria.ts). */
  valores?: ValoresCrudos;
}

export interface DocBitacora {
  docId: string; log_id: string; user_oid: string; user_email: string; user_role: string; action: string;
  module: string; target: string; record_id: string; details: string; timestamp_iso: string;
  cambios: Cambios; rutas: string[]; valores: ValoresCrudos;
}

function idAleatorio(): string {
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 8);
}

/** Port de auditLogToDoc (el id aleatorio usa crypto.getRandomValues en lugar de Math.random). */
export function bitacoraADoc(e: EntradaBitacoraNueva): DocPia<DocBitacora> {
  const ts = str(e.timestampIso ?? new Date().toISOString(), 50);
  const logId = str(e.logId, 64) || `${Date.now()}_${idAleatorio()}`;
  return mkDoc(COLECCIONES.auditLogs, {
    docId: toSafeDocId('audit', logId),
    log_id: logId,
    user_oid: str(e.uid, 128),
    user_email: str(e.email, 160),
    user_role: str(e.role, 60) || 'data_operator',
    action: str(e.action, 150) || 'EVENTO',
    module: str(e.module, 80) || 'sistema',
    target: str(e.target, 250),
    record_id: str(e.recordId, 150),
    details: str(e.details, 1500),
    timestamp_iso: ts,
    cambios: e.cambios ?? {},
    rutas: [...(e.rutas ?? [])].slice(0, MAX_RUTAS_BITACORA),
    valores: e.valores ?? { antes: {}, despues: {} }
  });
}

/** Entrada de la bitácora tal como la muestra el panel (auditLogDocToJson). */
export interface EntradaBitacora {
  id: string; userOid: string; user: string; userRole: string; action: string; module: string;
  target: string; recordId: string; details: string;
  /** Fecha de la entrada: SOLO la del servidor (`updatedAt`, que las reglas exigen = hora de la escritura).
   * `timestamp_iso` lo escribe el navegador (las reglas lo acotan a ±2 h) y no se muestra. */
  timestamp: string;
  /** Campos que cambiaron del documento principal, COMPROBADOS por las reglas (calculados de `valores`). */
  cambios: Cambios;
  /** Lo demás que declaró el navegador (otros documentos del mismo cambio, «(más campos)»): no lo
   * comprueban las reglas; la pantalla y la exportación lo muestran aparte, como declarado. */
  cambiosDeclarados: Cambios;
  /** Valores crudos COMPLETOS del documento principal (sin recortar): la pantalla los muestra al
   * desplegar un valor largo y la exportación JSON los lleva enteros. null si la entrada no tiene. */
  valores: ValoresCrudos | null;
  /** Documentos escritos con la entrada. */
  rutas: string[];
}

function fechaServidor(v: unknown): string {
  if (v && typeof (v as { toDate?: unknown }).toDate === 'function') {
    try { return (v as { toDate(): Date }).toDate().toISOString(); } catch { return ''; }
  }
  return '';
}

function cambiosMostrables(d: Obj): { cambios: Cambios; cambiosDeclarados: Cambios } {
  const c = cambiosVerificados(cambiosDeDoc(d.cambios), valoresDeDoc(d.valores), Array.isArray(d.rutas) ? str(d.rutas[0], 300) : '');
  return { cambios: c.comprobados, cambiosDeclarados: c.declarados };
}

export function docABitacora(d: Obj): EntradaBitacora {
  return {
    id: str(d.log_id), userOid: str(d.user_oid), user: str(d.user_email), userRole: str(d.user_role),
    action: str(d.action), module: str(d.module), target: str(d.target), recordId: str(d.record_id),
    details: str(d.details), timestamp: fechaServidor(d.updatedAt),
    // Del documento principal se muestra lo que las reglas comprobaron (`valores`), no lo declarado.
    ...cambiosMostrables(d),
    valores: valoresDeDoc(d.valores),
    rutas: Array.isArray(d.rutas) ? (d.rutas as unknown[]).map((r) => str(r, 300)) : []
  };
}

// ============================================================================
// PAQUETES PÚBLICOS (published_data/{clave})
// ============================================================================

/** Campos que identifican a quien editó: nunca salen en un paquete público. */
export const CAMPOS_PRIVADOS_PAQUETE: ReadonlySet<string> = new Set(['updatedBy', 'updated_by']);

export interface DocPaquete { docId: BundleKey; payload: string; itemCount: number; schemaVersion: number }

function contarElementos(payload: unknown): number {
  if (Array.isArray(payload)) return payload.length;
  if (esObjeto(payload) && Array.isArray(payload.catalogInstituciones)) return payload.catalogInstituciones.length;
  if (esObjeto(payload) && esObjeto(payload.years)) {
    return Object.values(payload.years).reduce<number>((n, y) => {
      const inst = esObjeto(y) ? y.instituciones : undefined;
      return n + (Array.isArray(inst) ? inst.length : 0);
    }, 0);
  }
  if (esObjeto(payload)) return Object.keys(payload).length;
  return 0;
}

/**
 * Port de makeBundleDoc: documento de un paquete público a partir de su payload.
 * Los paquetes son públicos: se quitan `updatedBy`/`updated_by` a cualquier profundidad (quién editó
 * vive solo en las colecciones relacionales y en la bitácora, que exigen sesión).
 */
export function paqueteADoc(clave: BundleKey, payload: unknown): DocPia<DocPaquete> {
  if (!isBundleKey(clave)) throw new Error(`Clave de paquete público desconocida: ${String(clave)}`);
  const texto = JSON.stringify(payload ?? null, (k, v: unknown) => (CAMPOS_PRIVADOS_PAQUETE.has(k) ? undefined : v));
  if (texto.length > MAX_CARACTERES_PAQUETE) {
    throw new Error(`El paquete "${clave}" excede ${MAX_CARACTERES_PAQUETE} caracteres (${texto.length}).`);
  }
  return {
    collection: COLECCION_PAQUETES,
    id: clave,
    data: { docId: clave, payload: texto, itemCount: contarElementos(payload), schemaVersion: VERSION_ESQUEMA }
  };
}
