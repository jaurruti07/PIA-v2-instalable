'use client';
// Semáforo de cumplimiento: indicadores (KPI) configurables desde el panel (`ui_config.kpis.vehiculos`)
// cuyos valores automáticos se calculan del catálogo, y la barra de distribución.
import { useEffect, useMemo, useRef } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { calcularSemaforo, sanitizeIconClass, type UiKpi } from '@pia/datos';
import { useBundle } from '@/lib/useBundle';
import { dosDecimales } from '@/lib/formato';
import { useCatalogo } from './useCatalogo';

type ClaveAuto = 'kpiCumple' | 'kpiProceso' | 'kpiNoCumple';
const COLOR: Record<ClaveAuto, string> = { kpiCumple: 'green', kpiProceso: 'amber', kpiNoCumple: 'red' };
const MENSAJE: Record<ClaveAuto, 'cumple' | 'proceso' | 'nocumple'> = { kpiCumple: 'cumple', kpiProceso: 'proceso', kpiNoCumple: 'nocumple' };

function esClaveAuto(v: string): v is ClaveAuto {
  return v in COLOR;
}

// Indicadores por defecto (los mismos que trae el paquete inicial) si `ui_config` no se puede leer.
const KPIS_POR_DEFECTO: readonly UiKpi[] = (['kpiCumple', 'kpiProceso', 'kpiNoCumple'] as const).map((clave, i) => ({
  id: i + 1, clave, modoValor: 'auto', autoKey: clave, valor: '0', sufijo: '', titulo: '', descripcion: '',
  icono: '', activo: true, orden: i + 1
}));

/** Ancho de un elemento por CSSOM (no por atributo style: la CSP no permite estilos en línea). */
function useAncho(ref: React.RefObject<HTMLElement | null>, porcentaje: number) {
  useEffect(() => {
    if (ref.current) ref.current.style.width = `${porcentaje}%`;
  }, [ref, porcentaje]);
}

export function Semaforo() {
  const t = useTranslations('vehiculos.cumplimiento');
  const idioma = useLocale();
  const { estado, instituciones } = useCatalogo();
  const ui = useBundle('ui_config');
  const s = useMemo(() => calcularSemaforo(instituciones), [instituciones]);

  const kpis = useMemo(() => {
    if (ui.estado === 'listo' && ui.datos) {
      return (ui.datos.kpis.vehiculos ?? []).filter((k) => k.activo).sort((a, b) => a.orden - b.orden);
    }
    return KPIS_POR_DEFECTO;
  }, [ui]);

  const valores: Record<ClaveAuto, number> = { kpiCumple: s.cumple, kpiProceso: s.proceso, kpiNoCumple: s.nocumple };

  const verde = useRef<HTMLDivElement>(null);
  const ambar = useRef<HTMLDivElement>(null);
  const rojo = useRef<HTMLDivElement>(null);
  useAncho(verde, s.proporcion.cumple);
  useAncho(ambar, s.proporcion.proceso);
  useAncho(rojo, s.proporcion.nocumple);

  return (
    <div className="semaphore-grid" aria-busy={estado === 'cargando'}>
      <div>
        <ul className="semaphore-kpis">
          {kpis.map((k) => {
            const auto = k.modoValor === 'auto' && esClaveAuto(k.autoKey) ? k.autoKey : null;
            const valor = auto ? valores[auto] : k.valor;
            // Los textos del panel están en español: en otros idiomas, los KPI automáticos usan el catálogo.
            const titulo = auto && (idioma !== 'es' || !k.titulo) ? t(`kpi.${MENSAJE[auto]}`) : k.titulo;
            const descripcion = auto && idioma !== 'es' ? '' : k.descripcion;
            return (
              <li key={`${k.id}-${k.clave}`} className="semaphore-kpi">
                {k.icono ? <div className="kpi-icono"><i className={sanitizeIconClass(k.icono)} aria-hidden="true" /></div> : null}
                <div className={`num ${auto ? COLOR[auto] : 'blue'}`}>{valor}{k.sufijo}</div>
                <div className="label">{titulo}</div>
                {descripcion ? <div className="kpi-descripcion">{descripcion}</div> : null}
              </li>
            );
          })}
        </ul>
        <div className="semaforo-leyenda-detalle">
          <p><span aria-hidden="true">🟢 </span>{t.rich('leyendaCumple', { b: (c) => <strong>{c}</strong> })}</p>
          <p><span aria-hidden="true">🟡 </span>{t.rich('leyendaProceso', { b: (c) => <strong>{c}</strong> })}</p>
          <p><span aria-hidden="true">🔴 </span>{t.rich('leyendaNoCumple', { b: (c) => <strong>{c}</strong> })}</p>
        </div>
      </div>
      <div className="semaphore-bar">
        <div className="bar-track" role="img" aria-label={t('barra', { cumple: s.cumple, proceso: s.proceso, nocumple: s.nocumple })}>
          <div className="segment green" ref={verde} />
          <div className="segment amber" ref={ambar} />
          <div className="segment red" ref={rojo} />
        </div>
        <div className="semaforo-global">
          <span className="global-pct">{dosDecimales(s.porcentajeGeneral)}%</span>
          <span className="semaforo-global-texto">{t('general')}</span>
        </div>
        <div className="semaphore-legend">
          <span><span className="dot green" aria-hidden="true" /> {t('kpi.cumple')}</span>
          <span className="comp-capsule-proceso"><i className="fas fa-clock" aria-hidden="true" /> {t('kpi.proceso')}</span>
          <span><span className="dot red" aria-hidden="true" /> {t('kpi.nocumple')}</span>
        </div>
      </div>
    </div>
  );
}
