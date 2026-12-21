'use client';
// Google Analytics 4 en el sitio público (docs/google-analytics.md), junto a la auditoría de visitas
// propia, que sigue siendo el registro oficial.
//
// - Modo de consentimiento BÁSICO: gtag.js no se descarga ni se ejecuta hasta que el visitante pulsa
//   «Aceptar»; con «Rechazar» (o sin decidir) no se hace ninguna petición a Google.
// - Se carga con un <script src> creado desde este paquete (sin código en línea: la CSP no admite
//   'unsafe-inline'); la CSP abre los orígenes de Google solo si la compilación tiene ID de medición.
// - Sin funciones publicitarias (Google Signals, personalización de anuncios) y sin user_id.
// - `page_view` lo envía este módulo en cada cambio de ruta o de idioma (send_page_view: false), con la
//   dirección sin parámetros. Los demás eventos salen de la auditoría (conAnalitica) por la traducción
//   de @pia/datos/visitas (eventoAnalitica): nunca la placa, los identificadores propios ni texto libre.
// - Retirar el permiso (aviso de privacidad): `ga-disable-<ID>`, consentimiento denegado y borrado de
//   las cookies _ga*; desde ese momento no se llama más a gtag.
import {
  esIdMedicion, eventoAnalitica, guardarConsentimiento, leerConsentimiento, referenteAnalitica, tituloAnalitica,
  ubicacionAnalitica, type RegistroVisitas
} from '@pia/datos/visitas';
import { ID_MEDICION } from '@/config/firebase';
import { PAGINAS, type ClavePagina } from '@/lib/rutas';

const ID = esIdMedicion(ID_MEDICION) ? ID_MEDICION : '';
const SCRIPT_GTAG = 'https://www.googletagmanager.com/gtag/js';

/** El aviso de consentimiento pide abrir el aviso de privacidad (lo escucha AvisoPrivacidad). */
export const EVENTO_ABRIR_PRIVACIDAD = 'pia:abrir-privacidad';

/**
 * - sin-configurar: la compilación no tiene ID (o se pinta en el servidor): no se muestra nada.
 * - pendiente: el visitante aún no decidió (se muestra el aviso).
 */
export type EstadoAnalitica = 'sin-configurar' | 'pendiente' | 'aceptado' | 'rechazado';

type Gtag = (...args: unknown[]) => void;

let estado: EstadoAnalitica | null = null;
let cargado = false;
let ultimaUbicacion = '';
const oyentes = new Set<() => void>();

function almacen(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}

/** Estado actual (en el navegador). Lo usan el aviso y el aviso de privacidad. */
export function estadoAnalitica(): EstadoAnalitica {
  if (!ID || typeof window === 'undefined') return 'sin-configurar';
  estado ??= leerConsentimiento(almacen()) ?? 'pendiente';
  return estado;
}

export function suscribirAnalitica(f: () => void): () => void {
  oyentes.add(f);
  return () => { oyentes.delete(f); };
}

/**
 * Llama a `f` una vez, cuando el visitante ya decidió sobre Google Analytics (o si la compilación no lo
 * tiene): de inmediato si no hay nada pendiente, o al pulsar «Aceptar» / «Rechazar». Lo usa el
 * recorrido guiado para no abrirse solo encima de la barra de consentimiento. Devuelve la cancelación.
 */
export function cuandoDecidaAnalitica(f: () => void): () => void {
  if (estadoAnalitica() !== 'pendiente') {
    f();
    return () => undefined;
  }
  const quitar = suscribirAnalitica(() => {
    if (estadoAnalitica() === 'pendiente') return;
    quitar();
    f();
  });
  return quitar;
}

function cambiar(nuevo: EstadoAnalitica): void {
  estado = nuevo;
  for (const f of oyentes) f();
}

// gtag.js solo procesa objetos `arguments` en dataLayer (no arreglos): por eso no es una función flecha.
const gtag: Gtag = function () {
  const w = window as unknown as { dataLayer?: unknown[] };
  w.dataLayer ??= [];
  // eslint-disable-next-line prefer-rest-params -- formato que exige gtag.js (objeto arguments)
  w.dataLayer.push(arguments);
};

function deshabilitar(si: boolean): void {
  (window as unknown as Record<string, unknown>)[`ga-disable-${ID}`] = si;
}

