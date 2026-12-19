// Tu Gobierno en Números (pia_tableros_gobierno, paquete `tableros`): conversión, validación y la
// parte de AdminData del módulo `tableros`.
//
// La conversión es port de js/firebase/model.js (tableroToDoc, tableroDocToJson, docsToTableros);
// test/admin/tableros-riesgo-metricas.test.ts verifica que el paquete generado sea idéntico al del
// modelo heredado con los datos de scripts/firebase/datos-iniciales/. La validación sigue a
// sanitizeTablero (admin/js/api-local/sanitizers.js) y a schema-validator.js del panel heredado,
// dentro de los límites de firestore.rules (isValidPiaTablerosGobierno).

import { normalizeSector, toSafeDocId } from '../firebase/modelo';
import { COLECCIONES } from './constantes';
import type { DocPia } from './modelo';
import type { ResultadoEscritura } from './admin-data';
import { fallar, hoyIso, int, opcion, porNumero, str, texto, urlHttp, type Campos, type Obj } from './tableros-riesgo-metricas-comun';

/** Tipos de dependencia homologados (firestore.rules: isHomologatedSector). */
export const TIPOS_DEPENDENCIA_TABLERO = Object.freeze(['Ministerios', 'Secretarías', 'Gobernaciones Departamentales', 'Otras dependencias'] as const);
export type TipoDependenciaTablero = (typeof TIPOS_DEPENDENCIA_TABLERO)[number];

/** Estados de disponibilidad del formulario heredado (valor guardado y texto mostrado). */
export const ESTADOS_TABLERO: readonly { valor: string; texto: string }[] = Object.freeze([
  { valor: 'Disponible', texto: 'Disponible (en línea)' },
  { valor: 'En proceso', texto: 'En proceso de integración' },
  { valor: 'En actualización', texto: 'En actualización periódica' },
  { valor: 'En revisión', texto: 'En revisión técnica' },
  { valor: 'No disponible', texto: 'No disponible temporalmente' }
]);

/** Documento de pia_tableros_gobierno (sin updatedAt). */
export interface DocTablero {
  docId: string;
  id: number;
  nombre_institucion: string;
  siglas: string;
  tipo_dependencia: string;
  dependencia: string;
  link_tablero: string;
  descripcion: string;
  fecha_actualizacion: string;
  estado: string;
}

/** Tablero en la forma del paquete público (gobierno_en_numeros) y del panel heredado. */
export interface Tablero {
  id: number;
  nombre_institucion: string;
  siglas: string;
  tipo_dependencia: string;
  dependencia: string;
  link_tablero: string;
  descripcion: string;
  fecha_actualizacion: string;
  estado: string;
}

/** Port de tableroToDoc. */
export function tableroADoc(row: Obj | null | undefined, idx = 0): DocPia<DocTablero> {
  const r = row ?? {};
  const id = int(r.id ?? idx + 1, 0, 1000000, idx + 1);
  const data: DocTablero = {
    docId: toSafeDocId('tab', id, idx),
    id,
    nombre_institucion: str(r.nombre_institucion, 300) || 'Institución',
    siglas: str(r.siglas, 100),
    tipo_dependencia: normalizeSector(r.tipo_dependencia || r.sector),
    dependencia: str(r.dependencia, 350),
    link_tablero: str(r.link_tablero, 700),
    descripcion: str(r.descripcion, 2000),
    fecha_actualizacion: str(r.fecha_actualizacion, 50),
    estado: str(r.estado, 80) || 'Disponible'
  };
  return { collection: COLECCIONES.tableros, id: data.docId, data };
}

/** Port de tablerosToDocs. */
export function tablerosADocs(lista: unknown): DocPia<DocTablero>[] {
  return (Array.isArray(lista) ? (lista as unknown[]) : []).map((row, i) => tableroADoc(row as Obj, i));
}

/** Port de tableroDocToJson. */
export function docATablero(d: Obj): Tablero {
  return {
    id: int(d.id, 0, 1000000, 0),
    nombre_institucion: str(d.nombre_institucion),
    siglas: str(d.siglas),
    tipo_dependencia: normalizeSector(d.tipo_dependencia),
    dependencia: str(d.dependencia),
    link_tablero: str(d.link_tablero),
    descripcion: str(d.descripcion),
    fecha_actualizacion: str(d.fecha_actualizacion),
    estado: str(d.estado) || 'Disponible'
  };
}

/** Port de docsToTableros (ordenados por id). */
export function docsATableros(docs: readonly Obj[] = []): Tablero[] {
  return [...docs].sort(porNumero('id')).map(docATablero);
}

/**
 * Payload del paquete público `tableros` a partir de los documentos de Firestore: misma ida y vuelta
 * documentos -> JSON -> documentos -> JSON que buildBundlePayload(docsToDatasets(...)) del heredado.
 */
