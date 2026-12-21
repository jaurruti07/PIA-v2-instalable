'use client';
// Cinta de indicadores (KPI) bajo el encabezado de una página de módulo, configurable desde el panel
// (`ui_config.kpis.<módulo>`). Reemplaza a renderKpis() del sitio heredado (variante 'ribbon').
// La usan directorio, canales, tableros y riesgo; la portada tiene su propia cinta con los datos del
// paquete `portal` (features/inicio/CintaMetricas.tsx) con el mismo carrusel (useCarrusel).
//
// - KPI activos, ordenados por `orden`; los que piden una bandera (`requiresConfigFlag`) se ocultan si
//   la bandera es falsa.
// - Valor automático (`modoValor: 'auto'`) desde `valores[autoKey]`; si no, el valor fijo del panel.
// - Hasta 4 KPI en cuadrícula; con más, carrusel como el heredado (Swiper: bucle, avance cada 3,6 s,
//   pausa con el puntero): desplazamiento nativo con scroll-snap, botones anterior/siguiente con
//   vuelta, puntos y botón de pausa; se detiene también con el foco dentro y con
//   `prefers-reduced-motion`.
// - Los títulos del panel están en español: en otros idiomas se usa `traducciones[autoKey|clave]`.
// - Si `ui_config` no se puede leer, se muestran los `porDefecto` (los mismos del sitio heredado).
// - Textos de los controles: `comun.cinta`; el rótulo (`etiqueta`) es el texto editable de cada página
//   (`stats.ribbon_tag`). Estilos en cinta-indicadores.css.
import { useMemo, useRef } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { sanitizeIconClass, type UiKpi } from '@pia/datos';
import { IDIOMA_POR_DEFECTO } from '@/i18n/idiomas';
import { useBundle } from '@/lib/useBundle';
import { useCarrusel } from '@/lib/useCarrusel';
import { AyudaEmergente } from './listados/AyudaEmergente';
import './cinta-indicadores.css';

export interface TextoKpi { titulo: string; descripcion?: string }

/** Intervalo del avance automático (el mismo `autoplay.delay` del Swiper heredado). */
const INTERVALO_CINTA_MS = 3600;

interface Props {
  /** Clave del módulo en `ui_config.kpis` (p. ej. 'directorio'). */
  modulo: string;
  /** Rótulo de la cinta ("Indicadores del módulo"); también nombra la región. */
  etiqueta: string;
  /** Valores automáticos por `autoKey`; `undefined` mientras cargan los datos. */
  valores: Readonly<Record<string, number | string>> | undefined;
  /** Banderas para `requiresConfigFlag` (ausente = visible). */
  banderas?: Readonly<Record<string, boolean>>;
  porDefecto: readonly UiKpi[];
  /** Textos traducidos por `autoKey` o `clave`, para idiomas distintos del español. */
  traducciones?: Readonly<Record<string, TextoKpi>>;
  /** Si se da, cada KPI con descripción lleva además un botón "?" con ella (canales). */
  etiquetaAyuda?: (titulo: string) => string;
}

const SIN_BANDERAS: Readonly<Record<string, boolean>> = {};
const SIN_TRADUCCIONES: Readonly<Record<string, TextoKpi>> = {};

