'use client';
// Tablero de cumplimiento del protocolo CNC (solo si `canales_settings.showDashboardCnc`). En el
// sitio heredado usaba Chart.js; aquí el donut y las barras son SVG sin bibliotecas, con un texto
// equivalente para lectores de pantalla. Contraído por defecto, como el original.
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { filtrarTablaProtocolo, resumenProtocolo, type CanalInstitucion, type FiltroProtocolo } from '@pia/datos';
import { useTextosEditables } from '@/lib/useTextosEditables';
import { useCanales } from './useCanales';

const VERDE = '#22C55E';
const AMBAR = '#F5A623';

function Donut({ con, total }: { con: number; total: number }) {
  const r = 60;
  const c = 2 * Math.PI * r;
  const parte = total ? (con / total) * c : 0;
  return (
    <svg viewBox="0 0 160 160" className="cnc-donut" aria-hidden="true" focusable="false">
      <circle cx="80" cy="80" r={r} fill="none" stroke={AMBAR} strokeWidth="26" />
      <circle cx="80" cy="80" r={r} fill="none" stroke={VERDE} strokeWidth="26" strokeDasharray={`${parte} ${c - parte}`} transform="rotate(-90 80 80)" />
      <text x="80" y="88" textAnchor="middle" className="cnc-donut-texto">{total ? Math.round((con / total) * 100) : 0}%</text>
    </svg>
  );
}

function Barras({ sectores }: { sectores: { sector: string; porcentaje: number }[] }) {
  const alto = 30;
  return (
    <svg viewBox={`0 0 320 ${sectores.length * alto + 10}`} className="cnc-barras" aria-hidden="true" focusable="false">
      {sectores.map((s, n) => (
        <g key={s.sector} transform={`translate(0 ${n * alto + 5})`}>
          <text x="0" y="15" className="cnc-barra-etiqueta">{s.sector}</text>
          <rect x="150" y="3" width="130" height="16" rx="4" className="cnc-barra-fondo" />
          <rect x="150" y="3" width={(130 * s.porcentaje) / 100} height="16" rx="4" fill={VERDE} />
          <text x="286" y="15" className="cnc-barra-valor">{s.porcentaje}%</text>
        </g>
      ))}
    </svg>
  );
}