export function payloadTableros(docs: readonly Obj[]): Tablero[] {
  return docsATableros(tablerosADocs(docsATableros(docs)).map((d) => d.data as unknown as Obj));
}

// ---------------------------------------------------------------------------
// Validación
// ---------------------------------------------------------------------------

export interface EntradaTablero {
  nombre_institucion: string;
  siglas?: string;
  tipo_dependencia: string;
  dependencia?: string;
  link_tablero: string;
  descripcion: string;
  estado: string;
}

export interface TableroValidado {
  nombre_institucion: string;
  siglas: string;
  tipo_dependencia: TipoDependenciaTablero;
  dependencia: string;
  link_tablero: string;
  descripcion: string;
  estado: string;
}

/** Límites: los del panel heredado (más estrictos que firestore.rules). */
export const LIMITES_TABLERO = Object.freeze({
  nombre: 300, siglas: 80, dependencia: 300, enlace: 600, descripcion: 2000, estado: 60
});

export function validarTablero(e: EntradaTablero): TableroValidado {
  const campos: Campos = {};
  const L = LIMITES_TABLERO;
  const nombre_institucion = texto(campos, 'nombre_institucion', e.nombre_institucion, 'El nombre de la institución', { min: 3, max: L.nombre });
  const siglas = texto(campos, 'siglas', e.siglas, 'Las siglas', { max: L.siglas });
  const tipo_dependencia = opcion(campos, 'tipo_dependencia', e.tipo_dependencia, TIPOS_DEPENDENCIA_TABLERO, 'El tipo de institución');
  const dependencia = texto(campos, 'dependencia', e.dependencia, 'La dependencia', { max: L.dependencia });
  const link_tablero = urlHttp(campos, 'link_tablero', e.link_tablero, 'La dirección del tablero', { obligatoria: true, max: L.enlace });
  const descripcion = texto(campos, 'descripcion', e.descripcion, 'La descripción', { min: 10, max: L.descripcion });
  const estado = texto(campos, 'estado', e.estado, 'El estado de disponibilidad', { min: 1, max: L.estado });
  fallar(campos);
  return { nombre_institucion, siglas, tipo_dependencia, dependencia, link_tablero, descripcion, estado };
}

/** Fecha (AAAA-MM-DD, UTC) que se registra al guardar en Tableros y Riesgo en la Mira (todayIso del heredado). */
export function fechaActualizacionHoy(): string {
  return hoyIso();
}

/** Registro listo para tableroADoc: datos validados + id + fecha de hoy (la fecha es automática). */
export function registroTablero(id: number, v: TableroValidado, hoy: string = hoyIso()): Tablero {
  return { id, ...v, fecha_actualizacion: hoy };
}

/**
 * Catálogo sugerido del formulario heredado («Autocompletar con datos sombra institucionales»):
 * rellena el formulario; el operador revisa y guarda.
 */
