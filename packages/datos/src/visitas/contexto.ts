// Contexto de una visita a partir de lo que el navegador entrega a cualquier página: tipo de
// dispositivo, familia de navegador y de sistema (sin versión), tamaños, zona horaria, idioma del
// navegador, sitio de procedencia y parámetros de campaña (utm_*). Funciones puras: se prueban sin
// navegador (test/visitas.test.ts).
//
// Sin técnicas de huella digital (canvas, fuentes, audio, WebGL): solo valores comunes a millones de
// equipos, que no distinguen a una persona.
import { PATRONES, type Dispositivo, type Navegador, type Sistema } from './esquema';

/** Familia del navegador por el User-Agent (el orden importa: Edge y Opera dicen también «Chrome»). */
export function familiaNavegador(ua: string): Navegador {
  if (/Edg(e|A|iOS)?\//.test(ua)) return 'edge';
  if (/OPR\/|Opera/.test(ua)) return 'opera';
  if (ua.includes('SamsungBrowser/')) return 'samsung';
  if (/Firefox\/|FxiOS\//.test(ua)) return 'firefox';
  if (/Chrome\/|CriOS\//.test(ua)) return 'chrome';
  if (ua.includes('Safari/') && ua.includes('Version/')) return 'safari';
  return 'otro';
}

export function familiaSistema(ua: string): Sistema {
  if (ua.includes('Android')) return 'android';
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios';
  if (ua.includes('CrOS')) return 'chromeos';
  if (ua.includes('Windows')) return 'windows';
  if (/Mac OS X|Macintosh/.test(ua)) return 'macos';
  if (ua.includes('Linux')) return 'linux';
  return 'otro';
}

/**
 * Clase de dispositivo. `tactil` distingue el iPad, que se presenta como Mac de escritorio; el ancho
 * es el de la pantalla en px CSS.
 */
export function claseDispositivo(ua: string, anchoPantalla: number, tactil: boolean): Dispositivo {
  if (/iPad|Tablet/.test(ua) || (ua.includes('Android') && !ua.includes('Mobile'))) return 'tableta';
  if (ua.includes('Macintosh') && tactil) return 'tableta';
  if (/Mobi|iPhone|iPod|Android/.test(ua)) return 'movil';
  if (anchoPantalla > 0) return anchoPantalla < 768 ? 'movil' : 'escritorio';
  return 'desconocido';
}

/** «390x844» con números enteros positivos; undefined si no hay medida razonable. */
export function medida(ancho: number, alto: number): string | undefined {
  const a = Math.round(ancho);
  const b = Math.round(alto);
  if (!(a > 0 && b > 0 && a < 100_000 && b < 100_000)) return undefined;
  return `${a}x${b}`;
}

/** Texto que cumple un patrón, o undefined (nunca se envía algo que las reglas rechazarían). */
function siCumple(v: string | null | undefined, patron: RegExp): string | undefined {
  return v && patron.test(v) ? v : undefined;
}

/** Valor de campaña: minúsculas, solo [a-z0-9_.+-] (lo demás, «_»), hasta 80 caracteres. */
export function limpiarCampana(v: string | null | undefined): string | undefined {
  if (!v) return undefined;
  const limpio = v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
    .replace(/[^a-z0-9_.+-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80);
  return siCumple(limpio, PATRONES.campana);
}

/**
 * Sitio de procedencia: solo el nombre del servidor (sin ruta ni parámetros), y nada si se llegó desde
 * el propio sitio (los pasos internos ya los cuenta la sesión).
 */
export function hostReferente(referrer: string, hostPropio: string): string | undefined {
  if (!referrer) return undefined;
  try {
    const u = new URL(referrer);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return undefined;
    const host = u.hostname.toLowerCase().slice(0, 100);
    if (host === hostPropio.toLowerCase()) return undefined;
    return siCumple(host, PATRONES.referente);
  } catch {
    return undefined;
  }
}

export interface Campana { utm_fuente?: string; utm_medio?: string; utm_campana?: string }

/** utm_source, utm_medium y utm_campaign de la dirección (limpios). */
export function campana(search: string): Campana {
  const p = new URLSearchParams(search);
  const r: Campana = {};
  const f = limpiarCampana(p.get('utm_source'));
  const m = limpiarCampana(p.get('utm_medium'));
  const c = limpiarCampana(p.get('utm_campaign'));
  if (f) r.utm_fuente = f;
  if (m) r.utm_medio = m;
  if (c) r.utm_campana = c;
  return r;
}

/** Ruta de la página sin parámetros ni ancla, recortada a lo que aceptan las reglas. */
export function rutaLimpia(pathname: string): string {
  const r = (pathname || '/').replace(/[^A-Za-z0-9/_.-]/g, '_').slice(0, 120);
  return r.startsWith('/') ? r : `/${r.slice(0, 119)}`;
}

export function zonaHoraria(zona: string | undefined): string | undefined {
  return siCumple(zona, PATRONES.zona);
}

export function lengua(v: string | undefined): string | undefined {
  return siCumple(v, PATRONES.lengua);
}
