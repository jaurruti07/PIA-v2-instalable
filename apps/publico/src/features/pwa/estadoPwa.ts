// Estado compartido de la aplicación instalable (PWA): lo leen los botones «Instalar aplicación PIA»
// de la portada y del pie y la guía de instalación. Port de js/pia-pwa.js del heredado (commit 94fd931)
// sin HTML inyectado: aquí solo hay estado y eventos del navegador; la interfaz es React.
import { useSyncExternalStore } from 'react';
import { CLAVE_PWA_INSTALADA } from '@pia/datos';

/** Evento `beforeinstallprompt` (Chrome y Edge; no está en los tipos del DOM). */
interface EventoInstalacion extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface EstadoPwa {
  /** El navegador ofreció su diálogo nativo de instalación. */
  puedeInstalar: boolean;
  /** Instalada en este dispositivo (recordado en localStorage, como el heredado). */
  instalada: boolean;
  /** La página corre dentro de la aplicación instalada (ventana propia). */
  enAplicacion: boolean;
  guiaAbierta: boolean;
  sinConexion: boolean;
}

const INICIAL: EstadoPwa = { puedeInstalar: false, instalada: false, enAplicacion: false, guiaAbierta: false, sinConexion: false };

let estado = INICIAL;
let diferido: EventoInstalacion | null = null;
const oyentes = new Set<() => void>();

function cambiar(parcial: Partial<EstadoPwa>) {
  estado = { ...estado, ...parcial };
  for (const oyente of oyentes) oyente();
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => { oyentes.delete(oyente); };
}

export function usePwa(): EstadoPwa {
  return useSyncExternalStore(suscribir, () => estado, () => INICIAL);
}

function guardarInstalada(valor: boolean) {
  try {
    if (valor) localStorage.setItem(CLAVE_PWA_INSTALADA, '1');
    else localStorage.removeItem(CLAVE_PWA_INSTALADA);
  } catch {
    // Sin almacenamiento: solo se pierde el recuerdo entre visitas.
  }
}

function leerInstalada(): boolean {
  try {
    return localStorage.getItem(CLAVE_PWA_INSTALADA) === '1';
  } catch {
    return false;
  }
}

function enVentanaPropia(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches
    || window.matchMedia('(display-mode: minimal-ui)').matches
    || nav.standalone === true;
}

interface Opciones {
  /** Aviso breve al terminar la instalación. */
  alInstalar: () => void;
  /** Registrar el service worker (solo en la exportación; `next dev` no lo tiene). */
  registrarServiceWorker: boolean;
}

/** Enlaza los eventos del navegador y registra el service worker. Devuelve la limpieza. */
export function iniciarPwa({ alInstalar, registrarServiceWorker }: Opciones): () => void {
  const enAplicacion = enVentanaPropia();
  if (enAplicacion) guardarInstalada(true);
  cambiar({ enAplicacion, instalada: enAplicacion || leerInstalada(), sinConexion: !navigator.onLine });

  const alOfrecer = (e: Event) => {
    e.preventDefault();
    diferido = e as EventoInstalacion;
    // Si el navegador vuelve a ofrecer la instalación, la aplicación ya no está instalada.
    guardarInstalada(false);
    cambiar({ puedeInstalar: true, instalada: false });
  };
  const alInstalarse = () => {
    diferido = null;
    guardarInstalada(true);
    cambiar({ puedeInstalar: false, instalada: true, guiaAbierta: false });
    alInstalar();
  };
  const alConectar = () => cambiar({ sinConexion: !navigator.onLine });

  window.addEventListener('beforeinstallprompt', alOfrecer);
  window.addEventListener('appinstalled', alInstalarse);
  window.addEventListener('online', alConectar);
  window.addEventListener('offline', alConectar);

  let registro: ServiceWorkerRegistration | null = null;
  const alVolver = () => {
    if (document.visibilityState === 'visible' && registro) registro.update().catch(() => undefined);
  };
  if (registrarServiceWorker && 'serviceWorker' in navigator) {
    // Alcance '/': una sola aplicación para todo el sitio público (el panel es otro sitio y no la lleva).
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((r) => { registro = r; })
      .catch(() => undefined);
    document.addEventListener('visibilitychange', alVolver);
  }

  return () => {
    window.removeEventListener('beforeinstallprompt', alOfrecer);
    window.removeEventListener('appinstalled', alInstalarse);
    window.removeEventListener('online', alConectar);
    window.removeEventListener('offline', alConectar);
    document.removeEventListener('visibilitychange', alVolver);
  };
}

/**
 * «Instalar aplicación PIA»: el diálogo nativo del navegador si lo ofreció; si no (Safari, Firefox,
 * o ya instalada), la guía por plataforma. Devuelve 'en-aplicacion' si ya se está en la aplicación.
 */
export async function instalarPwa(): Promise<'aceptada' | 'rechazada' | 'guia' | 'en-aplicacion'> {
  if (estado.enAplicacion) return 'en-aplicacion';
  const evento = diferido;
  if (evento) {
    diferido = null;
    cambiar({ puedeInstalar: false });
    try {
      await evento.prompt();
      const { outcome } = await evento.userChoice;
      if (outcome === 'accepted') {
        guardarInstalada(true);
        cambiar({ instalada: true });
        return 'aceptada';
      }
      return 'rechazada';
    } catch {
      // El navegador no mostró su diálogo: se muestra la guía.
    }
  }
  cambiar({ guiaAbierta: true });
  return 'guia';
}

export function cerrarGuiaPwa() {
  cambiar({ guiaAbierta: false });
}
