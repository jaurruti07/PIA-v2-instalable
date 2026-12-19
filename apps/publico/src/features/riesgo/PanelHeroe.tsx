'use client';
// Panel del encabezado: semáforo de cumplimiento del año, barras resumen y botones de año.
// Un año sin datos no se puede elegir: muestra un aviso con su estado de recolección.
import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { aniosSelector, estadoRecoleccion, resumenRiesgo, tieneDatos, type EstadoRecoleccion } from '@pia/datos';
import { Dialogo } from '@/components/Dialogo';
import { TextoEditable } from '@/components/TextoEditable';
import { useRiesgo } from './ContextoRiesgo';

const ICONO_RECOLECCION: Record<EstadoRecoleccion, string> = { completado: '✅', en_proceso: '⏳', no_iniciado: '🕐' };

function E({ clave }: { clave: string }) {
  return <TextoEditable espacio="riesgo" paquete="texts_riesgo" clave={clave} />;
}

export function PanelHeroe() {
  const t = useTranslations('riesgo');
  const { estado, datos, anio, elegirAnio, instituciones } = useRiesgo();
  const [alerta, setAlerta] = useState<EstadoRecoleccion | null>(null);
  const r = useMemo(() => resumenRiesgo(instituciones), [instituciones]);
  const listo = estado === 'listo';
  const num = (n: number) => (listo ? n : '—');

  const celdas = [
    { clase: 'verde', valor: r.cumple, clave: 'hero.sem_cumple' },
    { clase: 'amarillo', valor: r.parcial, clave: 'hero.sem_parcial' },
    { clase: 'naranja', valor: r.enProceso, clave: 'hero.sem_proceso' },
    { clase: 'rojo', valor: r.total, clave: 'hero.sem_total' }
  ];

  return (
    <div className="hero-panel">
      <h2 className="hero-panel-title"><i className="fas fa-traffic-light" aria-hidden="true" /> <E clave="hero.panel_title" /></h2>
      <ul className="semaforo-grid" aria-busy={!listo}>
        {celdas.map((c) => (
          <li key={c.clase} className={`sem-cell ${c.clase}`}>
            <div className="sem-dot" aria-hidden="true" />
            <div className="sem-num">{num(c.valor)}</div>
            <div className="sem-lbl"><E clave={c.clave} /></div>
          </li>
        ))}
      </ul>
      <div className="mini-bar">
        <div className="mini-bar-icon" aria-hidden="true"><i className="fas fa-star" /></div>
        <div className="mini-bar-text"><E clave="hero.bar_buenas" /></div>
        <div className="mini-bar-val">{listo ? t('heroe.instituciones', { total: r.buenasPracticas }) : '—'}</div>
      </div>
      <div className="mini-bar">
        <div className="mini-bar-icon" aria-hidden="true"><i className="fas fa-check-circle" /></div>
        <div className="mini-bar-text"><E clave="hero.bar_avanzado" /></div>
        <div className="mini-bar-val">{listo ? t('heroe.instituciones', { total: r.avanzado }) : '—'}</div>
      </div>
      {listo ? (
        <div className="year-buttons" role="group" aria-label={t('heroe.anios')}>
          {aniosSelector(datos).map((a) => {
            const conDatos = tieneDatos(datos, a);
            const est = estadoRecoleccion(datos, a);
            return (
              <button
                key={a}
                type="button"
                className={`year-btn${conDatos ? '' : ' disabled'}${a === anio ? ' active' : ''}`}
                aria-pressed={a === anio}
                aria-disabled={!conDatos || undefined}
                title={conDatos ? t('heroe.verAnio', { anio: a, estado: t(`recoleccion.${est}`) }) : t(`recoleccion.${est}`)}
                onClick={() => (conDatos ? elegirAnio(a) : setAlerta(est))}
              >
                {a}
              </button>
            );
          })}
        </div>
      ) : null}
      <div className="hero-update"><E clave="hero.update_note" /></div>

      <Dialogo abierto={alerta !== null} onCerrar={() => setAlerta(null)} tituloId="riesgo-alerta-titulo" className="modal-alerta-content">
        {alerta ? (
          <>
            <span className="modal-alerta-icon" aria-hidden="true">{ICONO_RECOLECCION[alerta]}</span>
            <h3 className="modal-alerta-title" id="riesgo-alerta-titulo">{t(`recoleccion.alerta.${alerta}.titulo`)}</h3>
            <p className="modal-alerta-sub">{t(`recoleccion.alerta.${alerta}.texto`)}</p>
            <button type="button" className="modal-alerta-btn" onClick={() => setAlerta(null)}>{t('recoleccion.alerta.entendido')}</button>
          </>
        ) : null}
      </Dialogo>
    </div>
  );
}