export const CATALOGO_SUGERIDO_TABLEROS: readonly Omit<EntradaTablero, 'estado'>[] = Object.freeze([
  { nombre_institucion: 'Vicepresidencia de la República', siglas: 'VICE', tipo_dependencia: 'Otras dependencias', dependencia: '', link_tablero: 'https://vicepresidencia.gob.gt/tu-gobierno-en-numeros', descripcion: 'Tablero de rendición de cuentas de la Vicepresidencia de la República.' },
  { nombre_institucion: 'Ministerio de Agricultura, Ganadería y Alimentación', siglas: 'MAGA', tipo_dependencia: 'Ministerios', dependencia: '', link_tablero: 'https://www.maga.gob.gt/tablero/', descripcion: 'Tablero de rendición de cuentas del Ministerio de Agricultura, Ganadería y Alimentación.' },
  { nombre_institucion: 'Ministerio de Ambiente y Recursos Naturales', siglas: 'MARN', tipo_dependencia: 'Ministerios', dependencia: '', link_tablero: 'https://marn.gob.gt/rendicion-de-cuentas/', descripcion: 'Tablero de rendición de cuentas del Ministerio de Ambiente y Recursos Naturales.' },
  { nombre_institucion: 'Ministerio de Comunicaciones, Infraestructura y Vivienda', siglas: 'MICIVI', tipo_dependencia: 'Ministerios', dependencia: 'Dirección General de Caminos -DGC-', link_tablero: 'https://www.caminos.gob.gt/', descripcion: 'Tablero de rendición de cuentas de la Dirección General de Caminos -DGC- (MICIVI).' },
  { nombre_institucion: 'Ministerio de Cultura y Deportes', siglas: 'MCD', tipo_dependencia: 'Ministerios', dependencia: '', link_tablero: 'https://mcd.gob.gt/?page_id=163', descripcion: 'Tablero de rendición de cuentas del Ministerio de Cultura y Deportes.' },
  { nombre_institucion: 'Ministerio de la Defensa Nacional', siglas: 'MINDEF', tipo_dependencia: 'Ministerios', dependencia: '', link_tablero: 'https://www.mindef.mil.gt/externos/tablerorc.html', descripcion: 'Tablero de rendición de cuentas del Ministerio de la Defensa Nacional.' },
  { nombre_institucion: 'Ministerio de Desarrollo Social', siglas: 'MIDES', tipo_dependencia: 'Ministerios', dependencia: '', link_tablero: 'https://www.mides.gob.gt/', descripcion: 'Tablero de rendición de cuentas del Ministerio de Desarrollo Social.' },
  { nombre_institucion: 'Ministerio de Economía', siglas: 'MINECO', tipo_dependencia: 'Ministerios', dependencia: '', link_tablero: 'https://www.mineco.gob.gt/transparencia/tu-gobierno-en-numeros', descripcion: 'Tablero de rendición de cuentas del Ministerio de Economía.' },
  { nombre_institucion: 'Ministerio de Educación', siglas: 'MINEDUC', tipo_dependencia: 'Ministerios', dependencia: '', link_tablero: 'https://www.mineduc.gob.gt/mineduc/es/rendicioncuentas', descripcion: 'Tablero de rendición de cuentas del Ministerio de Educación.' },
  { nombre_institucion: 'Ministerio de Energía y Minas', siglas: 'MEM', tipo_dependencia: 'Ministerios', dependencia: '', link_tablero: 'https://mem.gob.gt/tugobiernoennumeros/', descripcion: 'Tablero de rendición de cuentas del Ministerio de Energía y Minas.' },
  { nombre_institucion: 'Ministerio de Finanzas Públicas', siglas: 'MINFIN', tipo_dependencia: 'Ministerios', dependencia: '', link_tablero: 'https://transparenciapresupuestaria.minfin.gob.gt/ejecucion-del-presupuesto-de-la-administracion-central/', descripcion: 'Tablero de rendición de cuentas del Ministerio de Finanzas Públicas.' },
  { nombre_institucion: 'Ministerio de Gobernación', siglas: 'MINGOB', tipo_dependencia: 'Ministerios', dependencia: '', link_tablero: 'https://mingob.gob.gt/tu-gobierno-en-numeros-agosto-2026/', descripcion: 'Tablero de rendición de cuentas del Ministerio de Gobernación.' },
  { nombre_institucion: 'Ministerio de Relaciones Exteriores', siglas: 'MINEX', tipo_dependencia: 'Ministerios', dependencia: '', link_tablero: 'https://www.minex.gob.gt/din/1411-ley-de-acceso-a-la-informacion-publica', descripcion: 'Tablero de rendición de cuentas del Ministerio de Relaciones Exteriores.' },
  { nombre_institucion: 'Ministerio de Salud Pública y Asistencia Social', siglas: 'MSPAS', tipo_dependencia: 'Ministerios', dependencia: '', link_tablero: 'https://www.mspas.gob.gt/transparencia/tablero-de-rendicion-de-cuentas', descripcion: 'Tablero de rendición de cuentas del Ministerio de Salud Pública y Asistencia Social.' },
  { nombre_institucion: 'Ministerio de Trabajo y Previsión Social', siglas: 'MINTRAB', tipo_dependencia: 'Ministerios', dependencia: '', link_tablero: 'https://www.mintrabajo.gob.gt/', descripcion: 'Tablero de rendición de cuentas del Ministerio de Trabajo y Previsión Social.' },
  { nombre_institucion: 'Secretaría de Planificación y Programación de la Presidencia', siglas: 'SEGEPLAN', tipo_dependencia: 'Secretarías', dependencia: '', link_tablero: 'https://portal.segeplan.gob.gt/segeplan/?page_id=8353', descripcion: 'Tablero de rendición de cuentas de la Secretaría de Planificación y Programación de la Presidencia.' },
  { nombre_institucion: 'Comisión Nacional Contra la Corrupción', siglas: 'CNC', tipo_dependencia: 'Otras dependencias', dependencia: '', link_tablero: 'https://sgp.gob.gt/web/index.php/uip/informacion-publica-de-oficio/category/371-2026', descripcion: 'Tablero de rendición de cuentas de la Comisión Nacional Contra la Corrupción.' }
]);

// ---------------------------------------------------------------------------
// AdminData (módulo `tableros`)
// ---------------------------------------------------------------------------

export interface TableroAdmin extends Tablero {
  docId: string;
  /** Versión leída: se devuelve al actualizar o eliminar (control de concurrencia). */
  version: string;
}

export interface AdminDataTableros {
  /** Los tableros (82 en la semilla), ordenados por id. */
  listarTableros(): Promise<TableroAdmin[]>;
  crearTablero(entrada: EntradaTablero): Promise<ResultadoEscritura<TableroAdmin>>;
  actualizarTablero(id: number, entrada: EntradaTablero, version: string): Promise<ResultadoEscritura<TableroAdmin>>;
  eliminarTablero(id: number, version: string): Promise<ResultadoEscritura<null>>;
}
