'use client';
// Cinta "El ecosistema en cifras": métricas del paquete `portal` (una lectura). Hasta 4 métricas
// en cuadrícula; más de 4, en carrusel con controles. Los números cuentan desde 0 al llegar los
// datos (sin animación si se pide menos movimiento); los lectores de pantalla oyen el valor final.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { esMetricaClasica, metricasDelPortal, metricasPorDefecto, type MetricaPortal } from '@pia/datos';
import { useBundle } from '@/lib/useBundle';
import { useTextosFijosInicio, useTextosInicio } from './useTextosInicio';
import { useCarrusel } from '@/lib/useCarrusel';

function Contador({ valor, animar }: { valor: number; animar: boolean }) {
  // null = sin animación en curso (se muestra el valor final, también en el HTML estático).
  const [animado, setAnimado] = useState<number | null>(null);

  useEffect(() => {
    if (!animar || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let actual = 0;
    const paso = Math.max(1, Math.ceil(valor / 80));
    let id: ReturnType<typeof setTimeout>;
    const avanzar = () => {
      actual = Math.min(actual + paso, valor);
      setAnimado(actual >= valor ? null : actual);
      if (actual < valor) id = setTimeout(avanzar, 18);
    };
    id = setTimeout(avanzar, 0);
    return () => clearTimeout(id);
  }, [valor, animar]);

  return <>{animado ?? valor}</>;
}

function Celda({ m, animar }: { m: MetricaPortal; animar: boolean }) {
  const tf = useTextosFijosInicio();
  const titulo = esMetricaClasica(m.clave) ? tf.dato(m.titulo, `metricas.${m.clave}.titulo`) : tf.dato(m.titulo);
  const descripcion = esMetricaClasica(m.clave) ? tf.dato(m.descripcion, `metricas.${m.clave}.descripcion`) : tf.dato(m.descripcion);
  return (
    <div className="stat-cell">
      <div className="stat-cell-icon"><i className={m.icono} aria-hidden="true" /></div>
      <p className="stat-num">
        <span aria-hidden="true"><Contador valor={m.valor} animar={animar} />{m.sufijo}</span>
        <span className="sr-only">{m.valor}{m.sufijo}</span>
      </p>
      <p className="stat-lbl">{titulo}</p>
      {descripcion ? <p className="stat-desc">{descripcion}</p> : null}
    </div>
  );
}

const COLUMNAS = ['', 'stats-cols-1', 'stats-cols-2', 'stats-cols-3', 'stats-cols-4'] as const;

export function CintaMetricas() {
  const te = useTextosInicio();
  const t = useTranslations('inicio.ui.metricas');
  const tu = useTranslations('inicio.ui');
  const portal = useBundle('portal');
  const listo = portal.estado !== 'cargando';
  const metricas = useMemo(
    () => (portal.estado === 'listo' ? metricasDelPortal(portal.datos) : metricasPorDefecto()),
    [portal]
  );
  const enCarrusel = metricas.length > 4;
  const pistaRef = useRef<HTMLUListElement>(null);
  const carrusel = useCarrusel(pistaRef, enCarrusel ? metricas.length : 0, 3600);

  return (
    <section className="stats-ribbon" aria-labelledby="metricas-titulo">
      <div className="container">
        <div className="stats-ribbon-head">
          <h2 className="section-tag on-dark" id="metricas-titulo">{te('stats.section_tag')}</h2>
          {enCarrusel && carrusel.posiciones > 1 ? (
            <div className="stats-carousel-controls">
              <button type="button" className="stats-nav-btn" aria-label={t('anterior')} title={t('anterior')} onClick={carrusel.anterior}>
                <i className="fas fa-chevron-left" aria-hidden="true" />
              </button>
              <div className="carrusel-puntos carrusel-puntos-cinta">
                {Array.from({ length: carrusel.posiciones }, (_, i) => (
                  <button key={i} type="button" className={`carrusel-punto${i === carrusel.actual ? ' activo' : ''}`} aria-label={t('irA', { numero: i + 1 })} aria-current={i === carrusel.actual ? 'true' : undefined} onClick={() => carrusel.ir(i)} />
                ))}
              </div>
              <button type="button" className="stats-nav-btn" aria-label={t('siguiente')} title={t('siguiente')} onClick={carrusel.siguiente}>
                <i className="fas fa-chevron-right" aria-hidden="true" />
              </button>
              <button type="button" className="stats-nav-btn" aria-label={carrusel.pausado ? tu('reanudar') : tu('pausar')} title={carrusel.pausado ? tu('reanudar') : tu('pausar')} aria-pressed={carrusel.pausado} onClick={carrusel.alternarPausa}>
                <i className={`fas ${carrusel.pausado ? 'fa-play' : 'fa-pause'}`} aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>
        {enCarrusel ? (
          <div className="stats-carousel-wrap" {...carrusel.manejadores}>
            <ul className="stats-pista" ref={pistaRef}>
              {metricas.map((m) => <li key={`${m.id}-${m.clave}`}><Celda m={m} animar={listo} /></li>)}
            </ul>
          </div>
        ) : (
          <ul className={`stats-grid ${COLUMNAS[Math.max(1, Math.min(4, metricas.length))]}`}>
            {metricas.map((m) => <li key={`${m.id}-${m.clave}`}><Celda m={m} animar={listo} /></li>)}
          </ul>
        )}
      </div>
    </section>
  );
}
