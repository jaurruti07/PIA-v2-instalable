// Antes y después de cada cambio, para la bitácora (`cambios` de pia_audit_logs), sin Firebase.
//
// Cada entrada de creación, edición o eliminación guarda SOLO los campos que cambiaron:
//   cambios = { campo: [antes, después] }      (texto o null: null = el campo no existía / se borró)
// - Una creación lleva [null, valor] por campo; una eliminación, [valor, null] por campo: es el
//   registro borrado completo.
// - Varios documentos en un mismo cambio (una institución con sus criterios y documentos): los campos
//   del primero van tal cual; los de los demás, con el documento delante («crit_x › cumple»).
// - Cuentas del panel: todos sus campos (correo, «nombre o dependencia», rol, módulos, estado, número);
//   ya los ve la administración en «Usuarios» y su cambio debe quedar trazado (las reglas lo exigen).
//   Los vehículos no tienen chasis, motor ni nombres (las reglas lo impiden), así que no hay qué filtrar.
// - Listas de registros dentro de un documento (las métricas de la portada) y mapas: elemento por
//   elemento y campo por campo (diferencias()).
// - Tamaño acotado: cada valor a lo sumo MAX_VALOR caracteres (se marca el recorte) y a lo sumo
//   MAX_CAMPOS campos (los que sobran se cuentan en una sola línea). Muy por debajo del 1 MiB de un
//   documento de Firestore, aun con las rutas de un lote grande. Si un texto largo cambia después del
//   recorte, se muestra el tramo que difiere con su contexto y el largo (extractoDiferencia): el antes
//   y el después de un cambio real nunca se ven iguales (parVisible).
// Las etiquetas para mostrar los campos (ETIQUETAS_CAMPO) están aquí: la pantalla y la exportación
// dicen «Marca», no «brand».

import { AVISO_APARIENCIA, describirCaracter, esInusual, marcarCaracteres, mismaApariencia } from '../caracteres';
import { COLECCIONES, COLECCION_PAQUETES, COLECCION_PUBLICACION_PENDIENTE, COLECCION_SELLOS_BITACORA, nombreModuloAsignable } from './constantes';

/** { campo: [antes, después] } (texto; null = no existía o se borró). */
export type Cambios = Record<string, [string | null, string | null]>;

export const MAX_CAMPOS_CAMBIOS = 60;
export const MAX_VALOR_CAMBIO = 300;
/** Inicio de la marca de un valor recortado; sigue el largo total: «…[recortado; 640 caracteres en total]». */
export const MARCA_RECORTE = '…[recortado';
/** Clave de la línea que resume los campos que no cupieron. */
export const CLAVE_CAMPOS_OMITIDOS = '(más campos)';
/** Separador entre el documento y el campo en los cambios de varios documentos. */
export const SEPARADOR_DOCUMENTO = ' › ';
/** Máximo de rutas por entrada (las reglas lo exigen; un lote de Firestore admite 500 escrituras). */
export const MAX_RUTAS_BITACORA = 500;

/** Campos que se reescriben en cada guardado (marcas técnicas): no son un cambio del contenido. */
const IGNORADOS: ReadonlySet<string> = new Set([
  'updatedAt', 'docId', 'updated_at_iso', 'updated_by', 'last_update', 'ultima_actualizacion', 'hash_es'
]);

/** Colecciones que no se describen campo a campo (paquetes públicos: se regeneran de las demás). */
const SIN_DETALLE: ReadonlySet<string> = new Set([COLECCION_PAQUETES, COLECCION_PUBLICACION_PENDIENTE, COLECCION_SELLOS_BITACORA]);

type Obj = Record<string, unknown>;

export function esMapa(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && typeof (v as { toDate?: unknown }).toDate !== 'function' &&
    Object.getPrototypeOf(v) === Object.prototype;
}

function recortar(t: string): string {
  if (t.length <= MAX_VALOR_CAMBIO) return t;
  const marca = `${MARCA_RECORTE}; ${t.length} caracteres en total]`;
  return `${t.slice(0, MAX_VALOR_CAMBIO - marca.length)}${marca}`;
}

/** Valor como texto para la bitácora (null si no hay valor). */
export function textoCambio(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') return recortar(v);
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (typeof (v as { toDate?: unknown }).toDate === 'function') {
    try { return (v as { toDate(): Date }).toDate().toISOString(); } catch { return null; }
  }
  try { return recortar(JSON.stringify(v)); } catch { return null; }
}

/** Valor completo, sin recortar (null si no hay valor). */
export function textoCompleto(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (typeof (v as { toDate?: unknown }).toDate === 'function') return textoCambio(v);
  try { return JSON.stringify(v); } catch { return null; }
}

/** Caracteres de contexto igual a cada lado del tramo que difiere. */
const CONTEXTO_DIFERENCIA = 40;
/** Largo máximo del tramo que difiere en un extracto. */
const TRAMO_DIFERENCIA = 160;

const caracteres = (n: number) => `${n} ${n === 1 ? 'carácter' : 'caracteres'}`;

