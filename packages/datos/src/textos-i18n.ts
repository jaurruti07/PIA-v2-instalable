// Textos e idiomas del sitio público: un único modelo de «sobrescrituras» por (idioma, espacio, clave).
//
// Fuentes de un texto, en orden de prioridad (resolverMensaje, con pruebas en test/textos-i18n.test.ts):
//   1. sobrescritura del idioma de la página (guardada en el panel o importada desde Excel);
//   2. catálogo estático del idioma (apps/publico/messages/<idioma>/<espacio>.json), si tiene un
//      texto propio (distinto del español);
//   3. sobrescritura en español (si el idioma todavía no traduce ese texto, se ve el español editado);
//   4. catálogo español.
// El diccionario heredado (`multilingual.i18n`) ya NO participa en los textos del catálogo: solo
// traduce datos en español que vienen de otros paquetes (títulos de métricas, KPIs), ver
// textos-editables.ts.
//
// Publicación (lo que lee el visitante, una lectura por paquete):
// - `published_data/i18n_<idioma>` (en, quc, kek, cak, mam, tzj, poh): todas las sobrescrituras de ese
//   idioma, de todos los espacios, más un resumen de cobertura para el aviso de borrador.
// - `published_data/i18n_es_<grupo>`: sobrescrituras en español, un paquete por módulo dueño (portal =
//   comun + inicio; vehiculos = vehiculos + escaner + exportar; directorio, tableros, canales, riesgo).
//   Así cada paquete lo escribe un solo módulo (no se repite el hallazgo A01-04 de los paquetes
//   compartidos).
// El contenido de los paquetes NO es confiable (las reglas no pueden validar un JSON serializado):
// coercePaqueteI18n descarta todo lo que no sea texto plano con una clave válida, y el sitio comprueba
// los marcadores de cada texto contra el español antes de usarlo.

import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser';

export const IDIOMAS_TEXTOS = ['es', 'en', 'quc', 'kek', 'cak', 'mam', 'tzj', 'poh'] as const;
export type IdiomaTextos = (typeof IDIOMAS_TEXTOS)[number];
/** Idiomas que se traducen (todos menos el español, que es la fuente). */
export const IDIOMAS_TRADUCCION = IDIOMAS_TEXTOS.filter((i): i is Exclude<IdiomaTextos, 'es'> => i !== 'es');

/** Espacios de nombres de los catálogos (mismo orden que ESPACIOS de apps/publico/src/i18n/catalogos.ts). */
export const ESPACIOS_TEXTOS = ['comun', 'vehiculos', 'escaner', 'exportar', 'tableros', 'riesgo', 'directorio', 'canales', 'inicio'] as const;
export type EspacioTextos = (typeof ESPACIOS_TEXTOS)[number];

/** Módulo dueño de los textos en español de cada espacio (permiso del panel y de las reglas). */
export const GRUPOS_ES = Object.freeze({
  portal: ['comun', 'inicio'],
  vehiculos: ['vehiculos', 'escaner', 'exportar'],
  directorio: ['directorio'],
  tableros: ['tableros'],
  canales: ['canales'],
  riesgo: ['riesgo']
} as const satisfies Record<string, readonly EspacioTextos[]>);
export type GrupoEs = keyof typeof GRUPOS_ES;
export const GRUPOS_ES_LISTA = Object.keys(GRUPOS_ES) as GrupoEs[];

/** Módulo que traduce (todos los idiomas distintos del español). */
export const MODULO_TRADUCCIONES = 'multilingual-guide';

export const CLAVES_I18N = [
  'i18n_en', 'i18n_quc', 'i18n_kek', 'i18n_cak', 'i18n_mam', 'i18n_tzj', 'i18n_poh',
  'i18n_es_portal', 'i18n_es_vehiculos', 'i18n_es_directorio', 'i18n_es_tableros', 'i18n_es_canales', 'i18n_es_riesgo'
] as const;
export type ClaveI18n = (typeof CLAVES_I18N)[number];

