// Guía multilingüe (`pia_multilingual_guide`, paquete público `multilingual`).
//
// Tres secciones, un documento por sección e idioma (clave de idioma heredada: es, en, kiche…):
// - portal: guía por voz de la portada (langName, ttsLang, modules.<módulo>.{title,text}). El sitio
//   nuevo la mezcla sobre sus textos por defecto (mezclarGuiaPortal); los por defecto del panel son
//   los mismos del sitio (generados desde apps/publico/src/features/inicio/guia-portal.json).
// - canales: guía de denuncia segura de Canales en 8 idiomas. El sitio nuevo todavía NO la muestra
//   (pendiente de migrar con la guía de Canales); se sigue editando para el sitio heredado.
// - i18n: diccionario «texto en español» -> traducción por idioma. El sitio nuevo lo aplica a los
//   textos editables fuera del español (resolverTexto). Aquí se pueden agregar términos nuevos (en el
//   panel heredado solo existían los 45 términos fijos de js/pia-i18n.js).
//
// Límites del modelo que el panel respeta (no se corrige en silencio: se rechaza):
// - firestore.rules: `payload.size() <= 80` por documento -> como máximo 80 términos por idioma.
// - js/firebase/model.js (multilingualToDocs, que usan la semilla y el panel heredado) recorta cada
//   clave a 64 caracteres -> un término en español de más de 64 caracteres no se puede guardar.
//
// multilingueADocs / docsAMultilingue: port de multilingualToDocs / docsToMultilingual (paridad en
// test/admin/multilingue.test.ts).

import { toSafeDocId } from '../firebase/modelo';
import { IDIOMAS_GUIA, MODULOS_GUIA } from '../guia-multilingue';
import { resolverTexto } from '../textos-editables';
import type { ResultadoEscritura } from './admin-data';
import { COLECCIONES } from './constantes';
import { ErrorDatos } from './errores';
import type { DocPia } from './modelo';
import { MENSAJE_SOLO_TEXTO, type EntradaTexto, type IdiomaCatalogo } from './textos';
import { huella, jsonEstable } from './utilidades';
import { DICCIONARIO_PREDETERMINADO, GUIA_CANALES_PREDETERMINADA, GUIA_PORTAL_PREDETERMINADA } from './multilingue-predeterminados.generado';

export const SECCIONES_MULTILINGUE = Object.freeze(['portal', 'canales', 'i18n'] as const);
export type SeccionMultilingue = (typeof SECCIONES_MULTILINGUE)[number];

export const IDIOMAS_PORTAL: readonly string[] = IDIOMAS_GUIA;
export const IDIOMAS_CANALES: readonly string[] = Object.freeze(['es', 'en', 'kiche', 'qeqchi', 'kaqchikel', 'mam', 'tzutujil', 'poqomchi']);
/** Idiomas del diccionario (los mismos de Canales; 'es' solo lo usaba el sitio heredado). */
export const IDIOMAS_DICCIONARIO: readonly string[] = IDIOMAS_CANALES;

export const NOMBRES_IDIOMA: Readonly<Record<string, string>> = Object.freeze({
  es: 'Español', en: 'Inglés', kiche: "K'iche'", qeqchi: "Q'eqchi'", kaqchikel: 'Kaqchikel', mam: 'Mam',
  tzutujil: "Tz'utujil", poqomchi: "Poqomchi'"
});

export const MODULOS_GUIA_PORTAL: readonly string[] = MODULOS_GUIA;
export const NOMBRES_MODULO_GUIA: Readonly<Record<string, string>> = Object.freeze({
  full: 'Resumen general del Portal (PIA)', directorio: 'Directorio Acceso Libre', vehiculos: 'Transparencia Vehicular Oficial',
  gobierno_numeros: 'Tu Gobierno en Números', transparencia_codede: 'Transparencia CODEDE', canales_denuncias: 'Vigilando la Integridad',
  canales_integridad: 'Canales por la Integridad', riesgo_mira: 'Riesgo en la Mira', radiografia_corrupcion: 'Radiografía de la Corrupción',
  acadeti: 'ACADETI'
});

/** Límite de las reglas (`payload.size() <= 80`). */
export const MAX_TERMINOS_POR_IDIOMA = 80;
/** model.js recorta las claves del payload a 64 caracteres. */
export const MAX_LARGO_TERMINO = 64;
export const MAX_LARGO_TRADUCCION = 300;

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export interface TemaGuiaPortal { title: string; text: string }
export interface GuiaPortalIdioma { langName: string; ttsLang: string; modules: Record<string, TemaGuiaPortal> }
export type GuiaPortalPorIdioma = Record<string, GuiaPortalIdioma>;