/**
 * Extracto de un texto largo centrado en lo que cambió: `prefijo` y `sufijo` son los largos del
 * principio y del final comunes con el otro valor. «[1 200 caracteres iguales]…contexto TRAMO contexto…
 * [80 caracteres iguales] (1 400 caracteres en total)». El tramo empieza en el primer carácter distinto,
 * así que los extractos de dos textos distintos nunca coinciden.
 */
function extractoDiferencia(t: string, prefijo: number, sufijo: number): string {
  const ini = Math.max(0, prefijo - CONTEXTO_DIFERENCIA);
  const finTramo = t.length - sufijo;
  const tramo = t.slice(prefijo, finTramo);
  const antes = `${ini > 0 ? `[${caracteres(ini)} iguales]…` : ''}${t.slice(ini, prefijo)}`;
  const total = ` (${caracteres(t.length)} en total)`;
  if (tramo.length > TRAMO_DIFERENCIA) {
    return `${antes}${tramo.slice(0, TRAMO_DIFERENCIA)}…[${caracteres(t.length - prefijo - TRAMO_DIFERENCIA)} más]${total}`;
  }
  const finCola = Math.min(t.length, finTramo + CONTEXTO_DIFERENCIA);
  const despues = `${t.slice(finTramo, finCola)}${finCola < t.length ? `…[${caracteres(t.length - finCola)} iguales]` : ''}`;
  return `${antes}${tramo}${despues}${total}`;
}

function tipoVisible(v: unknown): string {
  if (typeof v === 'string') return 'texto';
  if (typeof v === 'number') return 'número';
  if (typeof v === 'boolean') return 'sí/no';
  if (Array.isArray(v)) return 'lista';
  if (v && typeof (v as { toDate?: unknown }).toDate === 'function') return 'fecha';
  return 'objeto';
}

/**
 * Antes y después de un valor que cambió, como texto acotado y SIEMPRE distintos: un texto largo que
 * cambia después del recorte se muestra por su tramo distinto (extractoDiferencia); dos valores que se
 * escriben igual pero son de otro tipo (1 y «1») dicen su tipo.
 */
export function parVisible(a: unknown, b: unknown): [string | null, string | null] {
  const ta = textoCompleto(a);
  const tb = textoCompleto(b);
  let par: [string | null, string | null] = [textoCambio(a), textoCambio(b)];
  if (ta !== null && tb !== null && ta !== tb && (ta.length > MAX_VALOR_CAMBIO || tb.length > MAX_VALOR_CAMBIO)) {
    let p = 0;
    const max = Math.min(ta.length, tb.length);
    while (p < max && ta[p] === tb[p]) p += 1;
    let s = 0;
    while (s < max - p && ta[ta.length - 1 - s] === tb[tb.length - 1 - s]) s += 1;
    par = [extractoDiferencia(ta, p, s), extractoDiferencia(tb, p, s)];
  }
  // Lo que engaña a la vista se marca: invisibles, letras de otro alfabeto, espacios en los bordes. Si
  // los dos valores se VEN iguales, se marca todo carácter fuera del ASCII y se avisa.
  if (ta !== null && tb !== null && mismaApariencia(ta, tb)) {
    par = [marcar(par[0], true), `${marcar(par[1], true) ?? ''} — ${AVISO_APARIENCIA}`];
  } else {
    par = [marcar(par[0], false), marcar(par[1], false)];
  }
  // Nota de diferencia, SIEMPRE que los dos textos difieran (no depende de reconocer el carácter: una
  // lista de parecidos nunca está completa). Cada lado dice qué caracteres tiene en lo que cambió.
  if (typeof a === 'string' && typeof b === 'string' && a && b && a !== b && par[0] !== null && par[1] !== null) {
    const [na, nb] = notasDiferencia(a, b);
    const aviso = par[1].endsWith(` — ${AVISO_APARIENCIA}`) ? ` — ${AVISO_APARIENCIA}` : '';
    par = [`${par[0]}${INICIO_NOTA}${na}⟧`, `${par[1].slice(0, par[1].length - aviso.length)}${INICIO_NOTA}${nb}⟧${aviso}`];
  }
  if (par[0] !== null && par[0] === par[1]) {
    const [x, y] = [`${par[0]} (${tipoVisible(a)})`, `${par[1]} (${tipoVisible(b)})`];
    par = x === y ? [x, `${y}, distinto`] : [x, y];
  }
  return par;
}

/** Donde empieza la nota de diferencia de un valor («8꞉00 ⟦posición 2: …⟧»). */
export const INICIO_NOTA = ' ⟦';
/** Tramo que cambió hasta este largo: se listan todos sus caracteres con su código. */
const MAX_TRAMO_CODIGOS = 8;
/** Caracteres fuera de lo común que se nombran en un tramo largo. */
const MAX_INUSUALES = 6;

/**
 * Notas de los dos lados de un cambio de texto: posición del primer carácter distinto y los caracteres
 * del tramo que cambió (entre el principio y el final comunes), con su código. Las dos notas siempre
 * difieren: los tramos difieren, y en uno largo difiere su primer carácter o su largo.
 */
