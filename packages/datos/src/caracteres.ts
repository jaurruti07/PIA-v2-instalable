// Caracteres invisibles y de apariencia engañosa (homógrafos), sin dependencias.
//
// Un operador puede escribir en un formulario la «о» cirílica (U+043E) en lugar de la «o» latina de
// https://www.minfin.gob.gt/denuncias, o un espacio de ancho cero en un teléfono: se ven iguales y llevan
// a otro sitio o rompen el enlace. Aquí está todo lo que hace falta para:
//   - impedirlo al validar (problemaCaracteres, caracteresNoAscii, palabrasMezcladas);
//   - mostrarlo en la bitácora (marcarCaracteres, mismaApariencia): un cambio real nunca se ve igual.
// El español y los idiomas mayas usan letras latinas (con tildes, ñ, ü) y apóstrofos (' ’ ʼ) para la
// glotal de K'iche', Q'eqchi', Kaqchikel…: nada de eso se marca.

/** Nombres de los caracteres invisibles más comunes (el resto se nombra por su categoría). */
const NOMBRES_INVISIBLES: Readonly<Record<number, string>> = Object.freeze({
  0x00a0: 'espacio de no separación', 0x00ad: 'guion suave', 0x034f: 'unión de grafemas', 0x061c: 'marca de letra árabe',
  0x115f: 'relleno hangul', 0x1160: 'relleno hangul', 0x180e: 'separador mongol', 0x200b: 'espacio de ancho cero',
  0x200c: 'separador de ancho cero', 0x200d: 'unión de ancho cero', 0x200e: 'marca de izquierda a derecha',
  0x200f: 'marca de derecha a izquierda', 0x2028: 'separador de línea', 0x2029: 'separador de párrafo',
  0x202f: 'espacio estrecho de no separación', 0x2060: 'unión de palabras', 0x2061: 'operador invisible',
  0x2062: 'operador invisible', 0x2063: 'operador invisible', 0x2064: 'operador invisible', 0x3164: 'relleno hangul',
  0xfeff: 'marca de orden de bytes', 0xffa0: 'relleno hangul'
});

/** Invisibles: controles, formato (ancho cero, dirección del texto, BOM), rellenos. Los selectores de
 * variante (U+FE0E/U+FE0F, «⚠️») no: los usan los emoji de los catálogos; para comparar apariencias se quitan. */
const RE_INVISIBLE = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\u034F\u115F\u1160\u180E\u3164\uFFA0]/u;
const RE_INVISIBLE_G = new RegExp(RE_INVISIBLE.source, 'gu');
/** Espacios que no son el espacio común (de no separación, de ancho fijo, ideográfico…). */
const RE_ESPACIO_RARO = /[\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]/u;

/** Alfabetos cuyas letras se confunden con las latinas. */
const ESCRITURAS_CONFUSAS: readonly [RegExp, string][] = [
  [/\p{Script=Cyrillic}/u, 'cirílica'], [/\p{Script=Greek}/u, 'griega'], [/\p{Script=Armenian}/u, 'armenia'],
  [/\p{Script=Cherokee}/u, 'cheroqui'], [/\p{Script=Coptic}/u, 'copta'],
  // Imitaciones de letras y números latinos: ancho completo (Ａ, ０) y estilo matemático (𝐀, 𝟎).
  [/[\uFF01-\uFF5E]/u, 'de ancho completo'], [/[\u{1D400}-\u{1D7FF}]/u, 'de estilo matemático']
];
/** Letras y números de ancho completo o de estilo matemático: se rechazan en cualquier texto. */
const RE_IMITACION = /[\uFF01-\uFF5E\u{1D400}-\u{1D7FF}]/u;

function codigo(cp: number): string {
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
}

function escrituraConfusa(ch: string): string {
  return ESCRITURAS_CONFUSAS.find(([re]) => re.test(ch))?.[1] ?? '';
}

