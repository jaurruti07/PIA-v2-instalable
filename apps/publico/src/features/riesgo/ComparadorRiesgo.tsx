'use client';
// "Nivel de cumplimiento por institución": filtros, tipo de gráfica, selección de 1 a 3 años
// (se aplica con "Actualizar") y paginación de la gráfica (10, 6 o 4 instituciones según el ancho).
// Al cambiar el año del encabezado se vuelve a la selección inicial (año actual + 2025).
import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  alternarAnioComparacion, aniosComparacionIniciales, aniosRiesgo, datosComparacion, distribucionRiesgo, FILTROS_RIESGO_VACIOS,
  institucionesDeTodosLosAnios, nombresRiesgo, paginar, sectoresRiesgo, siglasVisibles, type FiltrosRiesgo
} from '@pia/datos';
import { Paginacion } from './CatalogoRiesgo';
import { useRiesgo } from './ContextoRiesgo';
import { GraficaComparacion, TIPOS_GRAFICA, type TipoGrafica } from './GraficaComparacion';

const ESTADOS = ['cumple', 'parcial', 'no_cumple'] as const;
const ICONO_ESTADO = { cumple: '🟢', parcial: '🟡', no_cumple: '🔴' } as const;

/** Instituciones por página de la gráfica según el ancho de la ventana (como el sitio heredado). */
function usePorPagina(): number {
  const [n, setN] = useState(10);
  useEffect(() => {
    const angosta = window.matchMedia('(max-width: 479.98px)');
    const media = window.matchMedia('(max-width: 767.98px)');
    const medir = () => setN(angosta.matches ? 4 : media.matches ? 6 : 10);
    medir();
    angosta.addEventListener('change', medir);
    media.addEventListener('change', medir);
    return () => { angosta.removeEventListener('change', medir); media.removeEventListener('change', medir); };
  }, []);
  return n;
}

export function ComparadorRiesgo() {
  const t = useTranslations('riesgo');
  const { estado, datos, anio } = useRiesgo();
  const porPagina = usePorPagina();
  const [filtros, setFiltros] = useState<FiltrosRiesgo>(FILTROS_RIESGO_VACIOS);
  const [tipo, setTipo] = useState<TipoGrafica>('horizontalBar');
  const [pagina, setPagina] = useState(1);
  // Selección de años (pendiente y aplicada), válida mientras el encabezado siga en el mismo año.
  const iniciales = useMemo(() => aniosComparacionIniciales(datos, anio), [datos, anio]);
  const [seleccion, setSeleccion] = useState<{ base: string; pendientes: string[]; aplicados: string[] } | null>(null);
  const vigente = seleccion && seleccion.base === anio ? seleccion : { base: anio, pendientes: iniciales, aplicados: iniciales };

  const todas = useMemo(() => institucionesDeTodosLosAnios(datos), [datos]);
  const sectores = useMemo(() => sectoresRiesgo(todas), [todas]);
  const nombres = useMemo(() => nombresRiesgo(todas, filtros.sector), [todas, filtros.sector]);
  const siglasPorNombre = useMemo(() => new Map(todas.map((i) => [i.nombre, siglasVisibles(i)])), [todas]);
  const comparacion = useMemo(() => datosComparacion(datos, vigente.aplicados, filtros), [datos, vigente.aplicados, filtros]);
  const distribucion = useMemo(() => distribucionRiesgo(datos, vigente.aplicados[0] ?? anio, filtros), [datos, vigente.aplicados, anio, filtros]);
  const vista = paginar(comparacion.instituciones, pagina, porPagina);

  if (estado !== 'listo') return <div className="chart-container" aria-busy={estado === 'cargando'} />;

  const cambiar = <K extends keyof FiltrosRiesgo>(clave: K, valor: FiltrosRiesgo[K]) => {
    setFiltros((f) => ({ ...f, [clave]: valor, ...(clave === 'sector' ? { institucion: '' } : {}) }));
    setPagina(1);
  };

  return (
    <>
      <div className="comparator-panel">
        <div className="graph-filters">
          <input type="search" aria-label={t('grafica.buscarEtiqueta')} placeholder={`🔎 ${t('grafica.buscar')}`} value={filtros.texto} onChange={(e) => cambiar('texto', e.target.value)} />
          <select aria-label={t('grafica.sector')} value={filtros.sector} onChange={(e) => cambiar('sector', e.target.value)}>
            <option value="">{t('grafica.sectorTodos')}</option>
            {sectores.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select aria-label={t('grafica.institucion')} value={filtros.institucion} onChange={(e) => cambiar('institucion', e.target.value)}>
            <option value="">{t('grafica.institucionTodas')}</option>
            {nombres.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <select aria-label={t('grafica.estado')} value={filtros.estado} onChange={(e) => cambiar('estado', e.target.value as FiltrosRiesgo['estado'])}>
            <option value="">{t('grafica.estadoTodos')}</option>
            {ESTADOS.map((e) => <option key={e} value={e}>{`${ICONO_ESTADO[e]} ${t(`estados.${e}`)}`}</option>)}
          </select>
          <div className="chart-type-selector">
            <label htmlFor="riesgo-tipo-grafica"><i className="fas fa-chart-simple" aria-hidden="true" /> {t('grafica.tipo')}</label>
            <select id="riesgo-tipo-grafica" value={tipo} onChange={(e) => { setTipo(e.target.value as TipoGrafica); setPagina(1); }}>
              {TIPOS_GRAFICA.map((g) => <option key={g} value={g}>{t(`grafica.tipos.${g}`)}</option>)}
            </select>
          </div>
        </div>
        <div className="year-controls">
          <span className="year-controls-label" id="riesgo-comparar"><i className="fas fa-chart-line" aria-hidden="true" /> {t('grafica.comparar')}</span>
          <div className="year-comparison-group" role="group" aria-labelledby="riesgo-comparar">
            {aniosRiesgo(datos).map((a) => {
              const activo = vigente.pendientes.includes(a);
              return (
                <button
                  key={a}
                  type="button"
                  className={`year-compare-btn${activo ? ' active' : ''}`}
                  aria-pressed={activo}
                  onClick={() => setSeleccion({ ...vigente, pendientes: alternarAnioComparacion(vigente.pendientes, a) })}
                >
                  {a}
                </button>
              );
            })}
          </div>
          <button type="button" className="btn-compare" onClick={() => { setSeleccion({ ...vigente, aplicados: vigente.pendientes }); setPagina(1); }}>
            <i className="fas fa-chart-simple" aria-hidden="true" /> {t('grafica.actualizar')}
          </button>
        </div>
      </div>

      <div className="chart-container">
        <GraficaComparacion
          tipo={tipo}
          anios={vigente.aplicados}
          instituciones={vista.filas}
          valores={comparacion.valores}
          etiquetaCorta={(n) => siglasPorNombre.get(n) || n}
          distribucion={distribucion}
          compacta={porPagina < 10}
        />
      </div>

      {tipo !== 'pie' && vista.totalPaginas > 1 ? (
        <Paginacion pagina={vista.pagina} total={vista.totalPaginas} onPagina={setPagina} etiqueta={t('grafica.paginacion')} clase="graph-pagination" claseBoton="graph-page-btn" />
      ) : null}
    </>
  );
}