export interface PasoCanales { num: number; title: string; native: string; desc: string }
export interface GarantiaCanales { icon: string; title: string; desc: string }
export interface TerminoGlosario { termEs: string; maya: string; speech: string }
export interface GuiaCanalesIdioma {
  langKey: string; name: string; badge: string; title: string; subtitle: string; speechText: string;
  stepsHeading: string; steps: PasoCanales[]; guaranteesTitle: string; guarantees: GarantiaCanales[];
  glossaryTitle: string; glossary: TerminoGlosario[];
}
export type GuiaCanalesPorIdioma = Record<string, GuiaCanalesIdioma>;

export type DiccionarioPorIdioma = Record<string, Record<string, string>>;

// ---------------------------------------------------------------------------
// Port de multilingualToDocs / docsToMultilingual (js/firebase/model.js)
// ---------------------------------------------------------------------------

type Obj = Record<string, unknown>;
const PROHIBIDAS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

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

/** Copia profunda apta para Firestore, sin claves peligrosas (cleanJson de model.js). */
export function copiaLimpia<T>(valor: T): T {
  if (valor === undefined) return null as T;
  return JSON.parse(JSON.stringify(valor, (k, v: unknown) => (PROHIBIDAS.has(k) ? undefined : v))) as T;
}

export interface DocMultilingue {
  docId: string;
  section_key: string;
  lang_key: string;
  payload: Obj;
  updated_by: string;
  updated_at_iso: string;
}

export interface MultilingueJson {
  portal?: unknown; canales?: unknown; i18n?: unknown;
  updatedBy?: unknown; updatedAt?: unknown; sectionUpdatedAt?: unknown;
}

export function docIdMultilingue(seccion: string, idioma: string): string {
  return toSafeDocId('mg', `${seccion}_${idioma}`);
}

/** Port de multilingualToDocs: un documento por sección e idioma. */
export function multilingueADocs(obj: MultilingueJson | null | undefined): DocPia<DocMultilingue>[] {
  const r: MultilingueJson = esObjeto(obj) ? obj : {};
  const out: DocPia<DocMultilingue>[] = [];
  const porSeccion = esObjeto(r.sectionUpdatedAt) ? r.sectionUpdatedAt : {};
  for (const sec of SECCIONES_MULTILINGUE) {
    const secObj = esObjeto(r[sec]) ? r[sec] : {};
    for (const [lang, payload] of Object.entries(secObj)) {
      if (PROHIBIDAS.has(lang)) continue;
      const limpio: Obj = {};
      if (esObjeto(payload)) {
        for (const [pk, pv] of Object.entries(payload).slice(0, MAX_TERMINOS_POR_IDIOMA)) {
          if (pv === undefined || pv === null) continue;
          const k = String(pk).slice(0, MAX_LARGO_TERMINO);
          if (PROHIBIDAS.has(k)) continue;
          limpio[k] = copiaLimpia(pv);
        }
      }
      const data: DocMultilingue = {
        docId: docIdMultilingue(sec, lang),
        section_key: sec,
        lang_key: str(lang, 32),
        payload: limpio,
        updated_by: str(r.updatedBy, 150),
        updated_at_iso: str(porSeccion[sec] ?? r.updatedAt, 50)
      };
      out.push({ collection: COLECCIONES.multilingualGuide, id: data.docId, data });
    }
  }
  return out;
}

export interface MultilinguePaquete { portal: Record<string, Obj>; canales: Record<string, Obj>; i18n: Record<string, Obj> }

/** Port de docsToMultilingual: documentos -> payload de `multilingual`. */
export function docsAMultilingue(docs: readonly Obj[] = []): MultilinguePaquete {
  const out: MultilinguePaquete = { portal: {}, canales: {}, i18n: {} };
  for (const d of docs) {
    const sec = d.section_key;
    if (sec !== 'portal' && sec !== 'canales' && sec !== 'i18n') continue;
    const lang = str(d.lang_key);
    if (PROHIBIDAS.has(lang)) continue;
    out[sec][lang] = esObjeto(d.payload) ? copiaLimpia(d.payload) : {};
  }
  return out;
}

// ---------------------------------------------------------------------------
// Validación
// ---------------------------------------------------------------------------