/** Largo máximo de un texto (igual que las reglas de pia_textos_i18n). */
export const MAX_TEXTO_I18N = 4000;
/** Largo máximo de una clave con puntos. */
export const MAX_CLAVE_I18N = 150;
/** Etiquetas permitidas dentro de un texto (las que usan los catálogos con t.rich). */
export const ETIQUETAS_PERMITIDAS = ['b', 'strong', 'em', 'i', 'span', 'anio'] as const;

const PROHIBIDAS = new Set(['__proto__', 'constructor', 'prototype']);
const RE_CLAVE = /^[\p{L}\p{N}_][\p{L}\p{N}_ ]{0,59}(\.[\p{L}\p{N}_][\p{L}\p{N}_ ]{0,59}){0,9}$/u;
const RE_ETIQUETA = new RegExp(`</?(${ETIQUETAS_PERMITIDAS.join('|')})>`, 'g');
// Caracteres de control salvo tabulador y saltos de línea.
 
const RE_CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

export function esIdiomaTextos(v: unknown): v is IdiomaTextos {
  return typeof v === 'string' && (IDIOMAS_TEXTOS as readonly string[]).includes(v);
}

export function esEspacioTextos(v: unknown): v is EspacioTextos {
  return typeof v === 'string' && (ESPACIOS_TEXTOS as readonly string[]).includes(v);
}

export function esClaveI18n(v: unknown): v is ClaveI18n {
  return typeof v === 'string' && (CLAVES_I18N as readonly string[]).includes(v);
}

/** Clave con puntos válida: segmentos de letras, números, `_` (y espacios internos), sin `__proto__`. */
export function esClaveTexto(v: unknown): v is string {
  if (typeof v !== 'string' || v.length < 1 || v.length > MAX_CLAVE_I18N || !RE_CLAVE.test(v)) return false;
  return !v.split('.').some((s) => PROHIBIDAS.has(s.trim()));
}

export function grupoDeEspacio(espacio: EspacioTextos): GrupoEs {
  for (const g of GRUPOS_ES_LISTA) if ((GRUPOS_ES[g] as readonly string[]).includes(espacio)) return g;
  return 'portal';
}

/** Paquete público que guarda las sobrescrituras de (idioma, espacio). */
export function paqueteDeTextos(idioma: IdiomaTextos, espacio: EspacioTextos): ClaveI18n {
  return (idioma === 'es' ? `i18n_es_${grupoDeEspacio(espacio)}` : `i18n_${idioma}`);
}

/** Paquetes que necesita una página en un idioma para los espacios dados (sin repetir). */
export function paquetesDeTextos(idioma: IdiomaTextos, espacios: readonly EspacioTextos[]): ClaveI18n[] {
  const out = new Set<ClaveI18n>();
  if (idioma !== 'es') out.add(`i18n_${idioma}` as ClaveI18n);
  for (const e of espacios) out.add(paqueteDeTextos('es', e));
  return [...out];
}

/** Módulo del panel que puede escribir los textos de (idioma, espacio). */
export function moduloDeTextos(idioma: IdiomaTextos, espacio: EspacioTextos): string {
  return idioma === 'es' ? grupoDeEspacio(espacio) : MODULO_TRADUCCIONES;
}

/** Id del documento relacional (pia_textos_i18n) de una sobrescritura. */
export function docIdTextoI18n(idioma: IdiomaTextos, espacio: EspacioTextos, clave: string): string {
  return `${idioma}.${espacio}.${clave}`;
}

/**
 * Huella del texto español de referencia (cyrb53 en base 36). Una traducción revisada guarda la huella
 * del español que vio el traductor: si el español cambia después, queda «desactualizada».
 */