export function notasDiferencia(a: string, b: string): [string, string] {
  const ca = [...a];
  const cb = [...b];
  let p = 0;
  while (p < ca.length && p < cb.length && ca[p] === cb[p]) p += 1;
  let s = 0;
  while (s < ca.length - p && s < cb.length - p && ca[ca.length - 1 - s] === cb[cb.length - 1 - s]) s += 1;
  const ra = ca.slice(p, ca.length - s);
  const rb = cb.slice(p, cb.length - s);
  const largo = Math.max(ra.length, rb.length);
  // Tramo largo: se nombran TODOS sus caracteres fuera del teclado en español (hasta MAX_INUSUALES; se
  // dice cuántos más), no solo el primero, que podía ser una letra normal (7.ª ronda, Luis).
  const lado = (r: string[]) => {
    if (r.length === 0) return 'ningún carácter';
    if (largo <= MAX_TRAMO_CODIGOS) return r.map(describirCaracter).join(' + ');
    const raros = [...new Set(r.filter((ch) => esInusual(ch)))];
    if (!raros.length) return `${caracteres(r.length)}, el primero ${describirCaracter(r[0] ?? '')}`;
    const mas = raros.length - MAX_INUSUALES;
    return `${caracteres(r.length)}, fuera de lo común: ${raros.slice(0, MAX_INUSUALES).map(describirCaracter).join(' + ')}${mas > 0 ? ` y ${mas} más` : ''}`;
  };
  const posicion = `posición ${p + 1}`;
  return [`${posicion}: ${lado(ra)}`, `${posicion}: ${lado(rb)} · ${caracteres(largo)} ${largo === 1 ? 'cambiado' : 'cambiados'}`];
}

/**
 * Unidades que el resaltado no parte: un carácter, o un carácter con su marca («о [U+043E cirílica]»),
 * o una marca sola («[U+2009 espacio especial]»). Sin esto, dos marcas que difieren en un dígito se
 * resaltaban por dentro y se anidaban los corchetes («[U+200[9 espacio especial]]»).
 */
const RE_UNIDAD_VISIBLE = /\S \[U\+[0-9A-F]{4,6}[^\]]*\]|\[U\+[0-9A-F]{4,6}[^\]]*\]|[\s\S]/gu;
function unidadesVisibles(t: string): string[] {
  return t.match(RE_UNIDAD_VISIBLE) ?? [];
}

/** Una celda de «Ver cambios»: el valor partido en lo igual y lo distinto respecto del otro lado. */
export interface CeldaCambio {
  /** Igual al principio, lo distinto (se resalta con <del>/<ins> y corchetes), igual al final. */
  inicio: string; distinto: string; fin: string;
  /** Nota de diferencia («⟦posición 2: …⟧») y aviso, o ''. */
  nota: string;
}

/**
 * Celda de un cambio para la pantalla: valorCambioVisible partido en tramos respecto del otro lado
 * (sin nota, nada se resalta). textoCelda(celda) es exactamente lo que se lee en pantalla.
 */
export function celdaCambio(v: string | null, otro: string | null, lado: 'antes' | 'despues', clave = ''): CeldaCambio {
  const texto = valorCambioVisible(v, lado, clave);
  const i = texto.indexOf(INICIO_NOTA);
  const otroTexto = valorCambioVisible(otro, lado === 'antes' ? 'despues' : 'antes', clave);
  const j = otroTexto.indexOf(INICIO_NOTA);
  if (i < 0 || j < 0) return { inicio: texto, distinto: '', fin: '', nota: '' };
  const a = unidadesVisibles(texto.slice(0, i));
  const b = unidadesVisibles(otroTexto.slice(0, j));
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p += 1;
  let s = 0;
  while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s += 1;
  return { inicio: a.slice(0, p).join(''), distinto: a.slice(p, a.length - s).join(''), fin: a.slice(a.length - s).join(''), nota: texto.slice(i) };
}

/** Lo que se lee en pantalla de una celda: el tramo distinto va entre corchetes (también sin color). */
export function textoCelda(c: CeldaCambio): string {
  return `${c.inicio}${c.distinto || c.nota ? `[${c.distinto}]` : ''}${c.fin}${c.nota}`;
}

// Todo valor guardado que se muestra en la bitácora (antes, después, alta, baja, valor completo) nombra
// sus caracteres fuera del teclado en español (8.ª ronda, Luis: «Qʼeqchiʼ 8꞉00» al crear iba sin marcar).
function marcar(t: string | null, todo: boolean): string | null {
  return t === null ? null : marcarCaracteres(t, { todo, inusuales: true });
}

/** Valor completo para mostrar (sin recortar), con lo engañoso a la vista marcado; null si no hay. */
export function valorCompletoVisible(v: unknown): string | null {
  return marcar(textoCompleto(v), false);
}

type Par = [string, [string | null, string | null]];

/** Campos que identifican un elemento de una lista de registros (métricas, KPIs, términos…). */
const CLAVES_ELEMENTO = ['id', 'docId', 'clave', 'key', 'termino', 'codigo', 'section_key'] as const;
/** Campos que nombran un elemento en palabras. */
const NOMBRES_ELEMENTO = ['titulo', 'title', 'nombre', 'nombre_institucion', 'institucion', 'dependencia', 'label', 'etiqueta', 'termino', 'clave'] as const;
/** Profundidad máxima de mapas y listas que se describen campo a campo (más adentro: texto del valor). */
const NIVEL_MAXIMO = 3;