const PROHIBIDO = /<\s*script|<\s*\/\s*script|<\s*iframe|<\s*object|<\s*embed|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|on[a-z]+\s*=|<[^>]+>/i;
const VOZ = /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/;

function textoGuia(campos: Record<string, string>, campo: string, v: unknown, max: number, etiqueta: string): string {
  if (typeof v !== 'string') {
    campos[campo] = `${etiqueta}: debe ser texto.`;
    return '';
  }
  const t = v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (!t) campos[campo] = `${etiqueta} no puede quedar vacío. Para volver al original use «Restaurar».`;
  else if (t.length > max) campos[campo] = `${etiqueta} admite como máximo ${max} caracteres (tiene ${t.length}).`;
  else if (PROHIBIDO.test(t)) campos[campo] = MENSAJE_SOLO_TEXTO;
  return t;
}

function fallar(campos: Record<string, string>): void {
  const n = Object.keys(campos).length;
  if (n) throw new ErrorDatos('validacion', n === 1 ? (Object.values(campos)[0] ?? '') : `Revise los ${n} campos marcados.`, campos);
}

/** Valida la guía de la portada de un idioma (límites: el menor entre el panel heredado y el sitio). */
export function validarGuiaPortal(idioma: string, g: GuiaPortalIdioma): GuiaPortalIdioma {
  if (!IDIOMAS_PORTAL.includes(idioma)) throw new ErrorDatos('validacion', 'Idioma no válido para la guía de la portada.');
  const campos: Record<string, string> = {};
  const langName = textoGuia(campos, 'langName', g?.langName, 80, 'El nombre del idioma');
  const ttsLang = typeof g?.ttsLang === 'string' ? g.ttsLang.trim() : '';
  if (!VOZ.test(ttsLang)) campos.ttsLang = 'Código de voz inválido. Use por ejemplo es-GT o en-US.';
  const modules: Record<string, TemaGuiaPortal> = {};
  for (const m of MODULOS_GUIA_PORTAL) {
    const tema = esObjeto(g?.modules) ? (g.modules as Obj)[m] : undefined;
    const t = esObjeto(tema) ? tema : {};
    modules[m] = {
      title: textoGuia(campos, `modules.${m}.title`, t.title, 200, 'El título'),
      text: textoGuia(campos, `modules.${m}.text`, t.text, 2500, 'El guion de locución')
    };
  }
  fallar(campos);
  return { langName, ttsLang, modules };
}

/** Valida la guía de Canales de un idioma (mismos límites del panel heredado; listas de largo fijo). */
export function validarGuiaCanales(idioma: string, g: GuiaCanalesIdioma, base: GuiaCanalesIdioma): GuiaCanalesIdioma {
  if (!IDIOMAS_CANALES.includes(idioma)) throw new ErrorDatos('validacion', 'Idioma no válido para la guía de Canales.');
  const campos: Record<string, string> = {};
  const t = (campo: string, v: unknown, max: number, etiqueta: string) => textoGuia(campos, campo, v, max, etiqueta);
  const lista = <T>(v: unknown, b: readonly T[]): Obj[] => (Array.isArray(v) && v.length === b.length ? v.map((x) => (esObjeto(x) ? x : {})) : b.map(() => ({})));
  const pasos = lista(g?.steps, base.steps);
  const garantias = lista(g?.guarantees, base.guarantees);
  const glosario = lista(g?.glossary, base.glossary);
  if (!esLista(g?.steps) || g.steps.length !== base.steps.length) campos.steps = 'La lista de pasos no se puede alargar ni acortar.';
  if (!esLista(g?.guarantees) || g.guarantees.length !== base.guarantees.length) campos.guarantees = 'La lista de garantías no se puede alargar ni acortar.';
  if (!esLista(g?.glossary) || g.glossary.length !== base.glossary.length) campos.glossary = 'El glosario no se puede alargar ni acortar.';
  const out: GuiaCanalesIdioma = {
    langKey: base.langKey || idioma,
    name: t('name', g?.name, 80, 'El nombre del idioma'),
    badge: t('badge', g?.badge, 160, 'La insignia'),
    title: t('title', g?.title, 200, 'El título'),
    subtitle: t('subtitle', g?.subtitle, 400, 'El subtítulo'),
    speechText: t('speechText', g?.speechText, 2500, 'El texto de locución'),
    stepsHeading: t('stepsHeading', g?.stepsHeading, 200, 'El encabezado de pasos'),
    steps: pasos.map((s, i) => ({
      num: i + 1,
      title: t(`steps.${i}.title`, s.title, 160, `Paso ${i + 1}: título`),
      native: t(`steps.${i}.native`, s.native, 160, `Paso ${i + 1}: texto en el idioma`),
      desc: t(`steps.${i}.desc`, s.desc, 600, `Paso ${i + 1}: descripción`)
    })),
    guaranteesTitle: t('guaranteesTitle', g?.guaranteesTitle, 200, 'El título de garantías'),
    guarantees: garantias.map((x, i) => ({
      icon: base.guarantees[i]?.icon ?? 'fas fa-shield-alt',
      title: t(`guarantees.${i}.title`, x.title, 160, `Garantía ${i + 1}: título`),
      desc: t(`guarantees.${i}.desc`, x.desc, 600, `Garantía ${i + 1}: descripción`)
    })),
    glossaryTitle: t('glossaryTitle', g?.glossaryTitle, 200, 'El título del glosario'),
    glossary: glosario.map((x, i) => ({
      termEs: t(`glossary.${i}.termEs`, x.termEs, 120, `Término ${i + 1} (español)`),
      maya: t(`glossary.${i}.maya`, x.maya, 160, `Término ${i + 1} (idioma)`),
      speech: t(`glossary.${i}.speech`, x.speech, 600, `Término ${i + 1}: locución`)
    }))
  };
  fallar(campos);
  return out;
}