export function huellaTexto(texto: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

// ---------------------------------------------------------------------------
// Texto plano y marcadores (ICU de next-intl)
// ---------------------------------------------------------------------------

/** null si el texto es aceptable como texto plano; si no, el motivo (para mostrar al operador). */
export function problemaTextoPlano(valor: unknown): string | null {
  if (typeof valor !== 'string') return 'El texto debe ser una cadena.';
  if (valor.trim() === '') return 'El texto está vacío (para volver al original use «Restaurar»).';
  if (valor.length > MAX_TEXTO_I18N) return `El texto supera ${MAX_TEXTO_I18N} caracteres.`;
  if (RE_CONTROL.test(valor)) return 'El texto tiene caracteres de control no permitidos.';
  if (/[<>]/.test(valor.replace(RE_ETIQUETA, ''))) {
    return `Solo se admite texto plano: no use < ni > (salvo las etiquetas del texto original, como <b>…</b>).`;
  }
  return null;
}

export interface Marcadores {
  /** nombre -> tipo ('argumento', 'numero', 'fecha', 'hora', 'select', 'plural'). */
  argumentos: Map<string, string>;
  /** opciones de cada select (deben ser las mismas). */
  opcionesSelect: Map<string, string[]>;
  /** etiquetas con su cantidad (`b` -> 2). */
  etiquetas: Map<string, number>;
  /** plurales sin la opción obligatoria `other`. */
  pluralesSinOther: string[];
  /** cantidad de `#` (número del plural) en todo el mensaje. */
  almohadillas: number;
}

const NOMBRE_TIPO: Partial<Record<TYPE, string>> = {
  [TYPE.argument]: 'argumento', [TYPE.number]: 'número', [TYPE.date]: 'fecha', [TYPE.time]: 'hora',
  [TYPE.select]: 'selección', [TYPE.plural]: 'plural'
};

function recorrer(elementos: readonly MessageFormatElement[], m: Marcadores): void {
  for (const el of elementos) {
    if (el.type === TYPE.pound) { m.almohadillas += 1; continue; }
    if (el.type === TYPE.tag) {
      m.etiquetas.set(el.value, (m.etiquetas.get(el.value) ?? 0) + 1);
      recorrer(el.children, m);
      continue;
    }
    const tipo = NOMBRE_TIPO[el.type];
    if (!tipo || !('value' in el)) continue;
    m.argumentos.set(String(el.value), tipo);
    if (el.type === TYPE.select) {
      m.opcionesSelect.set(el.value, Object.keys(el.options).sort());
    }
    if (el.type === TYPE.plural && !Object.prototype.hasOwnProperty.call(el.options, 'other')) m.pluralesSinOther.push(el.value);
    if (el.type === TYPE.select || el.type === TYPE.plural) {
      for (const op of Object.values(el.options)) recorrer(op.value, m);
    }
  }
}

/** Marcadores de un mensaje ICU, o un Error si no se puede interpretar. */
export function marcadoresDe(mensaje: string): Marcadores | Error {
  try {
    const ast = parse(mensaje, { ignoreTag: false, requiresOtherClause: false });
    const m: Marcadores = { argumentos: new Map(), opcionesSelect: new Map(), etiquetas: new Map(), pluralesSinOther: [], almohadillas: 0 };
    recorrer(ast, m);
    return m;
  } catch (e) {
    return e instanceof Error ? e : new Error(String(e));
  }
}

const cacheMarcadores = new Map<string, Marcadores | Error>();

function marcadoresCache(mensaje: string): Marcadores | Error {
  let m = cacheMarcadores.get(mensaje);
  if (!m) {
    m = marcadoresDe(mensaje);
    if (cacheMarcadores.size > 5000) cacheMarcadores.clear();
    cacheMarcadores.set(mensaje, m);
  }
  return m;
}

// Apóstrofos (trampa de ICU): en MessageFormat un apóstrofo justo antes de { } # o < abre un tramo
// literal, y '' es un apóstrofo. En los idiomas mayas el apóstrofo (saltillo) es una letra más
// (K'iche' «Je'»). Para los textos sin marcadores el panel y la importación aceptan el texto tal como
// se escribe y lo convierten ellos mismos (aIcuPlano / textoVisible); en los textos con marcadores se
// exige ICU válido y el mensaje de error lo explica.

const AVISO_APOSTROFO = ' Ojo: un apóstrofo (\') justo antes de { o } los convierte en texto; escriba dos apóstrofos (\'\') para un saltillo junto a una llave, por ejemplo «Je\'\' {total}».';

/** true si el texto español no tiene ninguna sintaxis ICU (ni marcadores ni etiquetas). */
export function esFuentePlana(fuenteEs: string): boolean {
  const ast = astCache(fuenteEs);
  return !(ast instanceof Error) && ast.every((el) => el.type === TYPE.literal);
}

const cacheAst = new Map<string, MessageFormatElement[] | Error>();

function astCache(mensaje: string): MessageFormatElement[] | Error {
  let a = cacheAst.get(mensaje);
  if (!a) {
    try {
      a = parse(mensaje, { ignoreTag: false, requiresOtherClause: false });
    } catch (e) {
      a = e instanceof Error ? e : new Error(String(e));
    }
    if (cacheAst.size > 5000) cacheAst.clear();
    cacheAst.set(mensaje, a);
  }
  return a;
}

/** Texto escrito por una persona -> mensaje ICU que muestra exactamente ese texto. */
export function aIcuPlano(texto: string): string {
  return texto.replace(/'/g, "''").replace(/[{}]/g, (c) => `'${c}'`);
}

/**
 * Lo que se ve en el sitio de un mensaje sin marcadores (deshace los apóstrofos de ICU). Si el
 * mensaje tiene marcadores o no se puede interpretar, se devuelve tal cual.
 */
export function textoVisible(mensaje: string): string {
  const ast = astCache(mensaje);
  if (ast instanceof Error || !ast.every((el) => el.type === TYPE.literal)) return mensaje;
  return ast.map((el) => (el.type === TYPE.literal ? el.value : '')).join('');
}

/**
 * Texto tal como lo escribe el operador (o viene en el Excel) -> valor que se guarda. Si el original
 * español no tiene marcadores, el texto se escapa solo (los saltillos y llaves se ven tal cual); si
 * los tiene, se guarda como está (ICU) y problemaMarcadores lo valida.
 */
export function aValorGuardado(fuenteEs: string, escrito: string): string {
  return esFuentePlana(fuenteEs) ? aIcuPlano(escrito) : escrito;
}

/** Inverso de aValorGuardado: lo que se muestra al operador en el editor y en el Excel. */
export function aValorEditable(fuenteEs: string, guardado: string): string {
  return esFuentePlana(fuenteEs) ? textoVisible(guardado) : guardado;
}

/**
 * Compara una traducción (ya en forma ICU, ver aValorGuardado) con su texto español: el mensaje se
 * INTERPRETA con el mismo analizador ICU del sitio y se comparan argumentos (nombre y tipo), opciones
 * de cada select, `#` de los plurales y etiquetas. Devuelve null si es aceptable o el motivo.
 */
export function problemaMarcadores(fuenteEs: string, valor: string): string | null {
  const plano = problemaTextoPlano(valor);
  if (plano) return plano;
  const es = marcadoresCache(fuenteEs);
  if (es instanceof Error) return null; // el original no es ICU válido: no hay con qué comparar
  const tr = marcadoresCache(valor);
  const pista = /'[{}#]/.test(valor) ? AVISO_APOSTROFO : '';
  if (tr instanceof Error) {
    return `El texto tiene llaves { } o etiquetas mal formadas. Copie los marcadores tal como están en el español (por ejemplo {total}).${pista}`;
  }
  for (const [nombre, tipo] of es.argumentos) {
    if (!tr.argumentos.has(nombre)) return `Falta el marcador {${nombre}} del texto original. No lo traduzca ni lo borre.${pista}`;
    if (tr.argumentos.get(nombre) !== tipo) return `El marcador {${nombre}} cambió de tipo (${tipo} en el original).`;
  }
  for (const nombre of tr.argumentos.keys()) {
    if (!es.argumentos.has(nombre)) return `El marcador {${nombre}} no existe en el texto original (¿se tradujo el nombre del marcador?).`;
  }
  for (const [nombre, opciones] of es.opcionesSelect) {
    const otras = tr.opcionesSelect.get(nombre) ?? [];
    if (opciones.join('|') !== otras.join('|')) return `Las opciones de {${nombre}, select, …} deben ser las mismas del original: ${opciones.join(', ')}.`;
  }
  if (tr.pluralesSinOther.length) return `El plural {${tr.pluralesSinOther[0]}, plural, …} debe tener la opción «other».`;
  if (es.almohadillas > 0 && tr.almohadillas === 0) return `Falta el # (el número) dentro del plural del texto original.${pista}`;
  if (es.almohadillas === 0 && tr.almohadillas > 0 && es.argumentos.size === 0) return 'El texto tiene un # que no está en el original.';
  const etiquetas = new Set([...es.etiquetas.keys(), ...tr.etiquetas.keys()]);
  for (const e of etiquetas) {
    const a = es.etiquetas.get(e) ?? 0;
    const b = tr.etiquetas.get(e) ?? 0;
    if (a !== b) return a > b ? `Falta la etiqueta <${e}>…</${e}> del texto original.` : `La etiqueta <${e}> no está en el texto original.`;
  }
  return null;
}

/**
 * Texto que puede quedar igual al español sin estar «sin traducir»: siglas, números, correos, URL,
 * textos de 1 a 3 caracteres o sin minúsculas (p. ej. «PIA», «CNC», «2025», «ACADETI»).
 * El operador puede marcar cualquier otro como «no requiere traducción».
 */
export function pareceNoTraducible(es: string): boolean {
  const t = textoVisible(es).trim();
  if (t.length <= 3) return true;
  if (/^(https?:\/\/|www\.)\S+$/i.test(t) || /^[^\s@]+@[^\s@]+$/.test(t)) return true;
  return !/\p{Ll}/u.test(t);
}

// ---------------------------------------------------------------------------
// Paquetes públicos
// ---------------------------------------------------------------------------

/** Sobrescrituras por espacio: espacio -> clave con puntos -> texto. */
export type TextosPorEspacio = Partial<Record<EspacioTextos, Record<string, string>>>;

export interface ResumenCobertura {
  /** Textos del catálogo español. */
  total: number;
  /** Con texto propio en el idioma (sobrescritura o catálogo). */
  traducidos: number;
  /** Borradores automáticos sin revisar (catálogo sin revisar o sobrescritura marcada como borrador). */
  borradores: number;
  /** Sin traducción: se muestran en español. */
  faltantes: number;
}

export interface PaqueteI18n {
  textos: TextosPorEspacio;
  /** Solo en los paquetes de idiomas distintos del español. */
  resumen?: ResumenCobertura;
}

function esObjetoPlano(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function entero(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100_000, Math.trunc(v))) : 0;
}

/** Validación defensiva del paquete leído de la red: solo texto plano con claves válidas. */
export function coercePaqueteI18n(raw: unknown): PaqueteI18n {
  const textos: TextosPorEspacio = {};
  const fuente = esObjetoPlano(raw) && esObjetoPlano(raw.textos) ? raw.textos : {};
  for (const [espacio, mapa] of Object.entries(fuente)) {
    if (!esEspacioTextos(espacio) || !esObjetoPlano(mapa)) continue;
    const out: Record<string, string> = Object.create(null) as Record<string, string>;
    let n = 0;
    for (const [clave, valor] of Object.entries(mapa)) {
      if (n >= 5000) break;
      if (!esClaveTexto(clave) || typeof valor !== 'string' || problemaTextoPlano(valor)) continue;
      out[clave] = valor;
      n += 1;
    }
    textos[espacio] = out;
  }
  const r = esObjetoPlano(raw) && esObjetoPlano(raw.resumen) ? raw.resumen : null;
  return r
    ? { textos, resumen: { total: entero(r.total), traducidos: entero(r.traducidos), borradores: entero(r.borradores), faltantes: entero(r.faltantes) } }
    : { textos };
}

// ---------------------------------------------------------------------------
// Resolución
// ---------------------------------------------------------------------------

export type OrigenTexto = 'sobrescritura' | 'catalogo' | 'sobrescritura-es' | 'catalogo-es';

export interface FuentesMensaje {
  idioma: string;
  /** Catálogo español (fuente). */
  catalogoEs: string;
  /** Texto propio del catálogo del idioma (undefined si el catálogo cae al español). */
  catalogoIdioma?: string | undefined;
  /** Sobrescritura del idioma de la página. */
  sobrescritura?: string | undefined;
  /** Sobrescritura en español. */
  sobrescrituraEs?: string | undefined;
}

function usable(v: string | undefined): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

/** Orden: sobrescritura del idioma → catálogo del idioma → sobrescritura en español → catálogo español. */
export function resolverMensaje(f: FuentesMensaje): { texto: string; origen: OrigenTexto } {
  if (f.idioma === 'es') {
    if (usable(f.sobrescritura)) return { texto: f.sobrescritura, origen: 'sobrescritura' };
    return { texto: f.catalogoEs, origen: 'catalogo' };
  }
  if (usable(f.sobrescritura)) return { texto: f.sobrescritura, origen: 'sobrescritura' };
  if (usable(f.catalogoIdioma) && f.catalogoIdioma !== f.catalogoEs) return { texto: f.catalogoIdioma, origen: 'catalogo' };
  if (usable(f.sobrescrituraEs)) return { texto: f.sobrescrituraEs, origen: 'sobrescritura-es' };
  return { texto: f.catalogoEs, origen: 'catalogo-es' };
}

/** Árbol de mensajes de next-intl. */
export type ArbolMensajes = { [clave: string]: string | ArbolMensajes };

function leerRuta(arbol: ArbolMensajes | undefined, ruta: readonly string[]): string | undefined {
  let actual: unknown = arbol;
  for (const parte of ruta) {
    if (!esObjetoPlano(actual) || !Object.prototype.hasOwnProperty.call(actual, parte)) return undefined;
    actual = actual[parte];
  }
  return typeof actual === 'string' ? actual : undefined;
}

/** Copia por camino: solo se clonan los objetos del camino que cambia. */
function escribirRuta(arbol: ArbolMensajes, ruta: readonly string[], valor: string): ArbolMensajes {
  const [cabeza, ...resto] = ruta;
  if (cabeza === undefined) return arbol;
  const copia: ArbolMensajes = { ...arbol };
  if (resto.length === 0) copia[cabeza] = valor;
  else {
    const hijo = copia[cabeza];
    copia[cabeza] = escribirRuta(esObjetoPlano(hijo) ? (hijo) : {}, resto, valor);
  }
  return copia;
}

export interface OpcionesAplicar {
  idioma: string;
  /** Espacios presentes en `mensajes` a los que se aplican sobrescrituras. */
  espacios: readonly EspacioTextos[];
  /** Sobrescrituras del idioma de la página (en español: las del español). */
  sobrescrituras?: TextosPorEspacio | null;
  /** Fuera del español: sobrescrituras en español. */
  sobrescriturasEs?: TextosPorEspacio | null;
  /**
   * Fuera del español: catálogo español de los espacios (para saber qué textos caen al español y
   * comparar marcadores). Sin él solo se aplican las sobrescrituras del idioma.
   */
  catalogoEs?: Partial<Record<EspacioTextos, ArbolMensajes>> | null;
}

/**
 * Aplica las sobrescrituras sobre los mensajes ya mezclados (idioma encima del español) que recibe
 * next-intl. Una sobrescritura de una clave que el catálogo no tiene, o que rompe los marcadores del
 * original, se ignora. Devuelve el mismo objeto si no cambió nada.
 */
export function aplicarSobrescrituras(mensajes: ArbolMensajes, o: OpcionesAplicar): ArbolMensajes {
  let out = mensajes;
  for (const espacio of o.espacios) {
    const base = mensajes[espacio];
    if (!esObjetoPlano(base)) continue;
    const propias = o.sobrescrituras?.[espacio] ?? {};
    const deEs = o.idioma === 'es' ? {} : (o.sobrescriturasEs?.[espacio] ?? {});
    const catEs = o.idioma === 'es' ? (base) : (o.catalogoEs?.[espacio] ?? null);
    const claves = new Set([...Object.keys(propias), ...(catEs ? Object.keys(deEs) : [])]);
    for (const clave of claves) {
      if (!esClaveTexto(clave)) continue;
      const ruta = clave.split('.');
      const actual = leerRuta(base, ruta);
      if (actual === undefined) continue; // clave que el sitio no usa
      const fuenteEs = catEs ? leerRuta(catEs, ruta) ?? actual : actual;
      const { texto } = resolverMensaje({
        idioma: o.idioma,
        catalogoEs: fuenteEs,
        // `actual` es el catálogo del idioma con el español de respaldo: si coincide con el español,
        // el idioma no tiene texto propio.
        catalogoIdioma: o.idioma === 'es' ? undefined : actual,
        sobrescritura: Object.prototype.hasOwnProperty.call(propias, clave) && !problemaMarcadores(fuenteEs, propias[clave] ?? '') ? propias[clave] : undefined,
        sobrescrituraEs: catEs && Object.prototype.hasOwnProperty.call(deEs, clave) && !problemaMarcadores(fuenteEs, deEs[clave] ?? '') ? deEs[clave] : undefined
      });
      if (texto !== actual) out = escribirRuta(out, [espacio, ...ruta], texto);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Estado de los catálogos estáticos (messages/<idioma>/_estado.json)
// ---------------------------------------------------------------------------

export interface EstadoCatalogo {
  /** 'automatica' = borrador de traducción automática; 'humana' = traducida por personas. */
  origen: 'automatica' | 'humana';
  /** true cuando hablantes del idioma revisaron el catálogo completo. */
  revisado: boolean;
  /** Mostrar al público el aviso de traducción preliminar mientras queden borradores. */
  avisoPublico: boolean;
  nota?: string;
}

export const ESTADO_CATALOGO_ES: EstadoCatalogo = Object.freeze({ origen: 'humana', revisado: true, avisoPublico: false });

export function coerceEstadoCatalogo(raw: unknown): EstadoCatalogo {
  if (!esObjetoPlano(raw)) return { origen: 'automatica', revisado: false, avisoPublico: true };
  return {
    origen: raw.origen === 'humana' ? 'humana' : 'automatica',
    revisado: raw.revisado === true,
    avisoPublico: raw.avisoPublico !== false,
    ...(typeof raw.nota === 'string' ? { nota: raw.nota.slice(0, 500) } : {})
  };
}

/** true si el sitio debe mostrar el aviso de traducción preliminar en ese idioma. */
export function mostrarAvisoBorrador(estado: EstadoCatalogo, resumen: ResumenCobertura | null | undefined, borradoresCompilados: number): boolean {
  if (!estado.avisoPublico || estado.revisado) return false;
  return (resumen ? resumen.borradores : borradoresCompilados) > 0;
}

/** Porcentaje de textos con traducción propia (0–100, redondeado hacia abajo salvo 100 exacto). */
export function porcentajeCobertura(r: Pick<ResumenCobertura, 'total' | 'traducidos'>): number {
  if (r.total <= 0) return 100;
  return r.traducidos >= r.total ? 100 : Math.floor((r.traducidos / r.total) * 100);
}

/** Árbol de mensajes -> claves con puntos (solo los textos). */
export function aplanarMensajes(arbol: unknown, prefijo = '', out: Record<string, string> = {}): Record<string, string> {
  if (!esObjetoPlano(arbol)) return out;
  for (const [k, v] of Object.entries(arbol)) {
    const ruta = prefijo ? `${prefijo}.${k}` : k;
    if (typeof v === 'string') out[ruta] = v;
    else aplanarMensajes(v, ruta, out);
  }
  return out;
}

/**
 * Cobertura del catálogo estático de un idioma (sin sobrescrituras), con el mismo criterio que el
 * panel: un texto igual al español cuenta como «sin traducir» salvo siglas, números o direcciones
 * (pareceNoTraducible); los textos propios son borradores mientras el catálogo no esté revisado.
 */
export function resumenCatalogo(es: Readonly<Record<string, string>>, idioma: Readonly<Record<string, string>>, revisado: boolean): ResumenCobertura {
  let traducidos = 0;
  let propios = 0;
  const claves = Object.keys(es);
  for (const k of claves) {
    const fuente = es[k] ?? '';
    const v = Object.prototype.hasOwnProperty.call(idioma, k) ? idioma[k] : undefined;
    if (v !== undefined && v.trim() !== '' && v !== fuente) { traducidos += 1; propios += 1; }
    else if (pareceNoTraducible(fuente)) traducidos += 1;
  }
  return { total: claves.length, traducidos, borradores: revisado ? 0 : propios, faltantes: claves.length - traducidos };
}