function listaDeRegistros(v: unknown): v is Obj[] {
  return Array.isArray(v) && v.length > 0 && v.every(esMapa);
}

function resumen(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (Array.isArray(v)) return `${v.length} ${v.length === 1 ? 'elemento' : 'elementos'}`;
  if (esMapa(v)) { const n = Object.keys(v).length; return `${n} ${n === 1 ? 'campo' : 'campos'}`; }
  return textoCambio(v);
}

/** Par resumen de un contenedor; si el tamaño no cambió, el «después» lo dice (el detalle va aparte). */
function parResumen(a: unknown, b: unknown): [string | null, string | null] {
  const ra = resumen(a);
  const rb = resumen(b);
  return [ra, ra !== null && ra === rb ? `${rb} (con cambios, ver abajo)` : rb];
}

/** Identidad de un elemento de una lista de registros (su id; si no tiene, su posición). */
export function identidad(e: Obj, i: number): string {
  for (const k of CLAVES_ELEMENTO) if (typeof e[k] === 'string' || typeof e[k] === 'number') return `${k}:${String(e[k])}`;
  return `#${i}`;
}

/** «Denuncias» (#3): un elemento de una lista de registros en palabras. */
export function nombreElemento(e: Obj, i: number): string {
  const nombre = NOMBRES_ELEMENTO.map((k) => e[k]).find((v) => typeof v === 'string' && v.trim());
  const id = CLAVES_ELEMENTO.map((k) => e[k]).find((v) => typeof v === 'string' || typeof v === 'number');
  const n = typeof nombre === 'string' ? `«${recortar(nombre.trim()).slice(0, 80)}»` : '';
  const sufijo = id !== undefined ? `#${String(id)}` : `#${i + 1}`;
  return n ? `${n} (${sufijo})` : sufijo;
}

/**
 * Diferencias de un campo, descritas hasta el valor que cambió: un escalar es un par; un mapa, un par
 * resumen («3 campos») más cada subcampo («payload.titulo»); una lista de registros (todas las métricas
 * de la portada en un documento, KPIs…) se compara elemento por elemento, por su id: «metricas
 * «Denuncias» (#3) › valor: 7 → 8», y un elemento agregado o quitado se anota completo. Nunca se anota
 * el contenedor entero recortado (antes y después parecerían iguales).
 */
function diferencias(clave: string, a: unknown, b: unknown, nivel: number, out: Par[]): void {
  if (igualProfundo(a, b) || ((a === null || a === undefined) && (b === null || b === undefined))) return;
  if (nivel < NIVEL_MAXIMO && (esMapa(a) || esMapa(b)) && !Array.isArray(a) && !Array.isArray(b)) {
    out.push([clave, parResumen(a, b)]);
    const ma = esMapa(a) ? a : {};
    const mb = esMapa(b) ? b : {};
    for (const k of new Set([...Object.keys(ma), ...Object.keys(mb)])) diferencias(`${clave}.${k}`, ma[k], mb[k], nivel + 1, out);
    return;
  }
  if (nivel < NIVEL_MAXIMO && (listaDeRegistros(a) || listaDeRegistros(b)) && (a == null || Array.isArray(a)) && (b == null || Array.isArray(b))) {
    out.push([clave, parResumen(a, b)]);
    const la = (Array.isArray(a) ? a : []).filter(esMapa);
    const lb = (Array.isArray(b) ? b : []).filter(esMapa);
    const porId = new Map(la.map((e, i) => [identidad(e, i), { e, i }] as const));
    const vistos = new Set<string>();
    lb.forEach((e, i) => {
      const id = identidad(e, i);
      vistos.add(id);
      const previo = porId.get(id);
      const nombre = `${clave} ${nombreElemento(e, i)}`;
      if (!previo) { out.push([nombre, [null, textoCambio(e)]]); return; }
      for (const k of new Set([...Object.keys(previo.e), ...Object.keys(e)])) {
        if (!IGNORADOS.has(k)) diferencias(`${nombre}${SEPARADOR_DOCUMENTO}${k}`, previo.e[k], e[k], nivel + 1, out);
      }
    });
    for (const [id, { e, i }] of porId) if (!vistos.has(id)) out.push([`${clave} ${nombreElemento(e, i)}`, [textoCambio(e), null]]);
    return;
  }
  out.push([clave, parVisible(a, b)]);
}

export interface DocumentoCambiado {
  /** 'coleccion/docId' */
  ruta: string;
  /** Datos antes del cambio (null = no existía). */
  antes: Obj | null;
  /** Datos después (null = se eliminó). */
  despues: Obj | null;
}

const TIPOS_ENLACE: Readonly<Record<string, string>> = Object.freeze({ solicitud: 'solicitud en línea', oficio: 'información pública de oficio' });

function textoNombre(v: unknown): string {
  return typeof v === 'string' || typeof v === 'number' ? recortar(String(v).trim()).slice(0, 80) : '';
}