/** Término en español del diccionario: se compara recortado (igual que resolverTexto). */
export function limpiarTermino(v: unknown): string {
  return typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim() : '';
}

export function problemaTermino(termino: string): string {
  if (!termino) return 'Escriba el texto en español.';
  if (termino.length > MAX_LARGO_TERMINO) return `El texto en español admite como máximo ${MAX_LARGO_TERMINO} caracteres (límite del modelo de datos): los textos más largos no se pueden traducir con el diccionario.`;
  if (PROHIBIDAS.has(termino) || /^__.*__$/.test(termino)) return 'Ese texto no se puede usar como término.';
  if (PROHIBIDO.test(termino)) return MENSAJE_SOLO_TEXTO;
  return '';
}

export interface CambioTermino {
  termino: string;
  /** Traducción nueva; null o '' = quitar el término de este idioma. */
  traduccion: string | null;
  /** Traducción que el operador vio (null si no existía): control de concurrencia por término. */
  base: string | null;
}

/** Valida los cambios del diccionario de un idioma; errores por término en `campos`. */
export function validarCambiosDiccionario(idioma: string, cambios: readonly CambioTermino[]): { termino: string; traduccion: string | null; base: string | null }[] {
  if (!IDIOMAS_DICCIONARIO.includes(idioma)) throw new ErrorDatos('validacion', 'Idioma no válido para el diccionario.');
  if (!esLista(cambios) || cambios.length === 0) throw new ErrorDatos('validacion', 'No hay cambios para guardar.');
  if (cambios.length > 200) throw new ErrorDatos('validacion', 'Demasiados cambios en una sola operación.');
  const campos: Record<string, string> = {};
  const vistos = new Set<string>();
  const out = cambios.map((c) => {
    const termino = limpiarTermino(c?.termino);
    const p = problemaTermino(termino);
    // Un término prohibido (__proto__…) no puede ser clave de `campos`: se informa con otra etiqueta.
    if (p) campos[!termino ? '(vacío)' : PROHIBIDAS.has(termino) ? '(término no permitido)' : termino] = p;
    if (p && PROHIBIDAS.has(termino)) return { termino, traduccion: null, base: null };
    if (vistos.has(termino)) campos[termino] = 'El término se repite.';
    vistos.add(termino);
    let traduccion: string | null = null;
    if (typeof c?.traduccion === 'string' && c.traduccion.trim()) {
      traduccion = textoGuia(campos, termino, c.traduccion, MAX_LARGO_TRADUCCION, 'La traducción');
    }
    return { termino, traduccion, base: typeof c?.base === 'string' ? c.base : null };
  });
  fallar(campos);
  return out;
}

// ---------------------------------------------------------------------------
// Estado para el panel
// ---------------------------------------------------------------------------

export interface DocLeido { idioma: string; payload: Obj; version: string; actualizado: string; actualizadoPor: string }