export function TableroCnc({ instituciones }: { instituciones: readonly CanalInstitucion[] }) {
  const t = useTranslations('canales.tablero');
  const ted = useTranslations('canales.editables') as unknown as (clave: string) => string;
  const te = useTextosEditables(ted, { espacio: 'canales', prefijo: 'editables', paquete: 'texts_canales' });
  const [abierto, setAbierto] = useState(false);
  const [estado, setEstado] = useState<FiltroProtocolo>('todas');
  const [institucion, setInstitucion] = useState('');
  const idContenedor = useId();
  const barra = useRef<HTMLDivElement>(null);

  const r = useMemo(() => resumenProtocolo(instituciones), [instituciones]);
  const catalogo = useMemo(() => [...new Set(instituciones.map((i) => i.institucion).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')), [instituciones]);
  const filas = useMemo(() => filtrarTablaProtocolo(instituciones, estado, institucion), [instituciones, estado, institucion]);

  // Ancho de la barra de progreso por CSSOM (la CSP no permite atributos style=).
  useLayoutEffect(() => { if (barra.current) barra.current.style.width = `${r.porcentaje}%`; }, [r.porcentaje, abierto]);

  const pills: [FiltroProtocolo, string, string][] = [['todas', t('todas'), ''], ['emitido', t('emitido'), 'fa-check-circle icono-verde'], ['proceso', t('proceso'), 'fa-clock icono-ambar']];

  return (
    <section className="section" id="dashboardStats" aria-labelledby="cnc-tablero-titulo">
      <div className="container">
        <div className="section-header">
          <div className="section-tag"><i className="fas fa-chart-pie" aria-hidden="true" /> <span>{te('dashboard.tag')}</span></div>
          <h2 className="section-title" id="cnc-tablero-titulo">{te('dashboard.title')}</h2>
          <p className="section-sub">{te('dashboard.sub')}</p>
        </div>
        <div className="dashboard-toggle-banner">
          <button type="button" className="btn-toggle-dash" aria-expanded={abierto} aria-controls={idContenedor} onClick={() => setAbierto(!abierto)}>
            <i className={`fas ${abierto ? 'fa-eye-slash icono-ambar' : 'fa-chart-line icono-cian'}`} aria-hidden="true" />
            <span>{abierto ? t('ocultar') : t('mostrar')}</span>
            <i className={`fas ${abierto ? 'fa-chevron-up' : 'fa-chevron-down'}`} aria-hidden="true" />
          </button>
          <div className="dashboard-toggle-subtext"><i className="fas fa-info-circle" aria-hidden="true" /> <span>{te('dashboard.toggle_hint')}</span></div>
        </div>
        <div className="dashboard-container" id={idContenedor} hidden={!abierto}>
          <ul className="kpi-grid">
            <li className="kpi-card success">
              <div className="kpi-card-head"><span className="kpi-label">{t('adopcion')}</span><div className="kpi-icon" aria-hidden="true"><i className="fas fa-file-signature" /></div></div>
              <div className="kpi-value">{r.porcentaje}%</div>
              <div className="kpi-subtext"><i className="fas fa-check-circle icono-verde" aria-hidden="true" /> {t('adopcionTexto', { con: r.conProtocolo, total: r.total })}</div>
              <div className="kpi-progress-bar"><div className="kpi-progress-fill" ref={barra} /></div>
            </li>
            <li className="kpi-card blue">
              <div className="kpi-card-head"><span className="kpi-label">{t('registradas')}</span><div className="kpi-icon" aria-hidden="true"><i className="fas fa-building" /></div></div>
              <div className="kpi-value">{r.total}</div>
              <div className="kpi-subtext"><i className="fas fa-layer-group" aria-hidden="true" /> {t('organismo')}</div>
            </li>
            <li className="kpi-card amber">
              <div className="kpi-card-head"><span className="kpi-label">{t('canalesHabilitados')}</span><div className="kpi-icon" aria-hidden="true"><i className="fas fa-headset" /></div></div>
              <div className="kpi-value">{r.totalCanales}</div>
              <div className="kpi-subtext"><i className="fas fa-phone-alt" aria-hidden="true" /> {t('canalesTipos')}</div>
            </li>
            <li className="kpi-card">
              <div className="kpi-card-head"><span className="kpi-label">{t('cobertura')}</span><div className="kpi-icon" aria-hidden="true"><i className="fas fa-globe" /></div></div>
              <div className="kpi-value">100%</div>
              <div className="kpi-subtext"><i className="fas fa-shield-alt icono-cian" aria-hidden="true" /> {t('coberturaTexto')}</div>
            </li>
          </ul>

          <div className="charts-row-grid">
            <figure className="chart-card">
              <figcaption>
                <div className="chart-card-title"><i className="fas fa-chart-pie icono-cian" aria-hidden="true" /> {t('donutTitulo')}</div>
                <div className="chart-card-sub">{t('donutSub')}</div>
              </figcaption>
              <div className="chart-wrapper-inner">
                <Donut con={r.conProtocolo} total={r.total} />
                <ul className="cnc-leyenda">
                  <li><span className="cnc-muestra verde" aria-hidden="true" /> {t('emitido')}: {r.conProtocolo}</li>
                  <li><span className="cnc-muestra ambar" aria-hidden="true" /> {t('proceso')}: {r.total - r.conProtocolo}</li>
                </ul>
              </div>
              <p className="sr-only">{t('donutDescripcion', { emitido: t('emitido'), con: r.conProtocolo, porcentaje: r.porcentaje, proceso: t('proceso'), sin: r.total - r.conProtocolo })}</p>
            </figure>
            <figure className="chart-card">
              <figcaption>
                <div className="chart-card-title"><i className="fas fa-chart-bar icono-azul" aria-hidden="true" /> {t('barrasTitulo')}</div>
                <div className="chart-card-sub">{t('barrasSub')}</div>
              </figcaption>
              <div className="chart-wrapper-inner"><Barras sectores={r.porSector} /></div>
              <ul className="sr-only">
                {r.porSector.map((s) => <li key={s.sector}>{t('barraSector', { sector: s.sector, porcentaje: s.porcentaje, con: s.conProtocolo, total: s.total })}</li>)}
              </ul>
            </figure>
          </div>

          <div className="table-cnc-wrap">
            <div className="cnc-table-controls">
              <div>
                <h3 className="cnc-table-titulo">{te('dashboard.table_title')}</h3>
                <p className="cnc-table-sub">{te('dashboard.table_sub')}</p>
              </div>
              <div className="cnc-table-filtros">
                <div className="cnc-table-search">
                  <i className="fas fa-building" aria-hidden="true" />
                  <select aria-label={t('catalogo')} value={institucion} onChange={(e) => setInstitucion(e.target.value)}>
                    <option value="">{t('todasCatalogo', { total: catalogo.length })}</option>
                    {catalogo.map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <div className="cnc-filter-pills" role="group" aria-label={t('filtroEstado')}>
                  {pills.map(([v, texto, icono]) => (
                    <button key={v} type="button" className={`cnc-filter-pill${estado === v ? ' active' : ''}`} aria-pressed={estado === v} onClick={() => setEstado(v)}>
                      {icono ? <><i className={`fas ${icono}`} aria-hidden="true" /> </> : null}{texto}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="cnc-table-scroll-container">
              <table className="cnc-table">
                <thead>
                  <tr>
                    <th scope="col">{t('colInstitucion')}</th>
                    <th scope="col">{t('colTipo')}</th>
                    <th scope="col" className="centrado">{t('colCanales')}</th>
                    <th scope="col" className="centrado">{t('colEstado')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.length === 0 ? (
                    <tr><td colSpan={4} className="cnc-tabla-vacia">{t('sinResultados')}</td></tr>
                  ) : filas.map((i) => (
                    <tr key={i.id}>
                      <td><strong className="cnc-tabla-nombre">{i.institucion}</strong></td>
                      <td className="cnc-tabla-tipo">{i.tipo || t('otrasDependencias')}</td>
                      <td className="centrado"><span className="cnc-tabla-canales">{i.canales || 1}</span></td>
                      <td className="centrado">
                        {i.protocolo
                          ? <span className="badge-prot-yes"><i className="fas fa-check-circle" aria-hidden="true" /> {t('emitido')}</span>
                          : <span className="badge-prot-no"><i className="fas fa-clock" aria-hidden="true" /> {t('proceso')}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Sección del tablero en su lugar de la página: solo aparece si el panel la activa. */
export function SeccionTableroCnc() {
  const { estado, instituciones, ajustes } = useCanales();
  if (!ajustes.showDashboardCnc || estado !== 'listo') return null;
  return <TableroCnc instituciones={instituciones} />;
}