/**
 * Nombre en palabras de un documento secundario de un cambio (enlaces de un registro, criterios y
 * documentos de una institución, KPI, ciclo…), en lugar de su id interno: «Enlace de solicitud en
 * línea 1», «Criterio «Placas oficiales»», «KPI «Instituciones»», «Ciclo 2025».
 */
export function nombreDocumento(coleccion: string, docId: string, data: Obj | null): string {
  const d = data ?? {};
  // `orden` ya empieza en 1 (directorio.ts, modelo.ts): se muestra tal cual (antes salía N+1, R5 d).
  const orden = typeof d.orden === 'number' ? ` ${d.orden}` : '';
  const conNombre = (tipo: string, ...claves: string[]) => {
    const n = claves.map((k) => textoNombre(d[k])).find(Boolean);
    return n ? `${tipo} «${n}»` : `${tipo} ${docId}`;
  };
  switch (coleccion) {
    case COLECCIONES.directorioEnlaces: return `Enlace de ${TIPOS_ENLACE[String(d.tipo_enlace)] ?? 'la institución'}${orden}`;
    case COLECCIONES.vehiculosCriterios: return conNombre('Criterio', 'label', 'clave_criterio');
    case COLECCIONES.vehiculosDocumentos: return conNombre('Documento', 'titulo', 'tipo');
    case COLECCIONES.uiKpis: return conNombre('KPI', 'titulo', 'clave');
    case COLECCIONES.uiBackgrounds: return conNombre('Fondo', 'titulo');
    case COLECCIONES.uiSectionImages: return conNombre('Imagen de sección', 'section_key');
    case COLECCIONES.riesgoCiclos: return conNombre('Ciclo', 'anio');
    case COLECCIONES.riesgoInstituciones: return conNombre('Institución de riesgo', 'nombre', 'siglas');
    case COLECCIONES.riesgoFrecuentes: return conNombre('Tema frecuente', 'titulo');
    case COLECCIONES.vehiculos: return conNombre('Vehículo', 'plate');
    case COLECCIONES.vehiculosInstituciones: return conNombre('Institución vehicular', 'nombre', 'siglas');
    default: return conNombre('Documento', ...NOMBRES_ELEMENTO);
  }
}

/** Diferencia campo a campo de uno o varios documentos, acotada (ver el encabezado). */
export function calcularCambios(docs: readonly DocumentoCambiado[]): Cambios {
  const todos: Par[] = [];
  let primero = true;
  const usados = new Set<string>();
  for (const d of docs) {
    const [coleccion = '', ...resto] = d.ruta.split('/');
    if (SIN_DETALLE.has(coleccion)) continue;
    let prefijo = '';
    if (!primero) {
      const docId = resto.join('/');
      let nombre = nombreDocumento(coleccion, docId, d.despues ?? d.antes);
      // Dos documentos con el mismo nombre: se distinguen por su id.
      if (usados.has(nombre)) nombre = `${nombre} (${docId})`;
      usados.add(nombre);
      prefijo = `${nombre}${SEPARADOR_DOCUMENTO}`;
    }
    primero = false;
    const a = d.antes ?? {};
    const b = d.despues ?? {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!IGNORADOS.has(k)) diferencias(`${prefijo}${k}`, a[k], b[k], 0, todos);
    }
  }
  if (todos.length <= MAX_CAMPOS_CAMBIOS) return Object.fromEntries(todos);
  // 60 campos + la línea «(más campos)» = 61: las reglas solo aceptan la marca con el tope lleno.
  const visibles = todos.slice(0, MAX_CAMPOS_CAMBIOS);
  return Object.fromEntries([
    ...visibles,
    [CLAVE_CAMPOS_OMITIDOS, [`${todos.length - visibles.length} campos más cambiaron (no se detallan por tamaño)`, null]]
  ]);
}

/**
 * Valores crudos del documento principal de la entrada (rutas[0]): cada campo de primer nivel que
 * cambió (sin las marcas técnicas), antes y después, tal como están en Firestore. Las reglas los
 * comparan con el documento real (MapDiff, sin recorrer campos: costo fijo), así que lo que la
 * bitácora muestra del documento principal SALE de aquí y es cierto (docABitacora).
 * Criterio de «cambió» = el de las reglas (affectedKeys): un campo que aparece, desaparece o cuyo
 * valor difiere (comparación profunda, sin importar el orden de las claves de un mapa).
 */
export interface ValoresCrudos { antes: Obj; despues: Obj }

function igualProfundo(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  const ta = a as { toMillis?: () => number; isEqual?: (o: unknown) => boolean };
  if (typeof ta.isEqual === 'function') {
    try { return ta.isEqual(b); } catch { return false; }
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => igualProfundo(x, b[i]));
  }
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => k in b && igualProfundo((a as Obj)[k], (b as Obj)[k]));
}

/**
 * ¿Lo que se va a guardar difiere de lo guardado? El mismo criterio que `valores`, la bitácora y las
 * reglas (affectedKeys sin las marcas técnicas). Un documento que se crea o se borra siempre difiere.
 * Lo usan los formularios (avisar «sin cambios» antes de guardar) y la capa de datos (no escribir).
 */
