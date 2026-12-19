// Textos editables del sitio público (`pia_site_texts`, paquetes `texts_<módulo>`).
//
// - El catálogo de claves y textos por defecto sale del SITIO PÚBLICO NUEVO (objeto `editables` de
//   apps/publico/messages/es/<espacio>.json), copiado a ./textos-catalogo.generado.ts por
//   scripts/admin/generar-catalogos-admin.mjs. Así el panel no ofrece una clave que el sitio no lee ni
//   le falta una que sí lee. Paquete -> espacio: portal = inicio + comun (encabezado y pie);
//   directorio/tableros/canales/riesgo = su página + comun salvo la marca (header.pia_abbr/pia_name),
//   que solo se edita en el portal (igual que el panel heredado).
// - Solo se guardan los textos que difieren del valor por defecto (un documento por clave).
// - Texto plano: el sitio público muestra el texto tal cual (nunca como HTML). Un texto con
//   etiquetas o esquemas peligrosos se RECHAZA con un error del campo (no se limpia en silencio).
// - textosADocs / docsATextos son el port de siteTextsToDocs / docsToSiteTexts de js/firebase/model.js
//   (prueba de paridad en test/admin/textos.test.ts).

import { toSafeDocId } from '../firebase/modelo';
import type { BundleKey } from '../tipos';
import type { ResultadoEscritura } from './admin-data';
import { COLECCIONES } from './constantes';
import { ErrorDatos } from './errores';
import type { DocPia } from './modelo';
import { huella } from './utilidades';
import { CATALOGO_TEXTOS } from './textos-catalogo.generado';

export const MODULOS_TEXTOS = Object.freeze(['portal', 'directorio', 'tableros', 'canales', 'riesgo'] as const);
export type ModuloTextos = (typeof MODULOS_TEXTOS)[number];

export function esModuloTextos(v: unknown): v is ModuloTextos {
  return typeof v === 'string' && (MODULOS_TEXTOS as readonly string[]).includes(v);
}

export type PaqueteTextos = Extract<BundleKey, `texts_${string}`>;

export function paqueteDeTextos(m: ModuloTextos): PaqueteTextos {
  return `texts_${m}`;
}

export function moduloDePaqueteTextos(clave: string): ModuloTextos | null {
  const m = clave.startsWith('texts_') ? clave.slice('texts_'.length) : '';
  return esModuloTextos(m) ? m : null;
}

// ---------------------------------------------------------------------------
// Catálogo (generado)
// ---------------------------------------------------------------------------

export interface IdiomaCatalogo {
  /** Código del sitio público ('es', 'en', 'quc'…). */
  codigo: string;
  nombre: string;
  /** Clave del paquete `multilingual` ('es', 'en', 'kiche'…). */
  claveHeredada: string;
}

export interface SeccionTextos { id: string; etiqueta: string; descripcion: string }

export interface EntradaTexto {
  clave: string;
  seccion: string;
  etiqueta: string;
  descripcion: string;
  /** Texto por defecto del sitio público (catálogo español). */
  porDefecto: string;
  /** Largo máximo (catálogo del panel heredado; nunca más que las reglas: 4000). */
  maximo: number;
  multilinea: boolean;
  /** Espacio del catálogo público ('inicio', 'comun'…). */
  espacio: string;
  /** Traducción del catálogo público por idioma heredado ('en', 'kiche'…), solo si difiere del español. */
  traducciones: Readonly<Record<string, string>>;
}

export interface CatalogoModuloTextos {
  titulo: string;
  /** Ruta de la página en el sitio público (sin prefijo de idioma). */
  ruta: string;
  secciones: readonly SeccionTextos[];
  entradas: readonly EntradaTexto[];
}

export interface CatalogoTextosGenerado {
  idiomas: readonly IdiomaCatalogo[];
  modulos: Readonly<Record<ModuloTextos, CatalogoModuloTextos>>;
}

export function catalogoTextos(m: ModuloTextos): CatalogoModuloTextos {
  return CATALOGO_TEXTOS.modulos[m];
}

/** Idiomas del sitio público (con su clave heredada), en el orden del selector público. */
export function idiomasSitio(): readonly IdiomaCatalogo[] {
  return CATALOGO_TEXTOS.idiomas;
}

const indices = new Map<ModuloTextos, Map<string, EntradaTexto>>();

