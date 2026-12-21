'use client';
// Auditoría de visitas del sitio público (docs/auditoria-de-visitas.md). No pinta nada: registra la
// vista de cada página y, con un solo oyente de clics, los pasos hacia una denuncia:
//   - «Reportar» en el resultado de una placa (data-visita="denuncia", con la placa y el resultado);
//   - un canal de denuncia en Canales por la Integridad (data-visita-canal: telefono/correo/formulario);
//   - la plataforma «Vigilando la Integridad».
// Los dos últimos llevan la placa del último «Reportar» de la sesión, si fue hace menos de 30 minutos.
// Las búsquedas, descargas, idioma, recorrido e instalación las registran sus propios componentes.
//
// Además, un clic en un enlace del sitio que va a recargar la página (no lo atiende el enrutador de Next,
// como «Reportar») envía la salida de la página en ese momento: la que se envía al descargar la página
// (`pagehide` + sendBeacon) el navegador la pierde a menudo.
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { RESULTADOS_BUSQUEDA, type ResultadoBusqueda } from '@pia/datos/visitas';
import { fijarTitulosAnalitica } from '@/features/analitica/analitica';
import { visitas } from '@/lib/datos';
import { ENLACES_EXTERNOS } from '@/lib/rutas';

const HOST_VIGILANDO = new URL(ENLACES_EXTERNOS.vigilando).hostname;
const CANALES = ['telefono', 'correo', 'formulario'];

function esResultado(v: string | undefined): v is ResultadoBusqueda {
  return (RESULTADOS_BUSQUEDA as readonly string[]).includes(v ?? '');
}

function alActivarEnlace(ev: MouseEvent): void {
  const a = ev.target instanceof Element ? ev.target.closest('a') : null;
  if (!a) return;
  const r = visitas();
  const { visita, placa, resultado, visitaCanal } = a.dataset;
  if (visita === 'denuncia') {
    if (placa && esResultado(resultado)) r.evento('denuncia', { placa, resultado });
    return;
  }
  if (visitaCanal && CANALES.includes(visitaCanal)) {
    r.evento('canal', { detalle: visitaCanal, placa: r.placaEnSeguimiento() });
    return;
  }
  try {
    if (new URL(a.href).hostname === HOST_VIGILANDO) r.evento('enlace_denuncia', { detalle: 'vigilando', placa: r.placaEnSeguimiento() });
  } catch {
    // href no es una URL: no es el enlace buscado.
  }
}

/** El clic va a recargar la página: enlace del mismo sitio a otra ruta, sin nueva pestaña ni descarga. */
function navegacionCompleta(ev: MouseEvent): boolean {
  if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return false;
  const a = ev.target instanceof Element ? ev.target.closest('a') : null;
  if (!a?.href || a.hasAttribute('download') || (a.target && a.target !== '_self')) return false;
  try {
    const destino = new URL(a.href);
    return destino.origin === window.location.origin
      && (destino.pathname !== window.location.pathname || destino.search !== window.location.search);
  } catch {
    return false;
  }
}

function alNavegar(ev: MouseEvent): void {
  if (navegacionCompleta(ev)) visitas().salirAntesDeNavegar();
}

export function RegistroVisitas() {
  const ruta = usePathname();
  const idioma = useLocale();
  const t = useTranslations('comun');
  const nombre = t('sitio.nombre');
  const pagina = (k: 'vehiculos' | 'directorio' | 'tableros' | 'riesgo' | 'canales') => `${t(`menu.paginas.${k}`)} | ${nombre}`;
  // Títulos para Google Analytics: del catálogo, nunca document.title (ver features/analitica).
  const titulos = {
    inicio: nombre, vehiculos: pagina('vehiculos'), directorio: pagina('directorio'),
    tableros: pagina('tableros'), riesgo: pagina('riesgo'), canales: pagina('canales')
  };

  useEffect(() => {
    fijarTitulosAnalitica(titulos);
    visitas().vista(ruta, idioma);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- los títulos dependen solo del idioma
  }, [ruta, idioma]);

  useEffect(() => {
    // Captura: se registra antes de que el enlace navegue. auxclick: clic con la rueda (nueva pestaña).
    document.addEventListener('click', alActivarEnlace, true);
    document.addEventListener('auxclick', alActivarEnlace, true);
    // Burbuja en window: corre después del enrutador de Next, que cancela el clic (preventDefault)
    // cuando navega sin recargar; en ese caso la salida la envía la vista siguiente.
    window.addEventListener('click', alNavegar);
    return () => {
      document.removeEventListener('click', alActivarEnlace, true);
      document.removeEventListener('auxclick', alActivarEnlace, true);
      window.removeEventListener('click', alNavegar);
    };
  }, []);

  return null;
}