function activar(): void {
  deshabilitar(false);
  if (cargado) {
    gtag('consent', 'update', { analytics_storage: 'granted' });
    return;
  }
  cargado = true;
  gtag('consent', 'default', {
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied'
  });
  gtag('consent', 'update', { analytics_storage: 'granted' });
  gtag('set', { allow_google_signals: false, allow_ad_personalization_signals: false });
  gtag('js', new Date());
  gtag('config', ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement('script');
  s.async = true;
  s.src = `${SCRIPT_GTAG}?id=${encodeURIComponent(ID)}`;
  document.head.appendChild(s);
}

/** Borra las cookies de Google Analytics (_ga, _ga_<id>) del dominio y de sus dominios padre. */
function borrarCookies(): void {
  const nombres = document.cookie.split(';').map((c) => c.split('=')[0]?.trim() ?? '').filter((n) => n === '_ga' || n.startsWith('_ga_'));
  const partes = window.location.hostname.split('.');
  const dominios = [''];
  for (let i = 0; i < partes.length - 1; i++) dominios.push(`; domain=.${partes.slice(i).join('.')}`);
  for (const n of nombres) for (const d of dominios) document.cookie = `${n}=; Max-Age=0; path=/${d}`;
}

function activo(): boolean {
  return cargado && estadoAnalitica() === 'aceptado';
}

/** Rutas del sitio (sin idioma) que pueden llegar a Google tal cual; cualquier otra va como «(otro)». */
const RUTAS_CONOCIDAS: readonly string[] = Object.values(PAGINAS).map((p) => p.ruta);

/** Títulos de catálogo por página (los pone RegistroVisitas con los textos del idioma actual). */
let titulos: Partial<Record<ClavePagina, string>> = {};

export function fijarTitulosAnalitica(t: Partial<Record<ClavePagina, string>>): void {
  titulos = t;
}

/** Título de catálogo de la ruta limpia ('/es/vehiculos/' → título de vehiculos); OTRO si no es una página conocida. */
function tituloDe(rutaLimpia: string): string {
  const resto = `/${rutaLimpia.split('/').filter(Boolean).slice(1).join('/')}/`.replace('//', '/');
  const clave = (Object.keys(PAGINAS) as ClavePagina[]).find((k) => PAGINAS[k].ruta === resto);
  return tituloAnalitica(clave ? titulos[clave] : undefined);
}

function enviarVista(): void {
  const ubicacion = ubicacionAnalitica(window.location.href, RUTAS_CONOCIDAS);
  if (!ubicacion) return;
  const referente = ultimaUbicacion || referenteAnalitica(document.referrer, window.location.origin, RUTAS_CONOCIDAS);
  // Nunca document.title ni la dirección real: solo lo que pasó por los saneadores de @pia/datos.
  const pagina = {
    page_location: ubicacion,
    page_title: tituloDe(new URL(ubicacion).pathname),
    ...(referente ? { page_referrer: referente } : {})
  };
  // `set`: los eventos siguientes de esta página llevan la misma dirección y título limpios (si no,
  // gtag.js tomaría location.href y document.title).
  gtag('set', pagina);
  gtag('event', 'page_view', pagina);
  ultimaUbicacion = ubicacion;
}

/** «Aceptar»: se recuerda, se carga Google Analytics y se cuenta la página actual. */
export function aceptarAnalitica(): void {
  if (!ID) return;
  guardarConsentimiento(almacen(), 'aceptado');
  cambiar('aceptado');
  activar();
  enviarVista();
}

/** «Rechazar» (o retirar el permiso): se recuerda y, si ya estaba cargado, se apaga y se borran las cookies. */
export function rechazarAnalitica(): void {
  if (!ID) return;
  guardarConsentimiento(almacen(), 'rechazado');
  cambiar('rechazado');
  if (cargado) {
    gtag('consent', 'update', { analytics_storage: 'denied' });
    deshabilitar(true);
    borrarCookies();
  }
}

/**
 * La auditoría de visitas con Google Analytics al lado: cada vista y cada evento van a la auditoría
 * (siempre) y, si el visitante aceptó, a Google Analytics traducidos por `eventoAnalitica`.
 */
export function conAnalitica(registro: RegistroVisitas): RegistroVisitas {
  if (!ID) return registro;
  return {
    vista(ruta, idioma) {
      registro.vista(ruta, idioma);
      if (estadoAnalitica() !== 'aceptado') return;
      activar();
      enviarVista();
    },
    evento(tipo, datos) {
      registro.evento(tipo, datos);
      if (!activo()) return;
      const e = eventoAnalitica(tipo, datos);
      if (e) gtag('event', e.nombre, e.parametros);
    },
    placaEnSeguimiento: () => registro.placaEnSeguimiento(),
    salirAntesDeNavegar: () => { registro.salirAntesDeNavegar(); }
  };
}
