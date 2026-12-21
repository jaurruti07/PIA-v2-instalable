// Canales por la Integridad (módulo `canales`): conversión JSON <-> documentos de
// `pia_canales_integridad` y `pia_canales_config`, validación de lo que escribe el operador y la
// auditoría de calidad de datos que mostraba el panel heredado.
//
// Port en TypeScript de computeCanalesCount, canalToDoc, canalDocToJson, docsToCanales,
// canalesSettingsToDocs y docsToCanalesSettings del modelo heredado, y de runAdminCanalesAudit
// de admin/js/app.js. test/admin/directorio-canales.test.ts compara con el modelo heredado (resultados congelados).

import { SECTORES } from '../tipos';
import { normalizeSector, toSafeDocId } from '../firebase/modelo';
import { COLECCIONES } from './constantes';
import { ErrorDatos } from './errores';
import {
  bool, correoCampo, int, porNumero, str, telefonoCampo, textoCampo, urlCampo, type Campos, type Obj
} from './directorio-canales-comun';
import type { DocPia } from './modelo';
import { limpiarTexto } from './validacion';

/** Clave del campo de protocolo en el JSON público (con espacio y tilde, como en el sitio heredado). */
export const CAMPO_PROTOCOLO = 'Protocolo de actuación';

/** Registro de canales en la forma JSON del paquete público `canales` (canalDocToJson). */
export interface RegistroCanal {
  id: number;
  institucion: string;
  tipo: string;
  canales: number;
  correo: string;
  telefono: string;
  formulario: string;
  tipocom: string;
  otro: string;
  direccion: string;
  ubicacion: string;
  horario: string;
  'Protocolo de actuación': boolean;
}

/** Registro tal como lo recibe la pantalla del panel: el JSON público + docId y versión leída. */
export interface RegistroCanalAdmin extends RegistroCanal {
  docId: string;
  /** Versión leída: se devuelve al actualizar o eliminar (control de concurrencia). */
  version: string;
}

/** Banderas de la página pública de Canales tal como las muestra el panel. */
export interface ConfigCanalesAdmin {
  showProtocolos: boolean;
  showDashboardCnc: boolean;
  /** Fecha ISO del último cambio ('' = configuración inicial). */
  actualizado: string;
}

/** Cambio parcial de la configuración (cada interruptor cambia una sola bandera, como el heredado). */
export interface CambioConfigCanales {
  showProtocolos?: boolean;
  showDashboardCnc?: boolean;
}

export interface DocCanal {
  docId: string; id: number; institucion: string; tipo: string; canales: number; correo: string; telefono: string;
  formulario: string; tipocom: string; otro: string; direccion: string; ubicacion: string; horario: string;
  protocolo_actuacion: boolean;
}

/** Port de computeCanalesCount: canales de denuncia de una institución (mínimo 1). */
export function contarCanalesRegistro(item: Obj): number {
  let n = 0;
  const lleno = (v: unknown) => Boolean(v) && str(v).trim() !== '';
  if (lleno(item.telefono)) n++;
  if (lleno(item.correo)) n++;
  if (lleno(item.formulario)) n++;
  const dir = str(item.direccion || item.ubicacion || '');
  const tipocom = str(item.tipocom || '').toLowerCase();
  if (dir.trim().length > 0 || tipocom.includes('presencial') || tipocom.includes('oficina')) n++;
  if (lleno(item.otro)) n++;
  return n > 0 ? n : 1;
}

/** docId de un registro de canales (`canal_<id>`). */
export function canalDocId(id: unknown, idx = 0): string {
  return toSafeDocId('canal', id, idx);
}

/** Port de canalToDoc. */
export function canalADoc(row: unknown, idx = 0): DocPia<DocCanal> {
  const r: Obj = row && typeof row === 'object' ? (row as Obj) : {};
  const id = int(r.id ?? idx + 1, 0, 1000000, idx + 1);
  const data: DocCanal = {
    docId: canalDocId(id, idx),
    id,
    institucion: str(r.institucion, 300) || 'Institución sin nombre',
    tipo: normalizeSector(r.tipo),
    canales: int(r.canales ?? contarCanalesRegistro(r), 0, 500, 1),
    correo: str(r.correo, 300),
    telefono: str(r.telefono, 200),
    formulario: str(r.formulario, 700),
    tipocom: str(r.tipocom, 250),
    otro: str(r.otro, 600),
    direccion: str(r.direccion, 600),
    ubicacion: str(r.ubicacion, 600),
    horario: str(r.horario, 300),
    protocolo_actuacion: bool(r[CAMPO_PROTOCOLO] ?? r.protocolo_actuacion)
  };
  return { collection: COLECCIONES.canales, id: data.docId, data };
}