export function difiereDelGuardado(guardado: Obj | null, nuevo: Obj | null): boolean {
  if (guardado === null || nuevo === null) return guardado !== nuevo;
  const v = valoresCambiados(guardado, nuevo);
  return Object.keys(v.antes).length > 0 || Object.keys(v.despues).length > 0;
}

export function valoresCambiados(antes: Obj | null, despues: Obj | null): ValoresCrudos {
  const a = antes ?? {};
  const d = despues ?? {};
  const out: ValoresCrudos = { antes: {}, despues: {} };
  if (!despues) return { antes: Object.fromEntries(Object.entries(a).filter(([k]) => !IGNORADOS.has(k))), despues: {} };
  for (const k of new Set([...Object.keys(a), ...Object.keys(d)])) {
    if (IGNORADOS.has(k) || (k in a && k in d && igualProfundo(a[k], d[k]))) continue;
    if (k in a) out.antes[k] = a[k];
    if (k in d) out.despues[k] = d[k];
  }
  return out;
}

/** Lee `valores` de un documento de la bitácora (entradas anteriores: null). */
export function valoresDeDoc(v: unknown): ValoresCrudos | null {
  if (!esMapa(v) || !esMapa(v.antes) || !esMapa(v.despues)) return null;
  if (!Object.keys(v.antes).length && !Object.keys(v.despues).length) return null;
  return { antes: v.antes, despues: v.despues };
}

/** Cambios de una entrada para mostrar, separados por lo que las reglas comprobaron. */
export interface CambiosMostrables {
  /** Del documento principal, calculados de `valores` (las reglas los comparan con el documento real). */
  comprobados: Cambios;
  /** El resto de lo declarado por el navegador (otros documentos del mismo cambio, la línea «(más
   * campos)», o un campo del documento principal que `valores` no respalda): se muestra aparte, como
   * «declarado por el panel, no comprobado». */
  declarados: Cambios;
}

export function cambiosVerificados(cambios: Cambios, valores: ValoresCrudos | null, ruta: string): CambiosMostrables {
  if (!valores) return { comprobados: {}, declarados: cambios };
  const propios = new Set([...Object.keys(valores.antes), ...Object.keys(valores.despues)]);
  const comprobados = calcularCambios([{ ruta, antes: valores.antes, despues: valores.despues }]);
  const declarados = Object.entries(cambios).filter(([k]) => !propios.has(k.split(/[ .]/)[0] ?? k));
  return { comprobados, declarados: Object.fromEntries(declarados) };
}

/** Lee `cambios` de un documento de la bitácora (entradas anteriores: vacío). */
export function cambiosDeDoc(v: unknown): Cambios {
  if (!esMapa(v)) return {};
  const out: Cambios = {};
  for (const [k, par] of Object.entries(v)) {
    if (!Array.isArray(par)) continue;
    const [a, b] = par as unknown[];
    out[k] = [typeof a === 'string' ? a : null, typeof b === 'string' ? b : null];
  }
  return out;
}

/** Nombre de cada campo en palabras (los de todas las colecciones del panel). */
export const ETIQUETAS_CAMPO: Readonly<Record<string, string>> = Object.freeze({
  // vehículos
  plate: 'Placa', plate_type: 'Tipo de placa', department: 'Institución', tipo_inst: 'Tipo de institución',
  brand: 'Marca', model: 'Línea', color: 'Color', year: 'Modelo (año)', authorized_use: 'Uso autorizado',
  vehicle_type: 'Tipo de vehículo', unidad_ejecutora: 'Unidad ejecutora', fk_institucion_doc_id: 'Institución (identificador)',
  // instituciones, criterios y documentos
  id: 'Identificador', nombre: 'Nombre', siglas: 'Siglas', sector: 'Sector', institucion_id: 'Institución',
  clave_criterio: 'Criterio', label: 'Título', cumple: 'Cumple', estado: 'Estado', doc_url: 'Enlace del documento',
  doc_nombre: 'Nombre del documento', tipo: 'Tipo', titulo: 'Título', url: 'Enlace', orden: 'Orden',
  // directorio y canales
  nombre_institucion: 'Institución', correo: 'Correo', telefono: 'Teléfono', direccion: 'Dirección',
  horario_atencion: 'Horario de atención', solicitud_en_linea: 'Solicitud en línea',
  informacion_publica_oficio: 'Información pública de oficio', sitio_web: 'Sitio web', latitud: 'Latitud', longitud: 'Longitud',
  fk_directorio_doc_id: 'Registro del directorio', directorio_id: 'Registro del directorio', tipo_enlace: 'Tipo de enlace',
  institucion: 'Institución', canales: 'Número de canales', formulario: 'Formulario', tipocom: 'Tipo de comunicación',
  otro: 'Otro canal', ubicacion: 'Ubicación', horario: 'Horario', protocolo_actuacion: 'Protocolo de actuación',
  show_protocolos: 'Mostrar protocolos', show_dashboard_cnc: 'Mostrar tablero de la CNC',
  // tableros y riesgo
  tipo_dependencia: 'Tipo de dependencia', dependencia: 'Dependencia', link_tablero: 'Enlace del tablero',
  descripcion: 'Descripción', fecha_actualizacion: 'Fecha de actualización', anio: 'Año',
  estado_recoleccion: 'Estado de recolección', ribbon_stats: 'Cifras de la cinta', fk_ciclo_doc_id: 'Ciclo',
  nivel: 'Nivel', check_identificacion: 'Identificación', check_analisis: 'Análisis', check_presentacion: 'Presentación',
  buenas_practicas: 'Buenas prácticas', verificacion_cgc: 'Verificación CGC',
  icono: 'Ícono', texto: 'Texto', descripcion_breve: 'Descripción breve', detalle_completo: 'Detalle completo',
  fuente: 'Fuente', categoria: 'Categoría',
  // portada, visibilidad, apariencia y textos
  oficinas_probidad: 'Oficinas de probidad', canales_denuncia: 'Canales de denuncia', denuncias_penales: 'Denuncias penales',
  plataformas_activas: 'Plataformas activas', metricas: 'Métricas de portada', page_key: 'Página', visible: 'Visible',
  module_key: 'Módulo', kpi_id: 'Indicador', clave: 'Clave', modo_valor: 'Modo del valor', auto_key: 'Valor automático',
  valor: 'Valor', sufijo: 'Sufijo', requires_config_flag: 'Requiere configuración', activo: 'Activo', bg_id: 'Imagen',
  section_key: 'Sección', image_url: 'Imagen', lang_key: 'Idioma', payload: 'Contenido', idioma: 'Idioma',
  espacio: 'Página', etiqueta: 'Etiqueta', text_key: 'Clave del texto', text_value: 'Texto', features: 'Funciones',
  // asistente (heredado; no se usa en el plan gratuito)
  enabled: 'Activado', system_prompt: 'Instrucciones del asistente', temperature: 'Temperatura', max_tokens: 'Máximo de tokens',
  // cuentas del panel
  role: 'Rol', modules: 'Módulos', status: 'Estado de la cuenta', display_name: 'Nombre o dependencia', email: 'Correo',
  operator_index: 'Número de operador(a)'
});