/** «U+043E cirílica», «U+200B espacio de ancho cero», «U+00E9»: un carácter en palabras. */
function nombreCaracter(ch: string): string {
  const cp = ch.codePointAt(0) ?? 0;
  const nombre = NOMBRES_INVISIBLES[cp]
    ?? (/[\u202A-\u202E\u2066-\u2069]/u.test(ch) ? 'control de dirección del texto' : '');
  const tipo = nombre
    || escrituraConfusa(ch)
    || (/\p{M}/u.test(ch) ? 'marca combinada' : '')
    || (RE_ESPACIO_RARO.test(ch) ? 'espacio especial' : '')
    || (RE_INVISIBLE.test(ch) ? 'carácter invisible o de control' : '');
  return tipo ? `${codigo(cp)} ${tipo}` : codigo(cp);
}


/** Caracteres invisibles del texto (sin repetir), en palabras. Los saltos de línea y tabuladores de un
 * texto de varias líneas (guía multilingüe) no cuentan. */
function caracteresInvisibles(t: string): string[] {
  return [...new Set(t.match(RE_INVISIBLE_G) ?? [])].filter((ch) => !/[\t\n\r]/.test(ch)).map((ch) => `[${nombreCaracter(ch)}]`);
}

/**
 * Palabras que mezclan letras latinas con letras de un alfabeto que se les parece (cirílico, griego…):
 * «minfin» con «о» cirílica. Una palabra entera en otro alfabeto no se marca.
 */
export function palabrasMezcladas(t: string): string[] {
  const palabras = t.match(/[\p{L}\p{M}]+/gu) ?? [];
  return [...new Set(palabras.filter((p) => /\p{Script=Latin}/u.test(p) && [...p].some((ch) => escrituraConfusa(ch))))];
}

/** Caracteres fuera del ASCII visible (para URL, correos): «о» (U+043E cirílica). */
function caracteresNoAscii(t: string): string[] {
  return [...new Set([...t].filter((ch) => !/[\x20-\x7E]/.test(ch)))].map((ch) => RE_INVISIBLE.test(ch) ? `[${nombreCaracter(ch)}]` : `«${ch}» (${nombreCaracter(ch)})`);
}