export function entradaTexto(m: ModuloTextos, clave: string): EntradaTexto | undefined {
  let mapa = indices.get(m);
  if (!mapa) {
    mapa = new Map(catalogoTextos(m).entradas.map((e) => [e.clave, e]));
    indices.set(m, mapa);
  }
  return mapa.get(clave);
}

// ---------------------------------------------------------------------------
// Port de siteTextsToDocs / docsToSiteTexts (js/firebase/model.js)
// ---------------------------------------------------------------------------

type Obj = Record<string, unknown>;

/** Claves que nunca se copian a un objeto (contaminación del prototipo). */
export const CLAVES_PROHIBIDAS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

function str(v: unknown, max = 4000): string {
  if (v === null || v === undefined) return '';
  // eslint-disable-next-line @typescript-eslint/no-base-to-string -- misma conversión que model.js
  return String(v).slice(0, max);
}

function esObjeto(v: unknown): v is Obj {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

/** Array.isArray sin estrechar el tipo (con listas `readonly` el guardia deja los elementos como any). */
const esLista = (v: unknown): boolean => Array.isArray(v);

export interface DocTexto {
  docId: string;
  module_key: string;
  text_key: string;
  text_value: string;
  updated_by: string;
  updated_at_iso: string;
}

export interface TextosJson { overrides?: unknown; updatedAt?: unknown; updatedBy?: unknown }

/** Id del documento de una clave (el mismo que genera siteTextsToDocs). */
export function docIdTexto(m: string, clave: string, i = 0): string {
  return toSafeDocId('txt', `${m}_${clave}`, i);
}

/** Port de siteTextsToDocs: textos de un módulo -> un documento por clave. */
export function textosADocs(m: string, t: TextosJson | null | undefined): DocPia<DocTexto>[] {
  const r: TextosJson = esObjeto(t) ? t : {};
  const overrides = esObjeto(r.overrides) ? r.overrides : {};
  return Object.entries(overrides)
    .filter(([k]) => !CLAVES_PROHIBIDAS.has(k))
    .map(([k, v], i) => {
      const data: DocTexto = {
        docId: docIdTexto(m, k, i),
        module_key: str(m, 40),
        text_key: str(k, 150),
        text_value: str(v, 4000),
        updated_by: str(r.updatedBy, 150),
        updated_at_iso: str(r.updatedAt, 50)
      };
      return { collection: COLECCIONES.siteTexts, id: data.docId, data };
    });
}

export interface TextosModuloJson { overrides: Record<string, string>; updatedAt: string; updatedBy: string }

/** Port de docsToSiteTexts: documentos -> { [módulo]: { overrides, updatedAt, updatedBy } }. */
export function docsATextos(docs: readonly Obj[] = []): Record<ModuloTextos, TextosModuloJson> {
  const out = {} as Record<ModuloTextos, TextosModuloJson>;
  for (const m of MODULOS_TEXTOS) out[m] = { overrides: {}, updatedAt: '', updatedBy: '' };
  const ordenados = [...docs].sort((a, b) => str(a.text_key).localeCompare(str(b.text_key)));
  for (const d of ordenados) {
    const mk = d.module_key;
    if (!esModuloTextos(mk)) continue;
    const clave = str(d.text_key);
    if (CLAVES_PROHIBIDAS.has(clave)) continue;
    const m = out[mk];
    m.overrides[clave] = str(d.text_value);
    if (str(d.updated_at_iso) >= m.updatedAt) {
      m.updatedAt = str(d.updated_at_iso);
      m.updatedBy = str(d.updated_by);
    }
  }
  return out;
}

/** Payload público de `texts_<módulo>` (buildBundlePayload de model.js): solo las ediciones. */
export function payloadTextos(m: ModuloTextos, docs: readonly Obj[]): Record<string, string> {
  return docsATextos(docs)[m].overrides;
}

// ---------------------------------------------------------------------------
// Validación (texto plano)
// ---------------------------------------------------------------------------

/** Mismas secuencias que rechazaba el panel heredado (DANGEROUS_TEXT_PATTERNS). */
const PATRONES_PELIGROSOS: readonly RegExp[] = [
  /<\s*\/?\s*[a-z!][^>]*>/i,
  /<\s*script/i,
  /\b(?:javascript|vbscript)\s*:/i,
  /\bon[a-z]+\s*=/i,
  /data\s*:\s*text\/html/i
];

export const MENSAJE_SOLO_TEXTO = 'Solo se admite texto plano: el sitio público muestra el texto tal cual, sin interpretar HTML. Quite las etiquetas (<…>) o secuencias como «javascript:» u «onclick=».';

export function tieneMarcado(texto: string): boolean {
  return PATRONES_PELIGROSOS.some((rx) => rx.test(texto));
}

/**
 * Limpia un texto como el panel heredado: saltos de línea normalizados (o convertidos en espacios si
 * el campo no es multilínea), sin caracteres de control, sin espacios en los bordes.
 */
export function limpiarTextoEditable(valor: string, multilinea: boolean): string {
  let t = valor.replace(/\r\n?/g, '\n');
  if (!multilinea) t = t.replace(/\n+/g, ' ');
  return t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

/** Problema de un texto para una entrada del catálogo ('' si es válido). */
export function problemaTexto(e: Pick<EntradaTexto, 'etiqueta' | 'maximo'>, limpio: string): string {
  if (!limpio) return 'El texto no puede quedar vacío. Para volver al texto original use «Restaurar».';
  if (limpio.length > e.maximo) return `Admite como máximo ${e.maximo} caracteres (tiene ${limpio.length}).`;
  if (tieneMarcado(limpio)) return MENSAJE_SOLO_TEXTO;
  return '';
}

export interface CambioTexto {
  clave: string;
  /** Texto nuevo (en español). Igual al texto por defecto = quitar la edición. */
  valor: string;
  /** `version` del texto que el operador vio (TextoAdmin.version). */
  version: string;
}

export interface CambioTextoValidado { clave: string; valor: string; version: string; entrada: EntradaTexto }

/** Valida los cambios de un módulo; errores por clave en ErrorDatos.campos. */
export function validarCambiosTextos(m: unknown, cambios: readonly CambioTexto[]): { modulo: ModuloTextos; cambios: CambioTextoValidado[] } {
  if (!esModuloTextos(m)) throw new ErrorDatos('validacion', 'Módulo de textos no reconocido.');
  if (!esLista(cambios) || cambios.length === 0) throw new ErrorDatos('validacion', 'No hay cambios para guardar.');
  const cat = catalogoTextos(m);
  if (cambios.length > cat.entradas.length) throw new ErrorDatos('validacion', 'La cantidad de textos enviados excede el catálogo.');
  const campos: Record<string, string> = {};
  const vistos = new Set<string>();
  const out: CambioTextoValidado[] = [];
  for (const c of cambios) {
    const clave = typeof c?.clave === 'string' ? c.clave : '';
    const entrada = clave && !CLAVES_PROHIBIDAS.has(clave) ? entradaTexto(m, clave) : undefined;
    if (!entrada) {
      const etiqueta = !clave ? '(sin clave)' : CLAVES_PROHIBIDAS.has(clave) ? '(clave no permitida)' : clave;
      campos[etiqueta] = 'Este texto no existe en el catálogo del sitio público.';
      continue;
    }
    if (vistos.has(clave)) {
      campos[clave] = 'El texto se envió dos veces.';
      continue;
    }
    vistos.add(clave);
    if (typeof c.valor !== 'string') {
      campos[clave] = 'El valor debe ser texto.';
      continue;
    }
    const valor = limpiarTextoEditable(c.valor, entrada.multilinea);
    const problema = problemaTexto(entrada, valor);
    if (problema) campos[clave] = problema;
    else out.push({ clave, valor, version: typeof c.version === 'string' ? c.version : '', entrada });
  }
  const n = Object.keys(campos).length;
  if (n) throw new ErrorDatos('validacion', n === 1 ? `Revise el texto marcado: ${Object.values(campos)[0] ?? ''}` : `Revise los ${n} textos marcados.`, campos);
  return { modulo: m, cambios: out };
}

// ---------------------------------------------------------------------------
// Estado para el panel
// ---------------------------------------------------------------------------

export interface TextoAdmin extends EntradaTexto {
  /** Texto que muestra hoy el sitio en español (edición o valor por defecto). */
  actual: string;
  modificado: boolean;
  /** Huella del texto actual (control de concurrencia por clave). */
  version: string;
}

export interface EstadoTextos {
  modulo: ModuloTextos;
  titulo: string;
  ruta: string;
  paquete: PaqueteTextos;
  secciones: readonly SeccionTextos[];
  textos: TextoAdmin[];
  /** Ediciones guardadas cuya clave ya no existe en el sitio público nuevo (no se muestran). */
  huerfanos: { clave: string; valor: string; version: string }[];
  actualizado: string;
  actualizadoPor: string;
}

export function versionTexto(actual: string): string {
  return huella(`t:${actual}`);
}

export function estadoTextos(m: ModuloTextos, t: TextosModuloJson): EstadoTextos {
  const cat = catalogoTextos(m);
  const claves = new Set(cat.entradas.map((e) => e.clave));
  const textos = cat.entradas.map((e): TextoAdmin => {
    const editado = Object.prototype.hasOwnProperty.call(t.overrides, e.clave) ? t.overrides[e.clave] : undefined;
    const actual = editado ?? e.porDefecto;
    return { ...e, actual, modificado: editado !== undefined && editado !== e.porDefecto, version: versionTexto(actual) };
  });
  const huerfanos = Object.entries(t.overrides)
    .filter(([k]) => !claves.has(k))
    .map(([clave, valor]) => ({ clave, valor, version: versionTexto(valor) }));
  return {
    modulo: m, titulo: cat.titulo, ruta: cat.ruta, paquete: paqueteDeTextos(m), secciones: cat.secciones,
    textos, huerfanos, actualizado: t.updatedAt, actualizadoPor: t.updatedBy
  };
}

export interface ResumenTextos {
  modulo: ModuloTextos;
  titulo: string;
  total: number;
  modificados: number;
  actualizado: string;
}

/** Qué restaurar al texto original. `huerfanos` borra las ediciones que el sitio ya no usa. */
export type AlcanceRestaurar =
  | { tipo: 'clave'; clave: string }
  | { tipo: 'seccion'; seccion: string }
  | { tipo: 'todo' }
  | { tipo: 'huerfanos' };

/** Claves con edición guardada que abarca un alcance (para restaurar). */
export function clavesARestaurar(estado: EstadoTextos, alcance: AlcanceRestaurar): string[] {
  switch (alcance.tipo) {
    case 'clave': {
      const e = estado.textos.find((x) => x.clave === alcance.clave);
      if (!e) throw new ErrorDatos('validacion', 'Este texto no existe en el catálogo del sitio público.');
      return e.modificado ? [e.clave] : [];
    }
    case 'seccion':
      if (!estado.secciones.some((s) => s.id === alcance.seccion)) throw new ErrorDatos('validacion', 'La sección no existe en el catálogo.');
      return estado.textos.filter((e) => e.seccion === alcance.seccion && e.modificado).map((e) => e.clave);
    case 'todo':
      return estado.textos.filter((e) => e.modificado).map((e) => e.clave);
    case 'huerfanos':
      return estado.huerfanos.map((h) => h.clave);
  }
}

/** Descripción de un alcance para la bitácora. */
export function describirAlcance(alcance: AlcanceRestaurar, titulo: string): string {
  switch (alcance.tipo) {
    case 'clave': return `clave '${alcance.clave}' de '${titulo}'`;
    case 'seccion': return `sección '${alcance.seccion}' de '${titulo}'`;
    case 'todo': return `todos los textos de '${titulo}'`;
    case 'huerfanos': return `ediciones sin uso en el sitio público de '${titulo}'`;
  }
}

// ---------------------------------------------------------------------------
// Parte de AdminData (implementada en ./firebase/textos.ts)
// ---------------------------------------------------------------------------

export interface AdminDataTextos {
  /** Módulos de textos que el usuario puede editar, con totales. */
  resumenTextos(): Promise<ResumenTextos[]>;
  leerTextos(modulo: ModuloTextos): Promise<EstadoTextos>;
  /**
   * Guarda textos (control por clave: si otro operador cambió una de esas claves después de leerla,
   * ErrorDatos('conflicto') con la clave en `campos`; los demás cambios no se aplican).
   */
  guardarTextos(modulo: ModuloTextos, cambios: readonly CambioTexto[]): Promise<ResultadoEscritura<EstadoTextos>>;
  /** Vuelve al texto original. `versiones`: clave -> version vista (las claves editadas del alcance). */
  restaurarTextos(modulo: ModuloTextos, alcance: AlcanceRestaurar, versiones: Readonly<Record<string, string>>): Promise<ResultadoEscritura<EstadoTextos>>;
}
