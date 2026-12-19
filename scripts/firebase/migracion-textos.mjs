// Lógica PURA de la migración de textos del sitio heredado a «Textos e idiomas» (sin Firebase):
// la usa scripts/firebase/migrar-textos-i18n.mjs y la prueban packages/datos/test/admin/migracion-textos.test.ts.
//
// 1. pia_site_texts (ediciones en español del panel heredado, paquetes texts_<módulo>) → sobrescrituras
//    en español `es.<espacio>.editables.<clave>` con estado «revisado».
//    - portal: header.*/footer.* van a `comun` (encabezado y pie de todas las páginas); lo demás a `inicio`.
//    - directorio, tableros, canales, riesgo: a su espacio. Sus header.*/footer.* (en el heredado
//      cambiaban el encabezado solo en esa página) NO se migran: ahora el encabezado es uno solo y lo
//      edita el portal. Se listan como omitidos.
//    - Una edición igual al texto original, vacía, o de una clave que el sitio nuevo no tiene: omitida.
// 2. Diccionario de la Guía multilingüe (`multilingual.i18n[<idioma heredado>][<texto español>]`) →
//    sobrescrituras de traducción con estado «borrador» SOLO donde cambian lo que ve el visitante
//    (texto completo igual al español vigente; el catálogo del idioma dice otra cosa). El diccionario
//    se sigue usando para los DATOS de los paquetes (te.dato) y no se borra.
//    No pisa una traducción del catálogo con un término que sigue igual al diccionario PREDETERMINADO
//    (el de la semilla, del que salieron los primeros catálogos y que los traductores ya revisaron): solo
//    migra términos que el panel personalizó, o términos para textos que el catálogo no traduce.
// Los textos sin marcadores se escapan para ICU (apóstrofos y llaves); los que tienen marcadores no
// se tocan desde el diccionario (no se puede garantizar que conserve los marcadores).
import { parse } from '@formatjs/icu-messageformat-parser';

export const IDIOMA_HEREDADO = Object.freeze({ en: 'en', quc: 'kiche', kek: 'qeqchi', cak: 'kaqchikel', mam: 'mam', tzj: 'tzutujil', poh: 'poqomchi' });
const ESPACIO_DE_MODULO = Object.freeze({ directorio: 'directorio', tableros: 'tableros', canales: 'canales', riesgo: 'riesgo' });
const PROHIBIDAS = new Set(['__proto__', 'constructor', 'prototype']);

export function aplanar(arbol, prefijo = '', out = {}) {
  if (!arbol || typeof arbol !== 'object' || Array.isArray(arbol)) return out;
  for (const [k, v] of Object.entries(arbol)) {
    const ruta = prefijo ? `${prefijo}.${k}` : k;
    if (typeof v === 'string') out[ruta] = v;
    else aplanar(v, ruta, out);
  }
  return out;
}

export function esPlano(icu) {
  try {
    return parse(icu, { requiresOtherClause: false }).every((e) => e.type === 0);
  } catch {
    return false;
  }
}