/** Port de canalesToDocs. */
export function canalesADocs(lista: unknown): DocPia<DocCanal>[] {
  return (Array.isArray(lista) ? (lista as unknown[]) : []).map((row, i) => canalADoc(row, i));
}

/** Port de canalDocToJson. */
export function docARegistroCanal(d: Obj): RegistroCanal {
  return {
    id: int(d.id, 0, 1000000, 0),
    institucion: str(d.institucion),
    tipo: normalizeSector(d.tipo),
    canales: int(d.canales, 0, 500, 1),
    correo: str(d.correo),
    telefono: str(d.telefono),
    formulario: str(d.formulario),
    tipocom: str(d.tipocom),
    otro: str(d.otro),
    direccion: str(d.direccion),
    ubicacion: str(d.ubicacion),
    horario: str(d.horario),
    [CAMPO_PROTOCOLO]: bool(d.protocolo_actuacion)
  };
}

/** Port de docsToCanales: payload del paquete público `canales` (orden por id). */
export function docsACanales(docs: readonly Obj[] = []): RegistroCanal[] {
  return [...docs].sort(porNumero('id')).map(docARegistroCanal);
}

// ---------------------------------------------------------------------------
// Configuración de la página (pia_canales_config/config_1 -> paquete `canales_settings`)
// ---------------------------------------------------------------------------

export interface ConfigCanalesJson { showProtocolos: boolean; showDashboardCnc: boolean; updatedAt: string; updatedBy: string }
export interface DocConfigCanales {
  docId: string; id: number; show_protocolos: boolean; show_dashboard_cnc: boolean; updated_at_iso: string; updated_by: string;
}

export const DOC_CONFIG_CANALES = 'config_1';

/** Port de canalesSettingsToDocs. */
export function configCanalesADocs(obj: unknown): DocPia<DocConfigCanales>[] {
  const r: Obj = obj && typeof obj === 'object' && !Array.isArray(obj) ? (obj as Obj) : {};
  const data: DocConfigCanales = {
    docId: DOC_CONFIG_CANALES,
    id: 1,
    show_protocolos: bool(r.showProtocolos),
    show_dashboard_cnc: bool(r.showDashboardCnc),
    updated_at_iso: str(r.updatedAt, 50),
    updated_by: str(r.updatedBy, 150)
  };
  return [{ collection: COLECCIONES.canalesConfig, id: data.docId, data }];
}

/** Port de docsToCanalesSettings (`updatedBy` se quita al publicar: ver paqueteADoc). */
export function docsAConfigCanales(docs: readonly Obj[] = []): ConfigCanalesJson {
  const d: Obj = docs[0] ?? {};
  return {
    showProtocolos: bool(d.show_protocolos),
    showDashboardCnc: bool(d.show_dashboard_cnc),
    updatedAt: str(d.updated_at_iso),
    updatedBy: str(d.updated_by)
  };
}

// ---------------------------------------------------------------------------
// Validación (límites de isValidPiaCanalesIntegridad y del panel heredado)
// ---------------------------------------------------------------------------

/** Modalidades que ofrecía el formulario heredado (se conserva cualquier otro valor ya guardado). */
/**
 * Largo máximo de los textos largos de un canal (el panel muestra un contador al acercarse). Más corto
 * que lo que aceptan las reglas (600/300): con más, la tarjeta pública se desborda. La semilla llega a
 * 127 caracteres.
 */
export const LARGOS_CANAL = Object.freeze({ otro: 200, direccion: 250, ubicacion: 250, horario: 120 });

export const MODALIDADES_CANALES: readonly string[] = Object.freeze([
  'Verbal y escrita', 'Escrita', 'Digital y telefónica', 'Verbal, escrita y digital', 'Electrónica'
]);

/** Horario que el formulario heredado proponía para un registro nuevo (hoy solo es el ejemplo del campo). */
export const HORARIO_CANALES_POR_DEFECTO = 'Lunes a viernes, de 08:00 a 16:30 horas';

export interface EntradaCanal {
  institucion: string;
  tipo: string;
  correo?: string;
  telefono?: string;
  formulario?: string;
  tipocom?: string;
  otro?: string;
  direccion?: string;
  ubicacion?: string;
  horario?: string;
  protocolo?: boolean;
}

export interface CanalValidado {
  institucion: string;
  tipo: string;
  /** Calculado (contarCanalesRegistro), igual que normalize() del módulo heredado. */
  canales: number;
  correo: string;
  telefono: string;
  formulario: string;
  tipocom: string;
  otro: string;
  direccion: string;
  ubicacion: string;
  horario: string;
  protocolo: boolean;
}