/** Una dirección web dentro de un texto: con esquema, con «www.» o un dominio con terminación conocida. */
const RE_PARECE_WEB = /\S*(?:https?:\/\/|www\.)\S*|[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.(?:com|net|org|gob|gt|edu|info|io|app|gl|ly)(?![\p{L}\p{N}])\S*/giu;

/**
 * Problema de caracteres de un texto libre ('' si no hay): invisibles o de control, o palabras que
 * mezclan alfabetos. El texto ya debe venir sin espacios raros (limpiarTexto los convierte en espacios).
 */
export function problemaCaracteres(t: string): string {
  const invisibles = caracteresInvisibles(t);
  if (invisibles.length) return `contiene caracteres invisibles o de control (${invisibles.slice(0, 3).join(', ')}). Bórrelos y vuelva a escribir esa parte.`;
  const imitaciones = [...new Set([...t].filter((ch) => RE_IMITACION.test(ch)))];
  if (imitaciones.length) {
    return `tiene caracteres que imitan letras o números latinos (posible suplantación): ${imitaciones.slice(0, 3).map((ch) => `«${ch}» (${nombreCaracter(ch)})`).join(', ')}. Escríbalos de nuevo con el teclado normal.`;
  }
  // Una palabra entera en otro alfabeto («ЅАТ» en cirílico) en un sitio en español y lenguas mayas,
  // que se escriben con letras latinas (R5 c).
  const ajena = (t.match(/[\p{L}\p{M}]+/gu) ?? []).find((p) => !/\p{Script=Latin}/u.test(p) && /(?=\p{L})[^\p{Script=Common}\p{Script=Inherited}]/u.test(p));
  if (ajena) {
    const tipo = escrituraConfusa([...ajena].find((ch) => /(?=\p{L})[^\p{Script=Common}\p{Script=Inherited}]/u.test(ch)) ?? '') || 'de otro alfabeto';
    return `tiene la palabra «${ajena}» escrita con letras ${tipo === 'de otro alfabeto' ? tipo : `${tipo}s`}, no latinas: el sitio se publica en español y lenguas mayas. Escríbala con el teclado normal.`;
  }
  // Lo que parece una dirección web dentro de un texto libre («Ubicación»: un enlace de mapas) solo
  // lleva caracteres del teclado (sin tildes ni letras de otros alfabetos), como los enlaces (R5 c).
  for (const web of t.match(RE_PARECE_WEB) ?? []) {
    const raros = caracteresNoAscii(web);
    if (raros.length) return `tiene una dirección web («${web.slice(0, 80)}») con caracteres que no van en una dirección web: ${raros.slice(0, 3).join(', ')}. Escríbala con el teclado normal.`;
  }
  const mezcladas = palabrasMezcladas(t);
  if (mezcladas.length) {
    const p = mezcladas[0] ?? '';
    const raras = [...new Set([...p].filter((ch) => escrituraConfusa(ch)))].map((ch) => `«${ch}» (${nombreCaracter(ch)})`);
    return `tiene letras de otro alfabeto que parecen latinas (posible suplantación) en «${p}»: ${raras.slice(0, 3).join(', ')}.`;
  }
  return '';
}

/**
 * Caracteres que admite un teléfono: ASCII visible, vocales con tilde, ñ y la raya «–». Es EXACTAMENTE
 * lo que exige la restricción del teléfono en la base de datos. Un teléfono es en la práctica un texto corto
 * («2230-5000 ext. 123 al 125», «Tel. 2411-1111», «5555-1234 WhatsApp», «1-801-000-0000 (gratuito)»):
 * no se limita a una lista de palabras; lo que se impide son los invisibles y otros alfabetos.
 */
const RE_CARACTER_TELEFONO = /^[\x20-\x7EáéíóúÁÉÍÓÚñÑ–]$/u;

/** Problema de un teléfono ('' si es aceptable). Sin ningún dígito no es error: ver avisoTelefono. */
export function problemaTelefono(t: string): string {
  const invisibles = caracteresInvisibles(t);
  if (invisibles.length) return `contiene caracteres invisibles o de control (${invisibles.slice(0, 3).join(', ')}). Bórrelos y vuelva a escribir el número.`;
  const raros = [...new Set([...t].filter((ch) => !RE_CARACTER_TELEFONO.test(ch)))];
  return raros.length
    ? `contiene caracteres que no se usan al escribir un teléfono (posible suplantación): ${raros.slice(0, 3).map((ch) => `«${ch}» (${nombreCaracter(ch)})`).join(', ')}. Escríbalo de nuevo con el teclado normal.`
    : '';
}

/** Sugerencia (no error) para un teléfono sin ningún número ('' si tiene). */
export function avisoTelefono(t: string): string {
  return t.trim() && !/\d/.test(t) ? 'No tiene ningún número: revise que sea un teléfono.' : '';
}

/** Mensaje para URL y correos con caracteres fuera del ASCII ('' si no hay). */
export function problemaAscii(t: string, sujeto = 'La dirección'): string {
  const raros = caracteresNoAscii(t);
  return raros.length
    ? `${sujeto} contiene caracteres que no son letras latinas simples (posible suplantación): ${raros.slice(0, 3).join(', ')}. Las direcciones web y los correos de .gob.gt no llevan tildes, ñ ni letras de otros alfabetos: escríbala de nuevo a mano.`
    : '';
}

/** Letras de otro alfabeto que se ven como latinas, para comparar apariencias (no es exhaustivo). */
const PARECIDAS: Readonly<Record<string, string>> = Object.freeze({
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', һ: 'h', ӏ: 'l', ԛ: 'q', ԝ: 'w',
  А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', І: 'I', Ј: 'J', Ѕ: 'S',
  α: 'a', ο: 'o', ν: 'v', ρ: 'p', τ: 't', ι: 'i', κ: 'k', Α: 'A', Β: 'B', Ε: 'E', Ζ: 'Z', Η: 'H', Ι: 'I', Κ: 'K',
  Μ: 'M', Ν: 'N', Ο: 'O', Ρ: 'P', Τ: 'T', Υ: 'Y', Χ: 'X'
});

/** Cómo se ve un texto: sin invisibles, espacios colapsados, NFKC y letras parecidas como latinas. */
export function apariencia(t: string): string {
  return [...t.normalize('NFKC').replace(RE_INVISIBLE_G, '').replace(/[\uFE00-\uFE0F]/gu, '')].map((ch) => PARECIDAS[ch] ?? ch).join('')
    .replace(/\s+/gu, ' ').trim();
}

/** Dos textos distintos que se ven iguales (homógrafos, invisibles, espacios). */
export function mismaApariencia(a: string, b: string): boolean {
  return a !== b && apariencia(a) === apariencia(b);
}

/**
 * Texto para mostrar con lo engañoso a la vista: invisibles como «[U+200B espacio de ancho cero]»,
 * letras de otro alfabeto como «о [U+043E cirílica]», espacios raros por su nombre y los espacios al
 * principio, al final o repetidos como «␠». Con `todo`, además, cada carácter fuera del ASCII (para
 * dos textos que se ven iguales: «é» precompuesta frente a «e» + acento combinado). Con `inusuales`,
 * cada carácter que no es del teclado en español (esInusual: «ʼ» U+02BC, «꞉» U+A789…), para nombres de
 * registro en la bitácora: en letra de ancho fijo esos caracteres se ven como una caja (7.ª ronda).
 */
export function marcarCaracteres(t: string, { todo = false, inusuales = false } = {}): string {
  let out = '';
  for (const ch of t) {
    if (RE_INVISIBLE.test(ch) || RE_ESPACIO_RARO.test(ch)) out += `[${nombreCaracter(ch)}]`;
    else if (escrituraConfusa(ch) || (todo && !/[\x20-\x7E]/.test(ch)) || (inusuales && esInusual(ch))) out += `${ch} [${nombreCaracter(ch)}]`;
    else out += ch;
  }
  return out
    .replace(/^ +| +$/g, (m) => '␠'.repeat(m.length))
    .replace(/ {2,}/g, (m) => '␠'.repeat(m.length));
}

/**
 * Caracteres del teclado en español (ASCII imprimible, vocales con tilde o diéresis, ñ, ¿ ¡ « » ° º ª) y
 * los signos que escribe el propio panel en sus textos (— – … › → · •).
 */
const RE_TECLADO_ES = /^[\x20-\x7EáéíóúÁÉÍÓÚüÜñÑ¿¡«»°ºª—–…›→·•]$/u;

/** Carácter que no se escribe con el teclado en español (ni salto de línea ni tabulador). */
export function esInusual(ch: string): boolean {
  return !RE_TECLADO_ES.test(ch) && !/[\t\n\r]/.test(ch);
}

/** Letras y signos ASCII que se confunden entre sí a la vista (I/l/1, O/0…): se nombran. */
const NOMBRES_ASCII: Readonly<Record<string, string>> = Object.freeze({
  I: 'i mayúscula', l: 'ele minúscula', '1': 'uno', '|': 'barra vertical', O: 'o mayúscula', o: 'o minúscula', '0': 'cero',
  ' ': 'espacio', '-': 'guion', '\'': 'apóstrofo', '`': 'acento grave', ':': 'dos puntos', '.': 'punto', ',': 'coma'
});

/**
 * Un carácter con su código, para las notas de diferencia: «"«꞉» U+A789"», «"«I» U+0049 i mayúscula"»;
 * los invisibles y espacios especiales, solo por su código y nombre (no se ven).
 */
export function describirCaracter(ch: string): string {
  if (RE_INVISIBLE.test(ch) || RE_ESPACIO_RARO.test(ch)) return nombreCaracter(ch);
  if (ch === ' ') return 'U+0020 espacio';
  const nombre = NOMBRES_ASCII[ch] ?? nombreCaracter(ch).replace(/^U\+[0-9A-F]+ ?/, '');
  return `«${/\p{M}/u.test(ch) ? `\u25CC${ch}` : ch}» ${codigo(ch.codePointAt(0) ?? 0)}${nombre ? ` ${nombre}` : ''}`;
}

/** Aviso que acompaña a un cambio que solo se distingue por caracteres de apariencia idéntica. */
export const AVISO_APARIENCIA = 'Diferencia en caracteres de apariencia idéntica o invisibles';