export interface EstadoMultilingue {
  /** Guía de la portada por idioma, tal como la ve el sitio (lo guardado sobre los textos por defecto). */
  portal: Record<string, { guia: GuiaPortalIdioma; version: string; guardada: boolean }>;
  canales: Record<string, { guia: GuiaCanalesIdioma; version: string; guardada: boolean }>;
  /** Diccionario guardado por idioma (sin mezclar con los valores por defecto). */
  diccionario: Record<string, { terminos: Record<string, string>; version: string }>;
  actualizado: string;
  actualizadoPor: string;
}

export function versionPayload(payload: unknown): string {
  return huella(`m:${jsonEstable(payload ?? null)}`);
}

function textoSi(v: unknown, respaldo: string): string {
  return typeof v === 'string' && v.trim() ? v : respaldo;
}

/** Guardado sobre los valores por defecto, campo por campo (como mezclarGuiaPortal). */
export function guiaPortalEfectiva(idioma: string, guardada: unknown): GuiaPortalIdioma {
  const base = GUIA_PORTAL_PREDETERMINADA[idioma] ?? GUIA_PORTAL_PREDETERMINADA.es ?? { langName: idioma, ttsLang: 'es-GT', modules: {} };
  const g = esObjeto(guardada) ? guardada : {};
  const mods = esObjeto(g.modules) ? g.modules : {};
  const modules: Record<string, TemaGuiaPortal> = {};
  for (const m of MODULOS_GUIA_PORTAL) {
    const b = base.modules[m] ?? { title: '', text: '' };
    const crudo = mods[m];
    const t = esObjeto(crudo) ? crudo : {};
    modules[m] = { title: textoSi(t.title, b.title), text: textoSi(t.text, b.text) };
  }
  const voz = typeof g.ttsLang === 'string' && VOZ.test(g.ttsLang.trim()) ? g.ttsLang.trim() : base.ttsLang;
  return { langName: textoSi(g.langName, base.langName), ttsLang: voz, modules };
}

/** Guardado sobre los valores por defecto (normalizeCanalesMultilingual del panel heredado). */
export function guiaCanalesEfectiva(idioma: string, guardada: unknown): GuiaCanalesIdioma {
  const base = copiaLimpia(GUIA_CANALES_PREDETERMINADA[idioma] ?? GUIA_CANALES_PREDETERMINADA.es) as GuiaCanalesIdioma;
  const g = esObjeto(guardada) ? guardada : {};
  const out: GuiaCanalesIdioma = { ...base };
  for (const f of ['name', 'badge', 'title', 'subtitle', 'speechText', 'stepsHeading', 'guaranteesTitle', 'glossaryTitle'] as const) {
    out[f] = textoSi(g[f], base[f]);
  }
  const arr = (v: unknown, i: number): Obj => { const x: unknown = Array.isArray(v) ? v[i] : undefined; return esObjeto(x) ? x : {}; };
  out.steps = base.steps.map((s, i) => { const x = arr(g.steps, i); return { num: i + 1, title: textoSi(x.title, s.title), native: textoSi(x.native, s.native), desc: textoSi(x.desc, s.desc) }; });
  out.guarantees = base.guarantees.map((s, i) => { const x = arr(g.guarantees, i); return { icon: s.icon, title: textoSi(x.title, s.title), desc: textoSi(x.desc, s.desc) }; });
  out.glossary = base.glossary.map((s, i) => { const x = arr(g.glossary, i); return { termEs: textoSi(x.termEs, s.termEs), maya: textoSi(x.maya, s.maya), speech: textoSi(x.speech, s.speech) }; });
  return out;
}

export function diccionarioGuardado(payload: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!esObjeto(payload)) return out;
  for (const [k, v] of Object.entries(payload)) {
    if (PROHIBIDAS.has(k) || typeof v !== 'string') continue;
    out[k] = v;
  }
  return out;
}

export function estadoMultilingue(docs: readonly Obj[]): EstadoMultilingue {
  const porSeccion = (sec: SeccionMultilingue) => new Map(docs.filter((d) => d.section_key === sec).map((d) => [str(d.lang_key), d]));
  const portal = porSeccion('portal');
  const canales = porSeccion('canales');
  const i18n = porSeccion('i18n');
  const out: EstadoMultilingue = { portal: {}, canales: {}, diccionario: {}, actualizado: '', actualizadoPor: '' };
  for (const l of IDIOMAS_PORTAL) {
    const d = portal.get(l);
    out.portal[l] = { guia: guiaPortalEfectiva(l, d?.payload), version: versionPayload(d?.payload ?? null), guardada: Boolean(d) };
  }
  for (const l of IDIOMAS_CANALES) {
    const d = canales.get(l);
    out.canales[l] = { guia: guiaCanalesEfectiva(l, d?.payload), version: versionPayload(d?.payload ?? null), guardada: Boolean(d) };
  }
  for (const l of IDIOMAS_DICCIONARIO) {
    const d = i18n.get(l);
    out.diccionario[l] = { terminos: diccionarioGuardado(d?.payload), version: versionPayload(d?.payload ?? null) };
  }
  for (const d of docs) {
    const t = str(d.updated_at_iso);
    if (t >= out.actualizado) { out.actualizado = t; out.actualizadoPor = str(d.updated_by); }
  }
  return out;
}