/**
 * Valida un registro de canales con errores por campo. Correo, teléfono y formulario aceptan además
 * los textos «No disponible», «N/A», «No aplica»… que el sitio público muestra tal cual.
 */
export function validarCanal(e: EntradaCanal): CanalValidado {
  const campos: Campos = {};
  const institucion = textoCampo(campos, 'institucion', e.institucion, 'El nombre de la institución', { min: 3, max: 300 });
  const tipo = limpiarTexto(e.tipo);
  if (!(SECTORES as readonly string[]).includes(tipo)) campos.tipo = 'Elija una clasificación de la lista.';
  const correo = correoCampo(campos, 'correo', e.correo, 'El correo de denuncias', { max: 300, permitirNoDisponible: true });
  const telefono = telefonoCampo(campos, 'telefono', e.telefono, 'El teléfono', { max: 200, permitirNoDisponible: true });
  const formulario = urlCampo(campos, 'formulario', e.formulario, 'El formulario web', { max: 700, permitirNoDisponible: true });
  const tipocom = textoCampo(campos, 'tipocom', e.tipocom, 'La modalidad', { max: 250 });
  const otro = textoCampo(campos, 'otro', e.otro, 'Otros canales', { max: LARGOS_CANAL.otro });
  const direccion = textoCampo(campos, 'direccion', e.direccion, 'La dirección', { max: LARGOS_CANAL.direccion });
  const ubicacion = textoCampo(campos, 'ubicacion', e.ubicacion, 'La ubicación', { max: LARGOS_CANAL.ubicacion });
  const horario = textoCampo(campos, 'horario', e.horario, 'El horario', { max: LARGOS_CANAL.horario });
  const claves = Object.keys(campos);
  if (claves.length) {
    throw new ErrorDatos('validacion', claves.length === 1 ? (campos[claves[0] ?? ''] ?? '') : `Revise los ${claves.length} campos marcados.`, campos);
  }
  const base = { institucion, tipo, correo, telefono, formulario, tipocom, otro, direccion, ubicacion, horario };
  return { ...base, canales: contarCanalesRegistro(base), protocolo: e.protocolo === true };
}

/** Registro JSON (forma del paquete) a partir de lo validado y su id. */
export function canalValidadoARegistro(id: number, v: CanalValidado): RegistroCanal {
  return {
    id, institucion: v.institucion, tipo: v.tipo, canales: v.canales, correo: v.correo, telefono: v.telefono,
    formulario: v.formulario, tipocom: v.tipocom, otro: v.otro, direccion: v.direccion, ubicacion: v.ubicacion,
    horario: v.horario, [CAMPO_PROTOCOLO]: v.protocolo
  };
}

// ---------------------------------------------------------------------------
// Auditoría de calidad de datos (runAdminCanalesAudit del panel heredado, sin cambios de regla)
// ---------------------------------------------------------------------------

export interface ObservacionCanal {
  id: number;
  nombre: string;
  declarado: number;
  calculado: number;
  observaciones: string[];
}

/** Registros con observaciones: 0 vías de contacto, canales declarados distintos de los hallados, correo o teléfono atípicos. */
export function auditarCanales(lista: readonly RegistroCanal[]): ObservacionCanal[] {
  const out: ObservacionCanal[] = [];
  lista.forEach((item, idx) => {
    const nombre = item.institucion || `Institución #${idx + 1}`;
    const tel = item.telefono.trim();
    const correo = item.correo.trim();
    const form = item.formulario.trim();
    const dir = (item.direccion || item.ubicacion).trim();
    const tipocom = item.tipocom.trim().toLowerCase();
    let calculado = 0;
    if (tel) calculado++;
    if (correo) calculado++;
    if (form) calculado++;
    if (dir.length > 0 || ['presencial', 'verbal', 'escrita', 'oficina', 'unidad'].some((p) => tipocom.includes(p))) calculado++;
    if (item.otro.trim()) calculado++;
    const observaciones: string[] = [];
    if (calculado === 0) observaciones.push('0 canales de contacto o denuncia detectados.');
    if (item.canales !== calculado) observaciones.push(`Declaró ${item.canales} canales pero se identificaron ${calculado} vías de contacto registradas.`);
    if (correo && !correo.includes('@')) observaciones.push(`Correo registrado con formato atípico («${correo}»).`);
    if (tel && !/\d/.test(tel)) observaciones.push(`Teléfono registrado sin caracteres numéricos («${tel}»).`);
    if (observaciones.length) out.push({ id: item.id, nombre, declarado: item.canales, calculado, observaciones });
  });
  return out;
}
