// Directorio de Acceso al Ejecutivo (módulo `directorio`): conversión JSON <-> documentos de
// `pia_directorio_acceso` + `pia_directorio_enlaces` y validación de lo que escribe el operador.
//
// Port en TypeScript de directorioEnlacesToDocs, directorioRecordToDocs, directorioDocToJson y
// docsToDirectorio del modelo heredado (js/firebase/model.js, ya borrado). La semilla y el panel usan
// este port; test/admin/directorio-canales.test.ts lo compara, sobre los datos de la semilla, con los
// resultados congelados del modelo heredado (test/oraculo-heredado.ts).

import { problemaAscii } from '../caracteres';
import { SECTORES } from '../tipos';
import { normalizeSector, toSafeDocId } from '../firebase/modelo';
import { COLECCIONES } from './constantes';
import { ErrorDatos } from './errores';
import {
  agruparPor, bool, correoCampo, esUrlWeb, int, num, porNumero, str, telefonoCampo, textoCampo, urlCampo,
  type Campos, type Obj
} from './directorio-canales-comun';
import type { DocPia } from './modelo';
import { limpiarTexto } from './validacion';

/** Registro del directorio en la forma JSON del paquete público `directorio` (directorioDocToJson). */
export interface RegistroDirectorio {
  id: number;
  nombre_institucion: string;
  siglas: string;
  sector: string;
  correo: string;
  telefono: string;
  direccion: string;
  horario_atencion: string;
  solicitud_en_linea: boolean;
  informacion_publica_oficio: boolean;
  sitio_web: string;
  latitud: number;
  longitud: number;
  ultima_actualizacion: string;
  enlaces_solicitud: string[];
  enlaces_oficio: string[];
}

/** Registro tal como lo recibe la pantalla del panel: el JSON público + docId y versión leída. */
export interface RegistroDirectorioAdmin extends RegistroDirectorio {
  docId: string;
  /** Versión leída: se devuelve al actualizar o eliminar (control de concurrencia). */
  version: string;
}

export interface DocDirectorio {
  docId: string; id: number; nombre_institucion: string; siglas: string; sector: string; correo: string;
  telefono: string; direccion: string; horario_atencion: string; solicitud_en_linea: boolean;
  informacion_publica_oficio: boolean; sitio_web: string; latitud: number; longitud: number; ultima_actualizacion: string;
}

export interface DocEnlaceDirectorio {
  docId: string; fk_directorio_doc_id: string; directorio_id: number; tipo_enlace: 'solicitud' | 'oficio'; url: string; orden: number;
}

/** docId del documento padre de un registro (`dir_<id>`). */
export function directorioDocId(id: unknown, idx = 0): string {
  return toSafeDocId('dir', id, idx);
}

/** Port de directorioEnlacesToDocs: enlaces hijos (solicitud y de oficio) de un registro. */
export function enlacesDirectorioADocs(parentDocId: string, numericId: unknown, solicitud: unknown = [], oficio: unknown = []): DocPia<DocEnlaceDirectorio>[] {
  const out: DocPia<DocEnlaceDirectorio>[] = [];
  const agregar = (items: unknown, tipo: 'solicitud' | 'oficio', tag: string) => {
    (Array.isArray(items) ? (items as unknown[]) : []).forEach((item, idx) => {
      const crudo = typeof item === 'string' ? item : ((item as Obj | null | undefined)?.url || '');
      const url = str(crudo, 800).trim();
      if (!url) return;
      const data: DocEnlaceDirectorio = {
        docId: toSafeDocId('enlace', `${str(numericId)}_${tag}_${idx + 1}`, idx),
        fk_directorio_doc_id: parentDocId,
        directorio_id: int(numericId, 0, 1000000, 0),
        tipo_enlace: tipo,
        url,
        orden: int(idx + 1, 0, 500, idx + 1)
      };
      out.push({ collection: COLECCIONES.directorioEnlaces, id: data.docId, data });
    });
  };
  agregar(solicitud, 'solicitud', 'sol');
  agregar(oficio, 'oficio', 'of');
  return out;
}

/** Port de directorioRecordToDocs: [documento padre, ...enlaces]. */
export function registroDirectorioADocs(row: unknown, idx = 0): [DocPia<DocDirectorio>, ...DocPia<DocEnlaceDirectorio>[]] {
  const r: Obj = row && typeof row === 'object' ? (row as Obj) : {};
  const id = int(r.id ?? idx + 1, 0, 1000000, idx + 1);
  const docId = directorioDocId(id, idx);
  const data: DocDirectorio = {
    docId,
    id,
    nombre_institucion: str(r.nombre_institucion, 300) || 'Institución',
    siglas: str(r.siglas, 100),
    sector: normalizeSector(r.sector),
    correo: str(r.correo, 300),
    telefono: str(r.telefono, 200),
    direccion: str(r.direccion, 600),
    horario_atencion: str(r.horario_atencion, 300),
    solicitud_en_linea: bool(r.solicitud_en_linea),
    informacion_publica_oficio: bool(r.informacion_publica_oficio),
    sitio_web: str(r.sitio_web, 600),
    latitud: num(r.latitud, -90, 90, 0),
    longitud: num(r.longitud, -180, 180, 0),
    ultima_actualizacion: str(r.ultima_actualizacion, 50)
  };
  return [{ collection: COLECCIONES.directorio, id: docId, data }, ...enlacesDirectorioADocs(docId, id, r.enlaces_solicitud, r.enlaces_oficio)];
}

