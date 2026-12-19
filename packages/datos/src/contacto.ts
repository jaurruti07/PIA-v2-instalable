// Datos de contacto que llegan como texto libre (correo, teléfono, enlaces) y se convierten en
// enlaces `mailto:`, `tel:` o `https:`. Solo se construye un enlace a partir de un valor validado:
// lo demás se muestra como texto.
import { safeHref } from './seguridad';
import { toText } from './texto';

/** Quita tildes y pasa a minúsculas (para comparar y buscar sin importar acentos). */
export function sinTildes(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// Parte local y dominio sin espacios, comillas, ángulos, paréntesis ni separadores de lista.
const CORREO_RE = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,24}$/;

/** Correos válidos de un campo que puede traer varios ("a@x.gt, b@y.gt"). */
export function correosValidos(raw: unknown): string[] {
  return toText(raw)
    .split(/[\s,;/]+/)
    .map((c) => c.trim())
    .filter((c) => CORREO_RE.test(c))
    .slice(0, 5);
}

/** `mailto:` con los correos válidos del campo, o '' si no hay ninguno. */
export function hrefCorreo(raw: unknown): string {
  const lista = correosValidos(raw);
  return lista.length > 0 ? `mailto:${lista.join(',')}` : '';
}

/**
 * Número marcable del primer teléfono de un campo libre ("PBX: 2374-3000 Extensiones: 12140"):
 * dígitos (y un + inicial) del primer número de al menos 3 dígitos. '' si no hay.
 */
export function telefonoMarcable(raw: unknown): string {
  const texto = toText(raw);
  for (const m of texto.matchAll(/\+?\d[\d -]*\d|\d/g)) {
    const limpio = m[0].replace(/[ -]/g, '');
    const digitos = limpio.replace('+', '');
    if (digitos.length >= 3 && digitos.length <= 15) return limpio;
  }
  return '';
}

/** `tel:` del primer teléfono del campo, o '' si no hay un número marcable. */
export function hrefTelefono(raw: unknown): string {
  const n = telefonoMarcable(raw);
  return n ? `tel:${n}` : '';
}

/**
 * Enlace web seguro a partir de un valor que puede venir sin protocolo ("www.sitio.gob.gt"): se
 * antepone https:// y se valida con safeHref (solo http/https). '' si no es un enlace válido.
 */
export function hrefWeb(raw: unknown): string {
  const val = toText(raw).trim();
  if (!val) return '';
  if (/^[a-z][a-z0-9+.-]*:/i.test(val)) return /^https?:\/\//i.test(val) ? safeHref(val) : '';
  if (val.startsWith('/')) return '';
  return safeHref(`https://${val}`);
}

/** Texto corto de un enlace para mostrarlo (dominio y parte de la ruta si es largo). */
export function enlaceCorto(url: string, max = 40): string {
  if (url.length <= max) return url;
  try {
    const u = new URL(url);
    return u.hostname + (u.pathname !== '/' ? `${u.pathname.slice(0, 22)}...` : '');
  } catch {
    return `${url.slice(0, max - 2)}...`;
  }
}

/** Enlaces de mapas para una dirección (servicios fijos; la dirección va codificada). */
export function enlacesMapa(direccion: string): { waze: string; google: string } | null {
  const d = direccion.trim();
  if (!d) return null;
  const q = encodeURIComponent(d.slice(0, 500));
  return {
    waze: `https://waze.com/ul?q=${q}&navigate=yes`,
    google: `https://maps.google.com/maps?q=${q}`
  };
}

/**
 * Números de página a mostrar en una paginación larga: primera, última, la actual con sus vecinas
 * y '…' donde se saltan páginas (misma regla que el sitio heredado).
 */
export function paginasVisibles(actual: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const out: (number | '…')[] = [1];
  const inicio = Math.max(2, actual - 1);
  const fin = Math.min(total - 1, actual + 1);
  if (inicio > 2) out.push('…');
  for (let p = inicio; p <= fin; p++) out.push(p);
  if (fin < total - 1) out.push('…');
  out.push(total);
  return out;
}

/**
 * Texto apto para las fuentes estándar de jsPDF (Latin-1): guiones, comillas y espacios
 * tipográficos a su forma simple; lo que no exista en Latin-1 se reemplaza por '?'.
 */
export function textoPdf(raw: unknown): string {
  return toText(raw)
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/[\u00A0\u202F\u2009]/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D\u00AB\u00BB]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '-')
    .replace(/[^\t\n\r -\u00FF]/g, '?')
    .replace(/ {2,}/g, ' ')
    .trim();
}
