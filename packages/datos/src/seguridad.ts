import { toText } from './texto';

// Validación de valores que vienen de la base de datos antes de usarlos en URLs o clases CSS.
// Todo lo que sale de Firestore (o de la API REST) se trata como no confiable.

const UNSAFE_URL_CHARS = /[\s"'`<>\\]/;

/**
 * Enlace seguro para `href`: solo `http:`/`https:` absolutos o rutas del mismo sitio que empiecen
 * con una sola `/`. Devuelve '' en cualquier otro caso (javascript:, data:, //otro-sitio, etc.).
 */
export function safeHref(raw: unknown): string {
  const val = toText(raw).trim();
  if (!val || UNSAFE_URL_CHARS.test(val)) return '';
  if (val.startsWith('/')) {
    // "//host" es una URL de otro sitio, y "/\host" algunos navegadores la tratan igual.
    if (val.startsWith('//') || val.startsWith('/\\')) return '';
    return val;
  }
  try {
    const u = new URL(val);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
  } catch {
    return '';
  }
  return '';
}

/** true si el enlace sale del sitio (debe abrirse con rel="noopener noreferrer"). */
export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

/**
 * URL segura de imagen de fondo: solo archivos de /img/ o /uploads/backgrounds/ del propio sitio,
 * o https://. Devuelve null si no cumple (misma regla que el sitio heredado).
 */
export function safeImageUrl(raw: unknown): string | null {
  const val = toText(raw).trim();
  if (!val || /[\s"'`<>()\\;]/.test(val) || val.includes('..')) return null;
  if (/^\/(?:img|uploads\/backgrounds)\/[a-zA-Z0-9._-]+$/i.test(val)) return val;
  try {
    const u = new URL(val);
    if (u.protocol === 'https:') return u.href;
  } catch {
    return null;
  }
  return null;
}

const SAFE_ICON_RE = /^fa(?:s|r|b|l|d|ss|sr)?\s+fa-[a-z0-9-]+$/i;

/** Clase de ícono Font Awesome segura (p. ej. `fas fa-check-circle`); si no, el valor por defecto. */
/**
 * Clase Font Awesome escrita con el prefijo largo de la versión 6 («fa-solid fa-car») a la forma corta
 * que guarda el portal («fas fa-car»). Lo que no es un prefijo largo queda igual.
 */
export function iconoFormaCorta(raw: unknown): string {
  const largos: Readonly<Record<string, string>> = { 'fa-solid': 'fas', 'fa-regular': 'far', 'fa-brands': 'fab', 'fa-light': 'fal', 'fa-duotone': 'fad' };
  const t = toText(raw).trim().replace(/\s+/g, ' ');
  const [prefijo = '', ...resto] = t.split(' ');
  const corto = largos[prefijo.toLowerCase()];
  return corto && resto.length ? [corto, ...resto].join(' ') : t;
}

export function sanitizeIconClass(raw: unknown, fallback = 'fas fa-chart-line'): string {
  const cleaned = iconoFormaCorta(raw);
  if (!cleaned) return fallback;
  if (SAFE_ICON_RE.test(cleaned)) return cleaned.toLowerCase();
  if (/^fa-[a-z0-9-]+$/i.test(cleaned)) return `fas ${cleaned.toLowerCase()}`;
  return fallback;
}
