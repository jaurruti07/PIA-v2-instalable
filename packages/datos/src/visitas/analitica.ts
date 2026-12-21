// Google Analytics 4 del sitio público (docs/google-analytics.md): la parte pura, sin navegador.
//
// - Qué se envía a Google: `eventoAnalitica` traduce cada evento de la auditoría de visitas a un evento
//   de GA4 con una LISTA CERRADA de parámetros, cada uno con un valor de un catálogo fijo. Nunca va la
//   placa, ni los identificadores de visitante o de sesión, ni texto libre: lo que no está en la lista no
//   sale. Las placas se quedan solo en la auditoría propia (decisión del dueño del sistema).
// - `ubicacionAnalitica` / `referenteAnalitica` / `tituloAnalitica`: dirección, procedencia y título
//   sin nada que venga de fuera como texto libre: solo rutas conocidas del sitio, utm_* que sean slugs
//   cortos sin aspecto de placa (si no, «(otro)»), sin otros parámetros ni fragmento.
// - El consentimiento: se recuerda en localStorage (`pia_analitica_v1` = 'aceptado' | 'rechazado'). Sin
//   «aceptado» no se carga Google Analytics (modo de consentimiento básico).
import { IDIOMAS_VISITA, ORIGENES_BUSQUEDA, RESULTADOS_BUSQUEDA, type TipoEvento } from './esquema';
import type { DatosEvento } from './registro';
import { normalizePlate } from '../placa';

/** Clave de localStorage con la decisión del visitante sobre Google Analytics. */
export const CLAVE_CONSENTIMIENTO = 'pia_analitica_v1';
export const CONSENTIMIENTOS = Object.freeze(['aceptado', 'rechazado'] as const);
export type Consentimiento = (typeof CONSENTIMIENTOS)[number];

/** ID de medición de un flujo web de GA4 («G-» y letras mayúsculas o dígitos). */
export const PATRON_ID_MEDICION = /^G-[A-Z0-9]{4,20}$/;

export function esIdMedicion(v: unknown): v is string {
  return typeof v === 'string' && PATRON_ID_MEDICION.test(v);
}

/** Decisión guardada, o null si el visitante aún no decidió (o el almacenamiento no está disponible). */
export function leerConsentimiento(local: Pick<Storage, 'getItem'> | null): Consentimiento | null {
  try {
    const v = local?.getItem(CLAVE_CONSENTIMIENTO);
    return (CONSENTIMIENTOS as readonly string[]).includes(v ?? '') ? (v as Consentimiento) : null;
  } catch {
    return null;
  }
}

export function guardarConsentimiento(local: Pick<Storage, 'setItem'> | null, c: Consentimiento): void {
  try {
    local?.setItem(CLAVE_CONSENTIMIENTO, c);
  } catch {
    // Sin almacenamiento (modo privado estricto): la decisión vale solo para esta página.
  }
}

/** Evento de GA4: nombre y parámetros (todos de catálogo). */
export interface EventoAnalitica {
  nombre: string;
  parametros: Record<string, string>;
}

const CANALES = ['telefono', 'correo', 'formulario'] as const;
const ACCIONES_RECORRIDO = ['automatico', 'abierto', 'terminado'] as const;
const RESULTADOS_INSTALAR = ['aceptada', 'rechazada', 'guia', 'en-aplicacion'] as const;
const EXTENSIONES = ['pdf', 'xlsx', 'xls', 'csv', 'json', 'png', 'jpg', 'zip', 'archivo'] as const;

function deCatalogo(v: string | undefined, catalogo: readonly string[]): string | undefined {
  return v !== undefined && catalogo.includes(v) ? v : undefined;
}

/** Solo los parámetros con valor (de catálogo). */
function evento(nombre: string, parametros: Record<string, string | undefined>): EventoAnalitica {
  const limpio: Record<string, string> = {};
  for (const [k, v] of Object.entries(parametros)) if (v !== undefined) limpio[k] = v;
  return { nombre, parametros: limpio };
}

/**
 * Evento de GA4 para un evento de la auditoría, o null si no se envía a Google (vista y salida van por
 * otro camino: `page_view` lo manda el cargador y GA4 mide el tiempo por su cuenta). Nombres
 * recomendados de GA4 donde existen (`file_download`); propios en los demás. No se usa el recomendado
 * `search`: su parámetro `search_term` sería la placa.
 */
export function eventoAnalitica(tipo: TipoEvento, datos: DatosEvento = {}): EventoAnalitica | null {
  switch (tipo) {
    case 'busqueda':
      return evento('buscar_placa', {
        resultado: deCatalogo(datos.resultado, RESULTADOS_BUSQUEDA),
        origen: deCatalogo(datos.origen, ORIGENES_BUSQUEDA)
      });
    case 'denuncia':
      return evento('reportar_placa', { resultado: deCatalogo(datos.resultado, RESULTADOS_BUSQUEDA) });
    case 'canal':
      return evento('contactar_canal', { tipo: deCatalogo(datos.detalle, CANALES) });
    case 'enlace_denuncia':
      return evento('abrir_vigilando', {});
    case 'recorrido':
      return evento('recorrido_guiado', { accion: deCatalogo(datos.detalle, ACCIONES_RECORRIDO) });
    case 'instalar':
      return evento('instalar_aplicacion', { resultado: deCatalogo(datos.detalle, RESULTADOS_INSTALAR) });
    case 'descarga':
      return evento('file_download', { file_extension: deCatalogo(datos.detalle, EXTENSIONES) });
    case 'idioma': {
      const [de, a] = (datos.detalle ?? '').split(':');
      return evento('cambiar_idioma', {
        idioma_origen: deCatalogo(de, IDIOMAS_VISITA),
        idioma_destino: deCatalogo(a, IDIOMAS_VISITA)
      });
    }
    case 'vista':
    case 'salida':
      return null;
  }
}

