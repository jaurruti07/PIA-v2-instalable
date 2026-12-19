'use client';
// Botón "Escuchar" / "Detener" para leer un texto en voz alta (useLecturaVoz). Si el navegador no
// tiene síntesis de voz, avisa en vez de fallar en silencio.
//
//   <BotonLeerEnVoz texto={parrafo} lang="es-GT" etiqueta="Escuchar explicación" />
//   <BotonLeerEnVoz obtenerTexto={() => main.innerText} />   // texto calculado al pulsar
import type { ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useAvisos } from './Avisos';
import { useLecturaVoz, vozPara, type LecturaVoz } from '@/lib/useLecturaVoz';

interface Props {
  /** Texto a leer; o bien `obtenerTexto`, que se llama al pulsar (p. ej. el contenido de la página). */
  texto?: string;
  obtenerTexto?: () => string;
  /** Voz BCP 47; por defecto la del idioma de la página (vozPara). */
  lang?: string;
  velocidad?: number;
  /** Contenido del botón en reposo (por defecto "Escuchar"). */
  etiqueta?: ReactNode;
  className?: string;
  /** Para compartir el estado con otros controles (p. ej. una barra "Reproduciendo… Detener"). */
  voz?: LecturaVoz;
}

export function BotonLeerEnVoz({ texto, obtenerTexto, lang, velocidad, etiqueta, className = 'a11y-btn-play', voz: externa }: Props) {
  const t = useTranslations('comun.voz');
  const idioma = useLocale();
  const avisar = useAvisos();
  const propia = useLecturaVoz();
  const voz = externa ?? propia;

  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        if (voz.leyendo) { voz.detener(); return; }
        if (!voz.soportada) { avisar(t('noSoportada'), 'error'); return; }
        voz.leer(obtenerTexto ? obtenerTexto() : (texto ?? ''), { lang: lang ?? vozPara(idioma), velocidad });
      }}
    >
      {voz.leyendo ? (
        <><i className="fas fa-stop" aria-hidden="true" /> {t('detener')}</>
      ) : (
        <><i className="fas fa-volume-high" aria-hidden="true" /> {etiqueta ?? t('escuchar')}</>
      )}
    </button>
  );
}
