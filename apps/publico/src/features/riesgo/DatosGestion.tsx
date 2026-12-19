'use client';
// "Datos de la gestión": porcentajes del año del encabezado, estado de recolección y fecha.
import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { estadoRecoleccion, resumenRiesgo, type EstadoRecoleccion } from '@pia/datos';
import { useRiesgo } from './ContextoRiesgo';

const ICONO_RECOLECCION: Record<EstadoRecoleccion, string> = { completado: '✅', en_proceso: '⏳', no_iniciado: '🕐' };

/** Subtítulo de la sección con el año (reemplaza a `datos.sub` cuando ya hay datos). */
export function SubtituloDatos() {
  const t = useTranslations('riesgo.datos');
  const { estado, anio } = useRiesgo();
  if (estado !== 'listo') return null;
  return (
    <p className="section-sub">
      {t.rich('subAnio', {
        anio: () => <span className="year-badge"><i className="fas fa-calendar-alt" aria-hidden="true" /> {anio}</span>
      })}
    </p>
  );
}

export function DatosGestion() {
  const t = useTranslations('riesgo');
  const { estado, datos, anio, instituciones } = useRiesgo();
  const r = useMemo(() => resumenRiesgo(instituciones), [instituciones]);
  const listo = estado === 'listo';
  const rec = estadoRecoleccion(datos, anio);

  const tarjetas = [
    { clase: 'green', pct: r.pctCumple, n: r.cumple, etiqueta: t('datos.cumplen'), ayuda: t('datos.ayudaCumplen') },
    { clase: 'yellow', pct: r.pctParcial, n: r.parcial, etiqueta: t('datos.parcial'), ayuda: t('datos.ayudaParcial') },
    { clase: 'red', pct: r.pctEnProceso, n: r.enProceso, etiqueta: t('datos.enProceso'), ayuda: t('datos.ayudaEnProceso') },
    { clase: 'blue', pct: r.pctBuenasPracticas, n: r.buenasPracticas, etiqueta: t('datos.buenas'), ayuda: t('datos.ayudaBuenas') }
  ];

  return (
    <>
      <ul className="kpi-row" aria-busy={!listo}>
        {tarjetas.map((k) => (
          <li key={k.clase} className={`kpi-card ${k.clase}`} title={k.ayuda}>
            <div className="kpi-num">{listo ? `${k.pct}%` : '—'}</div>
            <div className="kpi-lbl">{k.etiqueta}</div>
            <div className="kpi-sub">{listo ? t('heroe.instituciones', { total: k.n }) : ''}</div>
          </li>
        ))}
      </ul>
      {listo ? (
        <div className="kpi-status-row">
          <span className="kpi-status-label">{t('recoleccion.etiqueta')}</span>
          <span className={`kpi-status-badge ${rec}`}>{ICONO_RECOLECCION[rec]} {t(`recoleccion.${rec}`)}</span>
        </div>
      ) : null}
      <div className="method-note nota-datos">
        <i className="fas fa-file-alt icono-azul" aria-hidden="true" />
        <span className="nota-fecha">
          <i className="fas fa-sync-alt" aria-hidden="true" /> {t('datos.actualizados', { fecha: (listo && datos.years[anio]?.fechaActualizacion) || '--' })}
        </span>
      </div>
    </>
  );
}