/** Nombre de un campo en palabras; los que no están en ETIQUETAS_CAMPO (ids de documento) quedan igual. */
function nombreCampo(k: string): string {
  return ETIQUETAS_CAMPO[k] ?? k;
}

/**
 * «Marca», «crit_x › Cumple», «Contenido › Título», «Métricas de portada «Denuncias» (#3) › Valor»:
 * etiqueta de una clave de `cambios`. Cada tramo (separado por « › » o por punto) se nombra en palabras;
 * en «campo «elemento» (#id)» se nombra el campo. Los identificadores de documento quedan tal cual.
 */
export function etiquetaCampo(clave: string): string {
  if (clave === CLAVE_CAMPOS_OMITIDOS) return 'Otros campos';
  return clave.split(SEPARADOR_DOCUMENTO).map((tramo) => {
    const espacio = tramo.indexOf(' ');
    const cabeza = espacio >= 0 ? tramo.slice(0, espacio) : tramo;
    const cola = espacio >= 0 ? tramo.slice(espacio) : '';
    const piezas = cabeza.split('.');
    // Un id de documento (con o sin puntos) no es un campo: queda igual.
    if (!((piezas[0] ?? '') in ETIQUETAS_CAMPO)) return tramo;
    return `${piezas.map(nombreCampo).join(SEPARADOR_DOCUMENTO)}${cola}`;
  }).join(SEPARADOR_DOCUMENTO);
}

const ROLES_VISIBLES: Readonly<Record<string, string>> = Object.freeze({ admin: 'Administrador(a)', data_operator: 'Operador(a) de datos' });
const ESTADOS_CUENTA: Readonly<Record<string, string>> = Object.freeze({ active: 'Activa', inactive: 'Inactiva' });

/** Valores internos de una cuenta en palabras (rol, estado, módulos), como en «Usuarios». */
function valorDeCuenta(campo: string, v: string): string | null {
  if (campo === 'role') return ROLES_VISIBLES[v] ?? null;
  if (campo === 'status') return ESTADOS_CUENTA[v] ?? null;
  if (campo !== 'modules') return null;
  try {
    const lista: unknown = JSON.parse(v);
    if (!Array.isArray(lista)) return null;
    return lista.length ? lista.map((m) => nombreModuloAsignable(String(m))).join(', ') : 'Todos los módulos';
  } catch {
    return null;
  }
}

/**
 * Valor para mostrar: «(vacío)», «(no existía)», «Sí»/«No» y, con la clave de `cambios`, los valores
 * internos de una cuenta en palabras («Operador(a) de datos», «Inactiva», «Canales, Bitácora…»).
 */