// --- Lo que se deriva de direcciones y títulos -------------------------------------------------------
// Nada que llegue de fuera (dirección, parámetros, procedencia) pasa como texto libre. Regla única:
// un valor que PODRÍA ser una placa se sustituye por OTRO. «Podría ser una placa» = tras decodificarlo
// (también doblemente), pasarlo a mayúsculas y quitar todo lo que no sea letra o dígito, o bien
// normalizePlate lo reconoce (canónica, SAT O0-/M0-, numérica antigua), o bien contiene 3 dígitos
// seguidos. Toda placa (estándar, SAT o antigua) tiene al menos 3 dígitos seguidos una vez quitados los
// separadores, así que la segunda condición ya las cubre todas; la primera queda como documentación de
// la regla del proyecto. A cambio se descartan valores legítimos con números (p. ej. «navidad2026»).

/** Valor sustituto de lo que no se puede enviar tal cual. */
export const OTRO = '(otro)';

function variantes(v: string): string[] {
  const out = [v];
  let actual = v;
  for (let i = 0; i < 3; i++) {
    let siguiente: string;
    try { siguiente = decodeURIComponent(actual.replace(/\+/g, ' ')); } catch { break; }
    if (siguiente === actual) break;
    out.push(siguiente);
    actual = siguiente;
  }
  return out;
}

/** ¿Podría contener una placa, en cualquier forma aceptada (mayúsculas o no, con o sin separadores, codificada)? */
export function pareceePlaca(v: string): boolean {
  for (const x of variantes(v)) {
    const limpio = x.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (/[0-9]{3}/.test(limpio) || normalizePlate(limpio) !== '') return true;
  }
  return false;
}

const UTM = ['utm_source', 'utm_medium', 'utm_campaign'] as const;
const SLUG = /^[a-z0-9_.+-]{1,40}$/;

/** Valor de un parámetro utm para Google: slug corto sin aspecto de placa, o OTRO. undefined si no vino. */
export function valorCampana(v: string | null | undefined): string | undefined {
  if (v === null || v === undefined) return undefined;
  const t = v.trim().toLowerCase();
  if (!t) return undefined;
  return t.length <= 40 && SLUG.test(t) && !pareceePlaca(t) ? t : OTRO;
}

/**
 * Ruta para Google: `/<idioma><ruta conocida>` solo si la ruta (sin idioma) es EXACTAMENTE una de
 * `rutasConocidas` (p. ej. '/', '/vehiculos/'); si no, `/<idioma>/(otro)/` (o `/(otro)/` sin idioma
 * válido). Así ningún segmento que venga de fuera (una ruta inexistente, un 404) llega a Google.
 */
export function rutaAnalitica(ruta: string, rutasConocidas: readonly string[]): string {
  const partes = ruta.split('/').filter(Boolean);
  const idioma = partes[0] ?? '';
  if (!(IDIOMAS_VISITA as readonly string[]).includes(idioma)) return `/${OTRO}/`;
  const resto = partes.length > 1 ? `/${partes.slice(1).join('/')}/` : '/';
  return rutasConocidas.includes(resto) ? `/${idioma}${resto}` : `/${idioma}/${OTRO}/`;
}

/**
 * Dirección de la página para GA4 (`page_location`): origen + rutaAnalitica + solo los utm_* (cada uno
 * por valorCampana). Ningún otro parámetro ni el fragmento. '' si no es una URL http(s).
 */
export function ubicacionAnalitica(href: string, rutasConocidas: readonly string[]): string {
  let u: URL;
  try { u = new URL(href); } catch { return ''; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
  const q = new URLSearchParams();
  for (const k of UTM) {
    const v = valorCampana(u.searchParams.get(k));
    if (v !== undefined) q.set(k, v);
  }
  const s = q.toString();
  return `${u.origin}${rutaAnalitica(u.pathname, rutasConocidas)}${s ? `?${s}` : ''}`;
}

/**
 * Procedencia para GA4 (`page_referrer`): de otro sitio, solo su origen (OTRO si el nombre del sitio
 * parece una placa); del propio sitio, origen + rutaAnalitica, sin parámetros.
 */
export function referenteAnalitica(referente: string, origenPropio: string, rutasConocidas: readonly string[]): string | undefined {
  if (!referente) return undefined;
  let u: URL;
  try { u = new URL(referente); } catch { return undefined; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return undefined;
  if (u.origin === origenPropio) return `${u.origin}${rutaAnalitica(u.pathname, rutasConocidas)}`;
  return pareceePlaca(u.host) ? OTRO : `${u.origin}/`;
}

/** Título para GA4: el del catálogo de la página (nunca entrada del visitante); OTRO si viniera vacío o con aspecto de placa. */
export function tituloAnalitica(titulo: string | undefined): string {
  const t = (titulo ?? '').trim();
  return t && t.length <= 120 && !pareceePlaca(t) ? t : OTRO;
}