/** Port de directorioToDocs (lista completa, p. ej. la semilla). */
export function directorioADocs(lista: unknown): DocPia[] {
  return (Array.isArray(lista) ? (lista as unknown[]) : []).flatMap((row, i) => registroDirectorioADocs(row, i) as unknown as DocPia[]);
}

/** Port de directorioDocToJson. */
export function docARegistroDirectorio(d: Obj, enlaces: readonly Obj[] = []): RegistroDirectorio {
  const ordenados = [...enlaces].sort(porNumero('orden'));
  return {
    id: int(d.id, 0, 1000000, 0),
    nombre_institucion: str(d.nombre_institucion),
    siglas: str(d.siglas),
    sector: normalizeSector(d.sector),
    correo: str(d.correo),
    telefono: str(d.telefono),
    direccion: str(d.direccion),
    horario_atencion: str(d.horario_atencion),
    solicitud_en_linea: bool(d.solicitud_en_linea),
    informacion_publica_oficio: bool(d.informacion_publica_oficio),
    sitio_web: str(d.sitio_web),
    latitud: Number(d.latitud) || 0,
    longitud: Number(d.longitud) || 0,
    ultima_actualizacion: str(d.ultima_actualizacion),
    enlaces_solicitud: ordenados.filter((e) => e.tipo_enlace === 'solicitud' && e.url).map((e) => str(e.url)),
    enlaces_oficio: ordenados.filter((e) => e.tipo_enlace === 'oficio' && e.url).map((e) => str(e.url))
  };
}

/** Port de docsToDirectorio: payload del paquete público `directorio` (orden por id). */
export function docsADirectorio(padres: readonly Obj[] = [], enlaces: readonly Obj[] = []): RegistroDirectorio[] {
  const porPadre = agruparPor(enlaces, 'fk_directorio_doc_id');
  return [...padres].sort(porNumero('id')).map((p) => docARegistroDirectorio(p, porPadre.get(p.docId) ?? []));
}

// ---------------------------------------------------------------------------
// Validación (límites de isValidPiaDirectorioAcceso / isValidPiaDirectorioEnlaces y del panel heredado)
// ---------------------------------------------------------------------------

/** Máximo de enlaces por tipo (el formulario heredado ofrecía 5 casillas de cada uno). */
/** Largo máximo de dirección y horario (ver LARGOS_CANAL: más corto que las reglas, por la tarjeta pública). */
export const LARGOS_DIRECTORIO = Object.freeze({ direccion: 250, horario_atencion: 120 });

export const MAX_ENLACES_DIRECTORIO = 5;

export interface EntradaDirectorio {
  nombre_institucion: string;
  siglas: string;
  sector: string;
  correo?: string;
  telefono?: string;
  direccion?: string;
  horario_atencion?: string;
  sitio_web?: string;
  solicitud_en_linea?: boolean;
  informacion_publica_oficio?: boolean;
  enlaces_solicitud?: readonly string[];
  enlaces_oficio?: readonly string[];
}

export interface DirectorioValidado {
  nombre_institucion: string;
  siglas: string;
  sector: string;
  correo: string;
  telefono: string;
  direccion: string;
  horario_atencion: string;
  sitio_web: string;
  solicitud_en_linea: boolean;
  informacion_publica_oficio: boolean;
  enlaces_solicitud: string[];
  enlaces_oficio: string[];
}

function enlacesCampo(campos: Campos, prefijo: string, lista: unknown, etiqueta: string): string[] {
  const crudos = (Array.isArray(lista) ? (lista as unknown[]) : []).map((x) => limpiarTexto(x));
  if (crudos.filter(Boolean).length > MAX_ENLACES_DIRECTORIO) {
    campos[prefijo] = `Se admiten como máximo ${MAX_ENLACES_DIRECTORIO} enlaces de ${etiqueta}.`;
  }
  const out: string[] = [];
  crudos.forEach((t, i) => {
    if (!t) return;
    const nombre = `${prefijo}_${i}`;
    if (t.length > 800) campos[nombre] = `El enlace ${i + 1} de ${etiqueta} admite como máximo 800 caracteres.`;
    else if (problemaAscii(t)) campos[nombre] = problemaAscii(t, `El enlace ${i + 1} de ${etiqueta}`);
    else if (!esUrlWeb(t)) campos[nombre] = `El enlace ${i + 1} de ${etiqueta} debe ser una dirección que empiece con http:// o https://.`;
    out.push(t);
  });
  return out.slice(0, MAX_ENLACES_DIRECTORIO);
}