export function CintaIndicadores({ modulo, etiqueta, valores, banderas = SIN_BANDERAS, porDefecto, traducciones = SIN_TRADUCCIONES, etiquetaAyuda }: Props) {
  const t = useTranslations('comun.cinta');
  const idioma = useLocale();
  const ui = useBundle('ui_config');
  const pista = useRef<HTMLUListElement>(null);

  const kpis = useMemo(() => {
    const lista = ui.estado === 'listo' && ui.datos ? (ui.datos.kpis[modulo] ?? []) : porDefecto;
    return lista
      .filter((k) => k.activo && !(k.requiresConfigFlag && banderas[k.requiresConfigFlag] === false))
      .sort((a, b) => a.orden - b.orden);
  }, [ui, modulo, porDefecto, banderas]);

  const enCarrusel = kpis.length > 4;
  const carrusel = useCarrusel(pista, enCarrusel ? kpis.length : 0, INTERVALO_CINTA_MS);

  const texto = (k: UiKpi): TextoKpi => {
    const traducido = traducciones[k.autoKey] ?? traducciones[k.clave];
    if (traducido && (idioma !== IDIOMA_POR_DEFECTO || !k.titulo)) return traducido;
    return { titulo: k.titulo, descripcion: k.descripcion };
  };

  const valor = (k: UiKpi): string => {
    if (k.modoValor === 'auto' && k.autoKey) {
      if (!valores) return '…';
      if (Object.hasOwn(valores, k.autoKey)) return `${valores[k.autoKey] ?? 0}${k.sufijo}`;
    }
    return `${k.valor || '0'}${k.sufijo}`;
  };

  const clases = enCarrusel ? 'cinta-lista cinta-carrusel' : `cinta-lista cinta-cuadricula${kpis.length < 4 ? ` cinta-columnas-${kpis.length}` : ''}`;
  const controles = enCarrusel && carrusel.posiciones > 1;

  return (
    <section className="cinta-indicadores" aria-label={etiqueta}>
      <div className="container">
        <div className="cinta-cabecera">
          <span className="cinta-etiqueta" aria-hidden="true">{etiqueta}</span>
          {controles ? (
            <div className="cinta-controles">
              <button type="button" className="cinta-boton" onClick={carrusel.anterior} aria-label={t('anteriores')} title={t('anteriores')}>
                <i className="fas fa-chevron-left" aria-hidden="true" />
              </button>
              <div className="cinta-puntos">
                {Array.from({ length: carrusel.posiciones }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`cinta-punto${i === carrusel.actual ? ' activo' : ''}`}
                    aria-label={t('irA', { numero: i + 1 })}
                    aria-current={i === carrusel.actual ? 'true' : undefined}
                    onClick={() => carrusel.ir(i)}
                  />
                ))}
              </div>
              <button type="button" className="cinta-boton" onClick={carrusel.siguiente} aria-label={t('siguientes')} title={t('siguientes')}>
                <i className="fas fa-chevron-right" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="cinta-boton"
                onClick={carrusel.alternarPausa}
                aria-pressed={carrusel.pausado}
                aria-label={carrusel.pausado ? t('reanudar') : t('pausar')}
                title={carrusel.pausado ? t('reanudar') : t('pausar')}
              >
                <i className={`fas ${carrusel.pausado ? 'fa-play' : 'fa-pause'}`} aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>
        {kpis.length === 0 ? (
          <p className="cinta-vacia">{t('sinIndicadores')}</p>
        ) : (
          <div className="cinta-marco" {...(enCarrusel ? carrusel.manejadores : {})}>
            {/* En carrusel la lista se desplaza: enfocable para moverla con el teclado (WCAG 2.1.1). */}
            <ul
              ref={pista}
              className={clases}
              aria-busy={!valores}
              aria-label={enCarrusel ? etiqueta : undefined}
              // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- región desplazable: debe poder enfocarse para desplazarla con el teclado (axe scrollable-region-focusable)
              tabIndex={enCarrusel ? 0 : undefined}
            >
              {kpis.map((k) => {
                const tx = texto(k);
                return (
                  <li key={`${k.id}-${k.clave}`} className="cinta-celda">
                    <div className="cinta-icono" aria-hidden="true"><i className={sanitizeIconClass(k.icono)} /></div>
                    <div className="cinta-valor">{valor(k)}</div>
                    <div className="cinta-titulo">
                      {tx.titulo}
                      {etiquetaAyuda && tx.descripcion ? <AyudaEmergente etiqueta={etiquetaAyuda(tx.titulo)} texto={tx.descripcion} /> : null}
                    </div>
                    {tx.descripcion ? <div className="cinta-descripcion">{tx.descripcion}</div> : null}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