/** Texto tal como se ve → ICU (mismo criterio que aIcuPlano de @pia/datos). */
export function aIcu(texto) {
  return texto.replace(/'/g, "''").replace(/[{}]/g, (c) => `'${c}'`);
}

/** ICU sin marcadores → texto tal como se ve. */
export function visible(icu) {
  try {
    return parse(icu, { requiresOtherClause: false }).map((e) => e.value).join('');
  } catch {
    return icu;
  }
}

/**
 * `predeterminado`: diccionario de la semilla (multilingual_guide.json, `i18n`), ver arriba.
 * @param {{ sitio: Array<Record<string, unknown>>, diccionario: Record<string, Record<string, string>> | null,
 *           catalogos: Record<string, Record<string, Record<string, string>>>,
 *           predeterminado?: Record<string, Record<string, string>> | null }} e
 *   catalogos[idioma][espacio] = mensajes aplanados (claves con puntos).
 * @returns {{ sobrescrituras: Array<{idioma, espacio, clave, valor, estado, fuenteEs}>, omitidos: string[] }}
 */
export function planMigracion({ sitio, diccionario, catalogos, predeterminado = null }) {
  const out = [];
  const omitidos = [];
  const es = catalogos.es ?? {};
  const esVigente = new Map(); // `${espacio}|${clave}` -> ICU español vigente

  for (const d of sitio) {
    const modulo = String(d.module_key ?? '');
    const k = String(d.text_key ?? '').trim();
    const valor = String(d.text_value ?? '').replace(/\r\n?/g, '\n').trim();
    const id = `${modulo}:${k}`;
    if (!k || PROHIBIDAS.has(k) || !valor) { omitidos.push(`${id} (vacío o clave inválida)`); continue; }
    const cabecera = k.startsWith('header.') || k.startsWith('footer.');
    let espacio;
    if (modulo === 'portal') espacio = cabecera ? 'comun' : 'inicio';
    else if (ESPACIO_DE_MODULO[modulo]) {
      if (cabecera) { omitidos.push(`${id} (encabezado o pie propio de una página: ahora es común y lo edita el portal)`); continue; }
      espacio = ESPACIO_DE_MODULO[modulo];
    } else { omitidos.push(`${id} (módulo desconocido)`); continue; }
    const clave = `editables.${k}`;
    const fuente = es[espacio]?.[clave];
    if (fuente === undefined) { omitidos.push(`${id} (el sitio nuevo no tiene ${espacio}.${clave})`); continue; }
    const plano = esPlano(fuente);
    const icu = plano ? aIcu(valor) : valor;
    if (icu === fuente) { omitidos.push(`${id} (igual al original)`); continue; }
    if (!plano) { omitidos.push(`${id} (el original tiene marcadores; revíselo a mano)`); continue; }
    if (icu.length > 4000) { omitidos.push(`${id} (más de 4000 caracteres)`); continue; }
    esVigente.set(`${espacio}|${clave}`, icu);
    out.push({ idioma: 'es', espacio, clave, valor: icu, estado: 'revisado', fuenteEs: icu });
  }

  for (const [idioma, heredado] of Object.entries(IDIOMA_HEREDADO)) {
    const dic = diccionario?.[heredado];
    const base = predeterminado?.[heredado] ?? {};
    if (!dic || typeof dic !== 'object') continue;
    const terminos = new Map();
    for (const [t, v] of Object.entries(dic)) {
      if (PROHIBIDAS.has(t.trim()) || typeof v !== 'string' || !v.trim()) continue;
      terminos.set(t.trim(), v.trim());
    }
    if (!terminos.size) continue;
    for (const [espacio, textos] of Object.entries(es)) {
      for (const [clave, fuenteCat] of Object.entries(textos)) {
        const fuente = esVigente.get(`${espacio}|${clave}`) ?? fuenteCat;
        if (!esPlano(fuente)) continue;
        const traduccion = terminos.get(visible(fuente).trim());
        if (!traduccion) continue;
        const icu = aIcu(traduccion);
        const actual = catalogos[idioma]?.[espacio]?.[clave];
        const catalogoTraduce = actual !== undefined && actual.trim() !== '' && actual !== fuenteCat;
        const termino = visible(fuente).trim();
        if (catalogoTraduce && Object.prototype.hasOwnProperty.call(base, termino) && String(base[termino]).trim() === traduccion) continue;
        if (actual === icu || icu.length > 4000 || /[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(icu)) continue;
        out.push({ idioma, espacio, clave, valor: icu, estado: 'borrador', fuenteEs: fuente });
      }
    }
  }
  return { sobrescrituras: out, omitidos };
}

/** Misma huella que huellaTexto de @pia/datos (cyrb53 en base 36): referencia del español. */
export function huella(texto) {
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

const GRUPO = Object.freeze({ comun: 'portal', inicio: 'portal', vehiculos: 'vehiculos', escaner: 'vehiculos', exportar: 'vehiculos', directorio: 'directorio', tableros: 'tableros', canales: 'canales', riesgo: 'riesgo' });

/** Paquete público de una sobrescritura (i18n_<idioma> o i18n_es_<grupo>). */
export function paqueteDe(idioma, espacio) {
  return idioma === 'es' ? `i18n_es_${GRUPO[espacio]}` : `i18n_${idioma}`;
}