export function valorCambioVisible(v: string | null, lado: 'antes' | 'despues', clave = ''): string {
  if (v === null) return lado === 'antes' ? '(no existía)' : '(eliminado)';
  if (v === '') return '(vacío)';
  const n = v.indexOf(INICIO_NOTA);
  if (n > 0) return `${valorCambioVisible(v.slice(0, n), lado, clave)}${v.slice(n)}`;
  // Valor vacío con su aviso de apariencia (« — Diferencia…»): se lee «(vacío)», no un hueco.
  const aviso = ` — ${AVISO_APARIENCIA}`;
  if (v.startsWith(aviso)) return `(vacío)${v}`;
  if (n === 0) return `(vacío)${v}`;
  if (v === 'true') return 'Sí';
  if (v === 'false') return 'No';
  const i = clave.lastIndexOf(SEPARADOR_DOCUMENTO);
  const campo = i >= 0 ? clave.slice(i + SEPARADOR_DOCUMENTO.length) : clave;
  return valorDeCuenta(campo, v) ?? v;
}

/** «Correo: (vacío) → a@b.gt; Siglas: IX → IY»: los cambios de una entrada en una línea (CSV). */
export function cambiosEnTexto(cambios: Cambios | undefined): string {
  return Object.entries(cambios ?? {})
    .map(([clave, [antes, despues]]) => clave === CLAVE_CAMPOS_OMITIDOS
      ? `${etiquetaCampo(clave)}: ${antes ?? ''}`
      : `${etiquetaCampo(clave)}: ${valorCambioVisible(antes, 'antes', clave)} → ${valorCambioVisible(despues, 'despues', clave)}`)
    .join('; ');
}

// ---------------------------------------------------------------------------
// Fechas de Guatemala (UTC-6 todo el año, sin horario de verano) y cuota de Firestore
// ---------------------------------------------------------------------------

const DESFASE_GUATEMALA_MS = 6 * 3_600_000;

/** Instante en que empieza el día AAAA-MM-DD en Guatemala (00:00 hora local). */
export function inicioDiaGuatemala(fechaIso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaIso);
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) + DESFASE_GUATEMALA_MS;
  return Number.isNaN(t) ? null : new Date(t);
}

/** Fecha AAAA-MM-DD de Guatemala de un instante. */
export function fechaGuatemala(d: Date): string {
  return new Date(d.getTime() - DESFASE_GUATEMALA_MS).toISOString().slice(0, 10);
}

function partesEn(zona: string, d: Date): { y: number; m: number; d: number; h: number } {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: zona, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23'
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), h: Number(p.hour) };
}

/**
 * Próxima renovación de la cuota diaria gratuita de Firestore: la medianoche de la hora del Pacífico
 * (America/Los_Angeles, con su horario de verano). En Guatemala son las 02:00 (invierno del norte) o
 * la 01:00 (verano del norte).
 */
export function proximaRenovacionCuota(ahora: Date = new Date()): Date {
  const hoy = partesEn('America/Los_Angeles', ahora);
  const manana = new Date(Date.UTC(hoy.y, hoy.m - 1, hoy.d + 1));
  for (const horasUtc of [7, 8]) {
    const candidato = new Date(manana.getTime() + horasUtc * 3_600_000);
    if (partesEn('America/Los_Angeles', candidato).h === 0) return candidato;
  }
  return new Date(manana.getTime() + 8 * 3_600_000);
}

const FECHA_HORA_GT = new Intl.DateTimeFormat('es-GT', {
  timeZone: 'America/Guatemala', day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
});

/** «20/12/2026, 13:53:07»: fecha y hora de Guatemala, con segundos ('—' si no es válida). */
export function fechaHoraGuatemala(iso: string): string {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? FECHA_HORA_GT.format(d) : '—';
}

/** «01:00» o «02:00»: hora de Guatemala de un instante. */
export function horaGuatemala(d: Date): string {
  return new Date(d.getTime() - DESFASE_GUATEMALA_MS).toISOString().slice(11, 16);
}

/**
 * Una frase para el aviso de «guardado» cuando se normalizaron espacios especiales en campos editados
 * ('' si no hubo): «Se normalizaron 3 espacios especiales en «Horario de atención» (ahora son espacios
 * comunes).» o, con varios campos, «Se normalizaron 2 espacios especiales: 1 en «Línea» y 1 en «Color»
 * (ahora son espacios comunes).». Los campos sin tocar se escriben tal como estaban (conservarSinTocar).
 */
export function avisoEspaciosNormalizados(entrada: readonly { campo: string; n: number }[] | undefined): string {
  if (!entrada?.length) return '';
  // Un mismo campo en varios documentos se suma.
  const porCampo = new Map<string, number>();
  for (const { campo, n } of entrada) porCampo.set(campo, (porCampo.get(campo) ?? 0) + n);
  const lista = [...porCampo].map(([campo, n]) => ({ campo, n }));
  const total = lista.reduce((a, x) => a + x.n, 0);
  const cabeza = total === 1 ? 'Se normalizó 1 espacio especial' : `Se normalizaron ${total} espacios especiales`;
  const [unico] = lista;
  if (lista.length === 1 && unico) return `${cabeza} en «${etiquetaCampo(unico.campo)}» (${total === 1 ? 'ahora es un espacio común' : 'ahora son espacios comunes'}).`;
  const partes = lista.map(({ campo, n }) => `${n} en «${etiquetaCampo(campo)}»`);
  const enumeracion = `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1] ?? ''}`;
  return `${cabeza}: ${enumeracion} (ahora son espacios comunes).`;
}
