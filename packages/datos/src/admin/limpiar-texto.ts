// Limpieza común de los textos de formularios (sin dependencias, para que la usen la validación y los
// mensajes por campo sin importaciones circulares).

/**
 * Caracteres que la limpieza convierte en espacio común (y colapsa): los separadores de espacio de
 * Unicode distintos del espacio común (\p{Zs}: U+00A0 de no separación, U+1680, U+2000–U+200A —
 * cuadratín, fino U+2009…—, U+202F fino de no separación, U+205F, U+3000 ideográfico) y el tabulador y
 * los saltos de línea (U+0009, U+000A, U+000D). Un solo conjunto para limpiar Y para contar lo que se
 * normalizó (aviso de «guardado»). Lista en docs/convenciones.md.
 */
const RE_ESPACIO_NORMALIZABLE_G = /[\t\n\r]|(?! )\p{Zs}/gu;

/** Cuántos caracteres de RE_ESPACIO_NORMALIZABLE_G tiene un texto. */
/**
 * Para textos de varias líneas que deben quedar tal cual (traducciones, con marcadores ICU y saltos de
 * línea): reemplaza uno por uno los espacios especiales (\p{Zs} salvo el espacio común) por espacios
 * comunes, sin tocar tabuladores, saltos de línea, espacios repetidos ni bordes. Devuelve cuántos.
 */
export function normalizarEspaciosEnLinea(t: string): { valor: string; n: number } {
  let n = 0;
  const valor = t.replace(/(?! )\p{Zs}/gu, () => { n += 1; return ' '; });
  return { valor, n };
}

export function contarEspaciosEspeciales(t: string): number {
  return t.match(RE_ESPACIO_NORMALIZABLE_G)?.length ?? 0;
}

/**
 * Texto de un campo de una línea: en forma NFC (una «é» siempre como un solo carácter), con los saltos
 * de línea y tabuladores y los espacios especiales (de no separación, ideográfico…) como espacios
 * comunes, colapsados y sin espacios en los bordes. Es una normalización documentada: se ven igual.
 * Los demás caracteres de CONTROL (campana U+0007, escape…) y los INVISIBLES (ancho cero, dirección
 * del texto…) no se quitan en silencio: la validación los rechaza (problemaCaracteres de
 * ../caracteres.ts), para que quien escribe sepa que estaban ahí.
 */
export function limpiarTexto(v: unknown): string {
  if (typeof v !== 'string' && typeof v !== 'number') return '';
  // Solo RE_ESPACIO_NORMALIZABLE_G se vuelve espacio. `\s` no: incluye U+000B, U+000C y U+FEFF, que así
  // se convertían en espacio en silencio (la validación los rechaza con el motivo).
  return String(v).normalize('NFC').replace(RE_ESPACIO_NORMALIZABLE_G, ' ').replace(/ {2,}/g, ' ').trim();
}

/** Un campo de texto en el que, al guardarse, se normalizaron N espacios especiales. */
export interface EspaciosNormalizados { campo: string; n: number }

/** Un texto tal como lo envió el formulario, con la clave del campo que lo contenía. */
export interface TextoCrudo { clave: string; valor: string }

/**
 * Textos de los argumentos de una operación de escritura (la entrada del formulario), a cualquier
 * profundidad (KPIs, métricas, enlaces): cada uno con la clave de su campo (en una lista, la de la lista).
 */
export function textosCrudos(args: readonly unknown[]): TextoCrudo[] {
  const out: TextoCrudo[] = [];
  const recorrer = (v: unknown, clave: string, profundidad: number) => {
    if (profundidad > 6) return;
    if (typeof v === 'string') { if (contarEspaciosEspeciales(v) > 0) out.push({ clave, valor: v }); return; }
    if (Array.isArray(v)) { for (const x of v) recorrer(x, clave, profundidad + 1); return; }
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) recorrer(x, k, profundidad + 1);
  };
  for (const a of args) recorrer(a, '', 0);
  return out;
}

/**
 * Textos que la persona SÍ cambió (el valor escrito difiere del guardado en el mismo lugar; los que solo
 * se limpiaron se conservan tal cual, conservarSinTocar) y cuántos espacios especiales se normalizaron
 * en cada uno, a cualquier profundidad del documento. Se cuentan en lo que la persona ENVIÓ (`crudos`:
 * el valor del formulario antes de la limpieza; escrito, pegado o ya guardado), no en lo guardado: un
 * NBSP pegado o tecleado no estaba en ningún otro lado (8.ª ronda, María y Luis). El texto enviado se
 * reconoce por su valor limpio (y, si la validación lo transformó, por ser el único con esa clave). Sin
 * texto enviado (no hubo formulario), se cuenta la diferencia con lo guardado.
 */
export function espaciosNormalizados(
  guardado: unknown,
  nuevo: Readonly<Record<string, unknown>>,
  crudos: readonly TextoCrudo[] = []
): EspaciosNormalizados[] {
  const porCampo = new Map<string, number>();
  const recorrer = (g: unknown, v: unknown, clave: string, profundidad: number) => {
    if (profundidad > 6) return;
    if (typeof v === 'string') {
      if (typeof g === 'string' && g === v) return;
      const deLaClave = crudos.filter((c) => c.clave === clave);
      const crudo = crudos.find((c) => limpiarTexto(c.valor) === v)?.valor ?? (deLaClave.length === 1 ? deLaClave[0]?.valor : undefined);
      const n = crudo !== undefined
        ? contarEspaciosEspeciales(crudo) - contarEspaciosEspeciales(v)
        : typeof g === 'string' ? contarEspaciosEspeciales(g) - contarEspaciosEspeciales(v) : 0;
      if (n > 0) porCampo.set(clave, (porCampo.get(clave) ?? 0) + n);
      return;
    }
    if (Array.isArray(v)) {
      const ga = Array.isArray(g) ? g : [];
      v.forEach((x, i) => recorrer(ga[i], x, clave, profundidad + 1));
      return;
    }
    if (v && typeof v === 'object') {
      const go = g && typeof g === 'object' && !Array.isArray(g) ? (g as Record<string, unknown>) : {};
      for (const [k, x] of Object.entries(v)) recorrer(go[k], x, k, profundidad + 1);
    }
  };
  recorrer(guardado, nuevo, '', 0);
  return [...porCampo].map(([campo, n]) => ({ campo, n }));
}