export function predeterminadoDe(seccion: SeccionMultilingue, idioma: string): Obj | null {
  const fuente: Readonly<Record<string, unknown>> = seccion === 'portal' ? GUIA_PORTAL_PREDETERMINADA : seccion === 'canales' ? GUIA_CANALES_PREDETERMINADA : DICCIONARIO_PREDETERMINADO;
  const v = Object.prototype.hasOwnProperty.call(fuente, idioma) ? fuente[idioma] : undefined;
  return esObjeto(v) ? copiaLimpia(v) : null;
}

// ---------------------------------------------------------------------------
// Qué ve el público en otro idioma (misma regla que el sitio: resolverTexto)
// ---------------------------------------------------------------------------

export type FuenteTraduccion =
  /** El diccionario del panel traduce el texto. */
  | 'diccionario'
  /** El catálogo del sitio tiene traducción propia y el texto no se editó. */
  | 'catalogo'
  /** Se editó el texto en español: el idioma sigue mostrando la traducción del texto ORIGINAL. */
  | 'catalogo-desactualizado'
  /** No hay traducción: se muestra en español. */
  | 'falta';

export interface TraduccionVisible { idioma: string; fuente: FuenteTraduccion; texto: string }

/**
 * Para un texto editable y un idioma (clave heredada), qué muestra el sitio público y de dónde sale.
 * Usa resolverTexto (@pia/datos), la misma función del sitio, para no divergir.
 */
export function traduccionVisible(entrada: Pick<EntradaTexto, 'porDefecto' | 'traducciones'>, actualEs: string, idioma: string, diccionario: Readonly<Record<string, string>> | null): TraduccionVisible {
  const catalogo = entrada.traducciones[idioma] ?? entrada.porDefecto;
  const editado = actualEs !== entrada.porDefecto ? actualEs : null;
  const texto = resolverTexto({ idioma, es: entrada.porDefecto, traducido: catalogo, editadoEs: editado, diccionario });
  const enDic = (t: string) => Boolean(diccionario && Object.prototype.hasOwnProperty.call(diccionario, t.trim()) && diccionario[t.trim()]?.trim());
  let fuente: FuenteTraduccion;
  if (enDic(editado ?? entrada.porDefecto) || enDic(entrada.porDefecto)) fuente = 'diccionario';
  else if (catalogo !== entrada.porDefecto) fuente = editado ? 'catalogo-desactualizado' : 'catalogo';
  else fuente = 'falta';
  return { idioma, fuente, texto };
}

/** Idiomas del sitio distintos del español, con su clave heredada. */
export function idiomasTraducibles(idiomas: readonly IdiomaCatalogo[]): IdiomaCatalogo[] {
  return idiomas.filter((i) => i.codigo !== 'es');
}

// ---------------------------------------------------------------------------
// Parte de AdminData (implementada en ./firebase/multilingue.ts)
// ---------------------------------------------------------------------------

export interface AdminDataMultilingue {
  leerMultilingue(): Promise<EstadoMultilingue>;
  guardarGuiaPortal(idioma: string, guia: GuiaPortalIdioma, version: string): Promise<ResultadoEscritura<EstadoMultilingue>>;
  guardarGuiaCanales(idioma: string, guia: GuiaCanalesIdioma, version: string): Promise<ResultadoEscritura<EstadoMultilingue>>;
  /** Agrega, cambia o quita términos de un idioma (control por término con `base`). */
  guardarDiccionario(idioma: string, cambios: readonly CambioTermino[]): Promise<ResultadoEscritura<EstadoMultilingue>>;
  /** Restaura una sección completa o un idioma a los valores por defecto. */
  restaurarMultilingue(seccion: SeccionMultilingue, idioma: string | null, versiones: Readonly<Record<string, string>>): Promise<ResultadoEscritura<EstadoMultilingue>>;
}
