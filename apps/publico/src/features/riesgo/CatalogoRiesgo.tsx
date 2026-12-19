'use client';
// Catálogo de instituciones por año: filtros (búsqueda, sector, institución en cascada, estado,
// favoritas), tabla paginada de 10, exportación a Excel / PDF y ficha de cada institución.
// El año del catálogo sigue al del encabezado, pero se puede cambiar aparte; al cambiar de año se
// limpian los filtros (como en el sitio heredado).
import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  aniosRiesgo, filtrarRiesgo, FILTROS_RIESGO_VACIOS, nombresRiesgo, paginar, sectoresRiesgo, siglasVisibles,
  type FiltrosRiesgo, type InstitucionRiesgo
} from '@pia/datos';
import { useAvisos } from '@/components/Avisos';
import { ErrorExportacion, type Traductor } from '@/lib/exportar/documentos';
import { useRiesgo } from './ContextoRiesgo';
import { exportarCatalogoExcel, exportarCatalogoPdf } from './exportaciones';
import { FichaInstitucion } from './FichaInstitucion';
import { InsigniaCgc, InsigniaEstado, TextoNivel } from './Insignias';

const POR_PAGINA = 10;
const ESTADOS = ['cumple', 'parcial', 'no_cumple'] as const;
const ICONO_ESTADO = { cumple: '🟢', parcial: '🟡', no_cumple: '🔴' } as const;

export function CatalogoRiesgo() {
  const { estado, datos, anio: anioEncabezado } = useRiesgo();
  const t = useTranslations('riesgo.catalogo');
  // Año elegido en el catálogo, válido mientras el encabezado siga en el mismo año.
  const [propio, setPropio] = useState<{ base: string; anio: string } | null>(null);
  const anio = propio && propio.base === anioEncabezado ? propio.anio : anioEncabezado;

  if (estado === 'cargando') return <p className="method-note" role="status">{t('cargando')}</p>;
  if (estado === 'error') return <p className="method-note" role="alert">{t('error')}</p>;
  return (
    <TablaCatalogo
      key={anio}
      anio={anio}
      anios={aniosRiesgo(datos)}
      instituciones={datos.years[anio]?.instituciones ?? []}
      onAnio={(a) => setPropio({ base: anioEncabezado, anio: a })}
    />
  );
}

interface PropsTabla {
  anio: string;
  anios: readonly string[];
  instituciones: readonly InstitucionRiesgo[];
  onAnio: (anio: string) => void;
}

