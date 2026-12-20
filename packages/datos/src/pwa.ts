// Aplicación instalable (PWA) del sitio público: detección de plataforma para la guía de
// instalación (port de detectPlatform de js/pia-pwa.js del heredado, commit 94fd931). Sin DOM.

export type PlataformaInstalacion = 'ios' | 'android' | 'windows-edge' | 'windows-chrome' | 'windows' | 'chrome' | 'edge' | 'otra';

export interface DatosNavegador {
  userAgent: string;
  platform?: string | undefined;
  maxTouchPoints?: number | undefined;
}

/**
 * Plataforma para elegir las instrucciones de instalación. Igual que el heredado: iPadOS se presenta
 * como «MacIntel» con pantalla táctil; Edge se distingue por `Edg/`; Opera no cuenta como Chrome.
 */
export function detectarPlataforma({ userAgent, platform = '', maxTouchPoints = 0 }: DatosNavegador): PlataformaInstalacion {
  const ua = userAgent.toLowerCase();
  const plataforma = platform.toLowerCase();
  const esIos = /iphone|ipad|ipod/.test(ua) || (plataforma === 'macintel' && maxTouchPoints > 1);
  const esEdge = ua.includes('edg/');
  const esChrome = /chrome|crios/.test(ua) && !esEdge && !ua.includes('opr/');
  if (esIos) return 'ios';
  if (ua.includes('android')) return 'android';
  if (ua.includes('windows')) return esEdge ? 'windows-edge' : esChrome ? 'windows-chrome' : 'windows';
  if (esChrome) return 'chrome';
  if (esEdge) return 'edge';
  return 'otra';
}

/** Clave de `localStorage` (la del heredado) que recuerda que la aplicación se instaló. */
export const CLAVE_PWA_INSTALADA = 'pia_pwa_installed_flag';
