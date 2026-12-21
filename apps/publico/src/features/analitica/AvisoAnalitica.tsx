'use client';
// Aviso de consentimiento de Google Analytics: barra compacta pegada al borde inferior, sin bloquear la
// página (no es un diálogo modal). Una frase, «Más información» (abre el aviso de privacidad, donde está
// el detalle) y «Aceptar» / «Rechazar» con el mismo peso. Aparece solo si la compilación tiene ID de
// medición y el visitante aún no decidió.
//
// Mientras se muestra, marca <html class="con-aviso-analitica"> y publica su alto en la variable CSS
// --alto-aviso-analitica: el cuerpo reserva ese espacio abajo (todo el contenido puede desplazarse fuera
// de la barra) y los botones flotantes (recorrido guiado, avisos) suben por encima. El recorrido guiado
// espera la decisión antes de abrirse solo (cuandoDecidaAnalitica). Ver docs/google-analytics.md.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import {
  EVENTO_ABRIR_PRIVACIDAD, aceptarAnalitica, estadoAnalitica, rechazarAnalitica, suscribirAnalitica,
  type EstadoAnalitica
} from './analitica';
import './analitica.css';

const enServidor = (): EstadoAnalitica => 'sin-configurar';
const CLASE_HTML = 'con-aviso-analitica';
const VARIABLE_ALTO = '--alto-aviso-analitica';

/** Estado del consentimiento, reactivo (el aviso de privacidad también lo cambia). */
export function useEstadoAnalitica(): EstadoAnalitica {
  return useSyncExternalStore(suscribirAnalitica, estadoAnalitica, enServidor);
}

export function AvisoAnalitica() {
  const t = useTranslations('comun.analitica');
  const estado = useEstadoAnalitica();
  const ref = useRef<HTMLElement>(null);
  const visible = estado === 'pendiente';

  // Reserva el alto de la barra (CSSOM, no un atributo style: la CSP no lo bloquea).
  useEffect(() => {
    const barra = ref.current;
    if (!visible || !barra) return;
    const raiz = document.documentElement;
    const medir = () => raiz.style.setProperty(VARIABLE_ALTO, `${Math.ceil(barra.getBoundingClientRect().height)}px`);
    medir();
    raiz.classList.add(CLASE_HTML);
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(medir);
    observador?.observe(barra);
    return () => {
      observador?.disconnect();
      raiz.classList.remove(CLASE_HTML);
      raiz.style.removeProperty(VARIABLE_ALTO);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <section ref={ref} className="aviso-analitica" aria-label={t('titulo')}>
      <p className="aviso-analitica-texto">
        <i className="fas fa-chart-line" aria-hidden="true" /> {t('texto')}{' '}
        <button type="button" className="aviso-analitica-mas" onClick={() => window.dispatchEvent(new Event(EVENTO_ABRIR_PRIVACIDAD))}>
          {t('masInformacion')}
        </button>
      </p>
      <div className="aviso-analitica-acciones">
        <button type="button" className="aviso-analitica-boton" onClick={aceptarAnalitica}>{t('aceptar')}</button>
        <button type="button" className="aviso-analitica-boton" onClick={rechazarAnalitica}>{t('rechazar')}</button>
      </div>
    </section>
  );
}