const MENSAJE_CASILLA_SIN_ENLACE = (que: string) =>
  `Marcó que la institución tiene ${que}, pero no hay ningún enlace ni sitio web: el sitio público la mostraría como activa sin nada que abrir. Agregue un enlace o desmarque la casilla.`;

/**
 * Registros que el sitio público muestra con una casilla «sí» sin enlace ni sitio web que abrir
 * (calidad de datos: se informan en «Pendientes»; nunca se corrigen solos).
 */
export function directorioSinEnlace(lista: readonly Partial<RegistroDirectorio>[]): string[] {
  const vacia = (l: unknown) => !Array.isArray(l) || !l.some((x) => typeof x === 'string' && x.trim());
  return lista
    .filter((r) => !String(r.sitio_web ?? '').trim()
      && ((r.solicitud_en_linea === true && vacia(r.enlaces_solicitud)) || (r.informacion_publica_oficio === true && vacia(r.enlaces_oficio))))
    .map((r) => String(r.nombre_institucion ?? r.siglas ?? ''));
}

/**
 * Valida un registro del directorio (sanitizeDirectorio del panel heredado + firestore.rules), con
 * errores por campo. Sin recortes silenciosos: un texto más largo que el máximo es un error.
 * Las casillas «solicitud en línea» / «información de oficio» quedan marcadas si hay enlaces; marcadas sin
 * enlaces solo si hay sitio web (el sitio público abre ese).
 */
export function validarDirectorio(e: EntradaDirectorio): DirectorioValidado {
  const campos: Campos = {};
  const nombre_institucion = textoCampo(campos, 'nombre_institucion', e.nombre_institucion, 'El nombre de la institución', { min: 3, max: 300 });
  const siglas = textoCampo(campos, 'siglas', e.siglas, 'Las siglas', { min: 1, max: 100 });
  const sector = limpiarTexto(e.sector);
  if (!(SECTORES as readonly string[]).includes(sector)) campos.sector = 'Elija un tipo de dependencia de la lista.';
  const correo = correoCampo(campos, 'correo', e.correo, 'El correo', { max: 300 });
  const telefono = telefonoCampo(campos, 'telefono', e.telefono, 'El teléfono', { max: 200 });
  const direccion = textoCampo(campos, 'direccion', e.direccion, 'La dirección', { max: LARGOS_DIRECTORIO.direccion });
  const horario_atencion = textoCampo(campos, 'horario_atencion', e.horario_atencion, 'El horario de atención', { max: LARGOS_DIRECTORIO.horario_atencion });
  const sitio_web = urlCampo(campos, 'sitio_web', e.sitio_web, 'El sitio web', { max: 600 });
  const enlaces_solicitud = enlacesCampo(campos, 'enlaces_solicitud', e.enlaces_solicitud, 'solicitud en línea');
  const enlaces_oficio = enlacesCampo(campos, 'enlaces_oficio', e.enlaces_oficio, 'información pública de oficio');
  // Regla del sitio público (enlacesAcceso, igual que el heredado): una casilla marcada sin enlaces abre
  // el sitio web. Sin enlaces NI sitio web publicaría «Activo» sin nada que abrir: no se guarda.
  const sinNadaQueAbrir = (marcada: boolean | undefined, enlaces: readonly string[]) => marcada === true && !enlaces.length && !sitio_web;
  if (sinNadaQueAbrir(e.solicitud_en_linea, enlaces_solicitud)) campos.solicitud_en_linea = MENSAJE_CASILLA_SIN_ENLACE('solicitud de información en línea');
  if (sinNadaQueAbrir(e.informacion_publica_oficio, enlaces_oficio)) campos.informacion_publica_oficio = MENSAJE_CASILLA_SIN_ENLACE('información pública de oficio');
  const claves = Object.keys(campos);
  if (claves.length) {
    throw new ErrorDatos('validacion', claves.length === 1 ? (campos[claves[0] ?? ''] ?? '') : `Revise los ${claves.length} campos marcados.`, campos);
  }
  return {
    nombre_institucion, siglas, sector, correo, telefono, direccion, horario_atencion, sitio_web,
    solicitud_en_linea: e.solicitud_en_linea === true || enlaces_solicitud.length > 0,
    informacion_publica_oficio: e.informacion_publica_oficio === true || enlaces_oficio.length > 0,
    enlaces_solicitud, enlaces_oficio
  };
}

/** Fecha de actualización que el panel heredado ponía al guardar (todayIso: AAAA-MM-DD en UTC). */
export function fechaActualizacionDirectorio(ahora: Date = new Date()): string {
  return ahora.toISOString().slice(0, 10);
}
