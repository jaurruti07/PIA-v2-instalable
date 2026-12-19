'use client';
// Catálogo de instituciones: búsqueda, 6 filtros, orden por columnas, paginación de 10, exportación
// (PDF/Excel/CSV del resultado filtrado) y apertura de la ficha institucional.
import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  CRITERIOS_VEHICULARES, FILTROS_VACIOS, filasCatalogo, filtrarCatalogo, ordenarCatalogo, paginar,
  sectoresDelCatalogo, type ColumnaOrden, type FiltrosCatalogo, type InstitucionVehicular, type Orden
} from '@pia/datos';
import { useAvisos } from '@/components/Avisos';
import { dosDecimales } from '@/lib/formato';
// exportaciones.ts carga jsPDF / write-excel-file solo al exportar (import() interno).
import { ErrorExportacion, exportarCatalogo, type FormatoCatalogo } from './exportaciones';
import { FichaInstitucional } from './FichaInstitucional';
import { useCatalogo } from './useCatalogo';
import { useTextosExportar } from './textosExportar';

const TAMANO_PAGINA = 10;

export function Catalogo() {
  const t = useTranslations('vehiculos.catalogo');
  const tc = useTranslations('vehiculos.criterios');
  const avisar = useAvisos();
  const textosExportar = useTextosExportar();
  const { estado, instituciones } = useCatalogo();

  const [filtros, setFiltros] = useState<FiltrosCatalogo>(FILTROS_VACIOS);
  const [orden, setOrden] = useState<Orden>({ columna: 'nombre', direccion: 'asc' });
  const [pagina, setPagina] = useState(1);
  const [ficha, setFicha] = useState<InstitucionVehicular | null>(null);
  const [exportando, setExportando] = useState<FormatoCatalogo | null>(null);

  const filas = useMemo(() => filasCatalogo(instituciones), [instituciones]);
  const filtradas = useMemo(() => filtrarCatalogo(filas, filtros), [filas, filtros]);
  const ordenadas = useMemo(() => ordenarCatalogo(filtradas, orden), [filtradas, orden]);
  const vista = paginar(ordenadas, pagina, TAMANO_PAGINA);
  const sectores = useMemo(() => sectoresDelCatalogo(instituciones), [instituciones]);
  const nombres = useMemo(
    () => [...instituciones].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [instituciones]
  );

  const cambiar = <K extends keyof FiltrosCatalogo>(clave: K, valor: FiltrosCatalogo[K]) => {
    setFiltros((f) => ({ ...f, [clave]: valor }));
    setPagina(1);
  };

  const ordenarPor = (columna: ColumnaOrden) => {
    setOrden((o) => ({ columna, direccion: o.columna === columna && o.direccion === 'asc' ? 'desc' : 'asc' }));
  };

  const exportar = async (formato: FormatoCatalogo) => {
    if (exportando) return;
    setExportando(formato);
    try {
      await exportarCatalogo(formato, filtradas, textosExportar);
    } catch (e) {
      avisar(e instanceof ErrorExportacion ? e.message : t('exportarError'), 'error');
      if (!(e instanceof ErrorExportacion)) console.error(e);
    } finally {
      setExportando(null);
    }
  };

  // Celda de encabezado (función que devuelve JSX, no un componente: no se redefine un componente en cada render).
  const encabezado = (texto: string, icono: string, columna?: ColumnaOrden, claseIcono?: string) => {
    const activa = columna && orden.columna === columna;
    const ariaSort = activa ? (orden.direccion === 'asc' ? 'ascending' : 'descending') : undefined;
    const iconoFinal = <i className={`fas ${icono}${claseIcono ? ` ${claseIcono}` : ''}`} aria-hidden="true" />;
    return (
      <th key={texto} scope="col" aria-sort={ariaSort} className={columna === 'nombre' || columna === 'siglas' || columna === 'sector' ? undefined : 'centrado'}>
        {columna ? (
          <button type="button" className="th-ordenar" onClick={() => ordenarPor(columna)} aria-label={t('ordenar', { columna: texto })}>
            {texto} {activa ? <i className={`fas ${orden.direccion === 'asc' ? 'fa-sort-up' : 'fa-sort-down'}`} aria-hidden="true" /> : iconoFinal}
          </button>
        ) : <>{texto} {iconoFinal}</>}
      </th>
    );
  };

  return (
    <>
      <div className="catalog-controls">
        <div className="catalog-controls-top">
          <div className="filters-grid-7">
            <div className="input-with-clear">
              <i className="fas fa-search search-icon-left" aria-hidden="true" />
              <input
                type="search"
                className={filtros.texto ? 'has-value' : undefined}
                placeholder={t('buscar')}
                aria-label={t('buscarEtiqueta')}
                value={filtros.texto}
                onChange={(e) => cambiar('texto', e.target.value)}
              />
              {filtros.texto ? (
                <button type="button" className="clear-btn" aria-label={t('limpiarBusqueda')} onClick={() => cambiar('texto', '')}>
                  <i className="fas fa-times" aria-hidden="true" />
                </button>
              ) : null}
            </div>
            <select className={`custom-select-styled${filtros.sector ? ' has-value' : ''}`} aria-label={t('filtros.sector')} value={filtros.sector} onChange={(e) => cambiar('sector', e.target.value)}>
              <option value="">{t('filtros.sectorTodos')}</option>
              {sectores.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select className={`custom-select-styled${filtros.institucion ? ' has-value' : ''}`} aria-label={t('filtros.institucion')} value={filtros.institucion} onChange={(e) => cambiar('institucion', e.target.value)}>
              <option value="">{t('filtros.institucionTodas', { total: instituciones.length })}</option>
              {nombres.map((i) => <option key={i.id} value={i.nombre}>{i.nombre}{i.siglas ? ` (${i.siglas})` : ''}</option>)}
            </select>
            <select className={`custom-select-styled${filtros.registro ? ' has-value' : ''}`} aria-label={t('filtros.registro')} value={filtros.registro} onChange={(e) => cambiar('registro', e.target.value as FiltrosCatalogo['registro'])}>
              <option value="">{t('filtros.registroTodos')}</option>
              <option value="publicado">{t('filtros.registroPublicado')}</option>
              <option value="pendiente">{t('filtros.registroPendiente')}</option>
            </select>
            <select className={`custom-select-styled${filtros.documentos ? ' has-value' : ''}`} aria-label={t('filtros.documentos')} value={filtros.documentos} onChange={(e) => cambiar('documentos', e.target.value as FiltrosCatalogo['documentos'])}>
              <option value="">{t('filtros.documentosTodos')}</option>
              <option value="con_docs">{t('filtros.conDocumentos')}</option>
              <option value="sin_docs">{t('filtros.sinDocumentos')}</option>
            </select>
            <select className={`custom-select-styled${filtros.nivel ? ' has-value' : ''}`} aria-label={t('filtros.nivel')} value={filtros.nivel} onChange={(e) => cambiar('nivel', e.target.value as FiltrosCatalogo['nivel'])}>
              <option value="">{t('filtros.nivelTodos')}</option>
              <option value="cumple">{t('filtros.nivelCumple')}</option>
              <option value="proceso">{t('filtros.nivelProceso')}</option>
              <option value="nocumple">{t('filtros.nivelNoCumple')}</option>
            </select>
            <select className={`custom-select-styled${filtros.criterio ? ' has-value' : ''}`} aria-label={t('filtros.criterio')} value={filtros.criterio} onChange={(e) => cambiar('criterio', e.target.value as FiltrosCatalogo['criterio'])}>
              <option value="">{t('filtros.criterioTodos')}</option>
              {CRITERIOS_VEHICULARES.map((c, i) => <option key={c} value={c}>{`${i + 1}. ${tc(`${c}.titulo`)}`}</option>)}
            </select>
          </div>
          <div className="catalogo-barra">
            <div>
              <span className="counter-lbl" role="status" aria-live="polite">
                {estado === 'cargando' ? t('cargando') : t('contador', { visibles: filtradas.length, total: filas.length })}
              </span>
              <button type="button" className="btn-clear-filters" onClick={() => { setFiltros(FILTROS_VACIOS); setPagina(1); }}>
                <i className="fas fa-undo-alt" aria-hidden="true" /> {t('limpiarFiltros')}
              </button>
            </div>
            <div className="catalogo-exportar">
              {(['pdf', 'excel', 'csv'] as const).map((f) => (
                <button key={f} type="button" className="btn-sm outline" disabled={exportando !== null} aria-busy={exportando === f} onClick={() => void exportar(f)}>
                  <i className={`fas ${exportando === f ? 'fa-spinner fa-spin' : f === 'pdf' ? 'fa-file-pdf' : f === 'excel' ? 'fa-file-excel' : 'fa-file-csv'}`} aria-hidden="true" />{' '}
                  {t(`exportar.${f}`)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {estado === 'error' ? <p className="catalogo-error" role="alert">{t('errorCarga')}</p> : null}

      <div className="table-wrap">
        <table>
          <caption className="sr-only">{t('tabla')}</caption>
          <thead>
            <tr>
              {encabezado(t('columnas.institucion'), 'fa-sort', 'nombre')}
              {encabezado(t('columnas.siglas'), 'fa-sort', 'siglas')}
              {encabezado(t('columnas.sector'), 'fa-sort', 'sector')}
              {encabezado(t('columnas.cumplidos'), 'fa-check-circle', 'cumplidos', 'icono-verde')}
              {encabezado(t('columnas.pendientes'), 'fa-clock', undefined, 'icono-ambar')}
              {encabezado(t('columnas.vehiculos'), 'fa-car-side', 'total')}
              {encabezado(t('columnas.porcentaje'), 'fa-chart-pie')}
              {encabezado(t('columnas.ficha'), 'fa-id-card')}
            </tr>
          </thead>
          <tbody>
            {vista.filas.length === 0 && estado !== 'cargando' ? (
              <tr>
                <td colSpan={8} className="catalogo-vacio">
                  <i className="fas fa-search" aria-hidden="true" />
                  {t('sinResultados')}
                </td>
              </tr>
            ) : vista.filas.map((f) => (
              <tr key={f.institucion.id}>
                <td><strong>{f.nombre}</strong></td>
                <td><span className="badge badge-neutro">{f.siglas}</span></td>
                <td>{f.sector}</td>
                <td className="centrado"><span className={`badge badge-verde${f.cumplidos === 7 ? ' fuerte' : ''}`}>{f.cumplidos} / 7</span></td>
                <td className="centrado"><span className={`badge ${f.pendientes === 0 ? 'badge-verde fuerte' : 'badge-ambar'}`}>{f.pendientes} / 7</span></td>
                <td className="centrado negrita">{f.total}</td>
                <td className="centrado">
                  {f.nivel === 'cumple' ? <span className="badge badge-verde fuerte"><i className="fas fa-check-circle" aria-hidden="true" /> {t('estadoFila.cumple')}</span>
                    : f.nivel === 'proceso' ? <span className="badge badge-ambar"><i className="fas fa-clock" aria-hidden="true" /> {t('estadoFila.proceso', { porcentaje: dosDecimales(f.porcentaje) })}</span>
                    : <span className="badge badge-rojo"><i className="fas fa-times-circle" aria-hidden="true" /> {t('estadoFila.nocumple')}</span>}
                </td>
                <td className="centrado">
                  <button type="button" className="btn-sm primary btn-ficha" aria-label={t('verFichaDe', { institucion: f.nombre })} onClick={() => setFicha(f.institucion)}>
                    <i className="fas fa-id-card" aria-hidden="true" /> {t('verFicha')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {vista.totalPaginas > 1 ? (
        <nav className="pagination-wrap" aria-label={t('paginacion')}>
          {Array.from({ length: vista.totalPaginas }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              className={n === vista.pagina ? 'active' : undefined}
              aria-current={n === vista.pagina ? 'page' : undefined}
              onClick={() => setPagina(n)}
            >
              {n}
            </button>
          ))}
        </nav>
      ) : null}

      <FichaInstitucional institucion={ficha} onCerrar={() => setFicha(null)} />
    </>
  );
}