function TablaCatalogo({ anio, anios, instituciones, onAnio }: PropsTabla) {
  const t = useTranslations('riesgo');
  const idioma = useLocale();
  const avisar = useAvisos();
  const { favoritas } = useRiesgo();
  const [filtros, setFiltros] = useState<FiltrosRiesgo>(FILTROS_RIESGO_VACIOS);
  const [soloFavoritas, setSoloFavoritas] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [ficha, setFicha] = useState<InstitucionRiesgo | null>(null);
  const [exportando, setExportando] = useState<'pdf' | 'excel' | null>(null);
  const tr: Traductor = (clave, valores) => t(clave as Parameters<typeof t>[0], valores);

  const sectores = useMemo(() => sectoresRiesgo(instituciones), [instituciones]);
  const nombres = useMemo(() => nombresRiesgo(instituciones, filtros.sector), [instituciones, filtros.sector]);
  const filtradas = useMemo(
    () => filtrarRiesgo(instituciones, filtros, soloFavoritas ? favoritas : null),
    [instituciones, filtros, soloFavoritas, favoritas]
  );
  const vista = paginar(filtradas, pagina, POR_PAGINA);

  const cambiar = <K extends keyof FiltrosRiesgo>(clave: K, valor: FiltrosRiesgo[K]) => {
    setFiltros((f) => ({ ...f, [clave]: valor, ...(clave === 'sector' ? { institucion: '' } : {}) }));
    setPagina(1);
  };
  const limpiar = () => { setFiltros(FILTROS_RIESGO_VACIOS); setSoloFavoritas(false); setPagina(1); };

  const exportar = async (formato: 'pdf' | 'excel') => {
    if (exportando) return;
    setExportando(formato);
    try {
      if (formato === 'excel') await exportarCatalogoExcel(filtradas, anio, tr);
      else {
        await exportarCatalogoPdf(filtradas, anio, {
          sector: filtros.sector || t('exportar.pdf.todosSectores'),
          estado: filtros.estado ? t(`estados.${filtros.estado}`) : t('exportar.pdf.todosEstados'),
          busqueda: filtros.texto.trim() ? `"${filtros.texto.trim()}"` : t('exportar.pdf.sinFiltro')
        }, tr, idioma);
      }
    } catch (e) {
      avisar(e instanceof ErrorExportacion ? e.message : t('exportar.error'), 'error');
      if (!(e instanceof ErrorExportacion)) console.error(e);
    } finally {
      setExportando(null);
    }
  };

  const columnas = ['institucion', 'estado', 'nivel', 'sector', 'buenas', 'cgc'] as const;
  const iconos = { institucion: 'fa-building', estado: 'fa-traffic-light', nivel: 'fa-layer-group', sector: 'fa-sitemap', buenas: 'fa-award', cgc: 'fa-clipboard-check' };

  return (
    <>
      <div className="filter-bar">
        <select className="filter-select" aria-label={t('catalogo.anio')} value={anio} onChange={(e) => onAnio(e.target.value)}>
          {anios.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <input
          type="search"
          aria-label={t('catalogo.buscarEtiqueta')}
          placeholder={`🔎 ${t('catalogo.buscar')}`}
          value={filtros.texto}
          onChange={(e) => cambiar('texto', e.target.value)}
        />
        <select aria-label={t('catalogo.sector')} value={filtros.sector} onChange={(e) => cambiar('sector', e.target.value)}>
          <option value="">{t('catalogo.sectorTodos')}</option>
          {sectores.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select aria-label={t('catalogo.institucion')} value={filtros.institucion} onChange={(e) => cambiar('institucion', e.target.value)}>
          <option value="">{t('catalogo.institucionTodas')}</option>
          {nombres.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <select aria-label={t('catalogo.estado')} value={filtros.estado} onChange={(e) => cambiar('estado', e.target.value as FiltrosRiesgo['estado'])}>
          <option value="">{t('catalogo.estadoTodos')}</option>
          {ESTADOS.map((e) => <option key={e} value={e}>{`${ICONO_ESTADO[e]} ${t(`estados.${e}`)}`}</option>)}
        </select>
        <select aria-label={t('catalogo.favoritas')} value={soloFavoritas ? 'fav' : ''} onChange={(e) => { setSoloFavoritas(e.target.value === 'fav'); setPagina(1); }}>
          <option value="">{t('catalogo.favoritasTodas')}</option>
          <option value="fav">{t('catalogo.favoritasSolo')}</option>
        </select>
        <button type="button" className="btn-clear" onClick={limpiar}><i className="fas fa-eraser" aria-hidden="true" /> {t('catalogo.limpiar')}</button>
        <button type="button" className="btn-excel" disabled={exportando !== null} aria-busy={exportando === 'excel'} onClick={() => void exportar('excel')}>
          <i className={`fas ${exportando === 'excel' ? 'fa-spinner fa-spin' : 'fa-file-excel'}`} aria-hidden="true" /> {t('catalogo.exportarExcel')}
        </button>
        <button type="button" className="btn-pdf" disabled={exportando !== null} aria-busy={exportando === 'pdf'} onClick={() => void exportar('pdf')}>
          <i className={`fas ${exportando === 'pdf' ? 'fa-spinner fa-spin' : 'fa-file-pdf'}`} aria-hidden="true" /> {t('catalogo.exportarPdf')}
        </button>
      </div>

      <p className="sr-only" role="status" aria-live="polite">{t('catalogo.contador', { visibles: filtradas.length, total: instituciones.length })}</p>

      <div className="table-wrapper">
        <table className="institution-table">
          <caption className="sr-only">{t('catalogo.tabla', { anio })}</caption>
          <thead>
            <tr>
              {columnas.map((c) => (
                <th key={c} scope="col" title={t(`catalogo.ayudaColumnas.${c}`)}><i className={`fas ${iconos[c]}`} aria-hidden="true" /> {t(`catalogo.columnas.${c}`)}</th>
              ))}
              <th scope="col" className="celda-centro"><i className="fas fa-ellipsis-h" aria-hidden="true" /> {t('catalogo.columnas.acciones')}</th>
            </tr>
          </thead>
          <tbody>
            {vista.filas.length === 0 ? (
              <tr><td colSpan={7}><div className="method-note">{t('catalogo.vacio')}</div></td></tr>
            ) : vista.filas.map((inst) => {
              const siglas = siglasVisibles(inst);
              return (
                <tr key={`${inst.id}-${inst.nombre}`}>
                  <td>
                    <strong>{inst.nombre}</strong>{siglas ? <span className="celda-siglas"> ({siglas})</span> : null}
                    {favoritas.has(inst.id) ? <span className="estrella-favorita" title={t('catalogo.favorita')}><i className="fas fa-star" aria-hidden="true" /><span className="sr-only">{t('catalogo.favorita')}</span></span> : null}
                  </td>
                  <td><InsigniaEstado inst={inst} /></td>
                  <td className="celda-nivel"><TextoNivel inst={inst} /></td>
                  <td className="celda-sector">{inst.sector}</td>
                  <td>
                    {inst.buenasPracticas
                      ? <span className="badge-practica practica-si"><i className="fas fa-check-circle" aria-hidden="true" />{t('catalogo.adoptada')}</span>
                      : <span className="badge-practica practica-no"><i className="fas fa-minus-circle" aria-hidden="true" />{t('catalogo.noAdoptada')}</span>}
                  </td>
                  <td><InsigniaCgc valor={inst.verificacionCGC} /></td>
                  <td className="celda-centro">
                    <button type="button" className="btn-view-icon" aria-label={t('catalogo.verDetalles', { nombre: inst.nombre })} title={t('catalogo.verDetalles', { nombre: inst.nombre })} onClick={() => setFicha(inst)}>
                      <i className="fas fa-eye" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {vista.filas.length > 0 ? (
        <Paginacion pagina={vista.pagina} total={vista.totalPaginas} onPagina={setPagina} etiqueta={t('catalogo.paginacion')} clase="pagination" claseBoton="page-btn" />
      ) : null}

      <FichaInstitucion institucion={ficha} anio={anio} onCerrar={() => setFicha(null)} />
    </>
  );
}

interface PropsPaginacion {
  pagina: number;
  total: number;
  onPagina: (n: number) => void;
  etiqueta: string;
  clase: string;
  claseBoton: string;
}

/** Paginación "← Anterior · 1 2 3 · Siguiente →" (catálogo y gráfica). */
export function Paginacion({ pagina, total, onPagina, etiqueta, clase, claseBoton }: PropsPaginacion) {
  const t = useTranslations('riesgo.catalogo');
  return (
    <nav className={clase} aria-label={etiqueta}>
      <button type="button" className={claseBoton} aria-label={t('anteriorEtiqueta')} disabled={pagina <= 1} onClick={() => onPagina(pagina - 1)}>{t('anterior')}</button>
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          className={`${claseBoton}${n === pagina ? ' active' : ''}`}
          aria-current={n === pagina ? 'page' : undefined}
          aria-label={t('pagina', { numero: n })}
          onClick={() => onPagina(n)}
        >
          {n}
        </button>
      ))}
      <button type="button" className={claseBoton} aria-label={t('siguienteEtiqueta')} disabled={pagina >= total} onClick={() => onPagina(pagina + 1)}>{t('siguiente')}</button>
    </nav>
  );
}
