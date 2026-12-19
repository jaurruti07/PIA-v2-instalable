'use client';
// Directorio de tableros: filtros en cascada (tipo -> institución -> unidad ejecutora), búsqueda
// libre (también por voz), chips de filtros activos, contadores, vista de tarjetas o lista,
// paginación de 12, tema claro/oscuro, exportación (PDF / Excel) y ficha de detalle.
import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  cambiarFiltroTableros, contarTableros, filtrarTableros, FILTROS_TABLEROS_VACIOS, opcionesInstitucion, opcionesUnidad,
  paginar, TIPOS_TABLERO, type FiltrosTableros, type Tablero
} from '@pia/datos';
import { useAvisos } from '@/components/Avisos';
import { TextoEditable } from '@/components/TextoEditable';
import { useAlmacenLocal } from '@/lib/useAlmacenLocal';
import { useBusquedaPorVoz } from '@/lib/useBusquedaPorVoz';
import { compartirTablero } from './compartir';
import { DetalleTablero } from './DetalleTablero';
import { ErrorExportacion, exportarListaExcel, exportarListaPdf, type Traductor } from './exportaciones';
import { TarjetaTablero } from './TarjetaTablero';
import { useTableros } from './useTableros';

const POR_PAGINA = 12;
/** Misma clave que el sitio heredado, para conservar la preferencia. */
const CLAVE_TEMA = 'dir_theme';

type Filtro = keyof FiltrosTableros;

export function DirectorioTableros() {
  const t = useTranslations('tableros');
  const idioma = useLocale();
  const avisar = useAvisos();
  const { estado, tableros } = useTableros();

  const [filtros, setFiltros] = useState<FiltrosTableros>(FILTROS_TABLEROS_VACIOS);
  const [pagina, setPagina] = useState(1);
  const [vista, setVista] = useState<'grid' | 'list'>('grid');
  const [detalle, setDetalle] = useState<Tablero | null>(null);
  const [exportando, setExportando] = useState<'pdf' | 'excel' | null>(null);
  const [tema, setTema] = useAlmacenLocal(CLAVE_TEMA, 'light');
  const oscuro = tema === 'dark';

  const filtrados = useMemo(() => filtrarTableros(tableros, filtros), [tableros, filtros]);
  const contadores = useMemo(() => contarTableros(filtrados), [filtrados]);
  const instituciones = useMemo(() => opcionesInstitucion(tableros, filtros.tipo), [tableros, filtros.tipo]);
  const unidades = useMemo(() => opcionesUnidad(tableros, filtros.tipo, filtros.institucion), [tableros, filtros.tipo, filtros.institucion]);
  const vistaPagina = paginar(filtrados, pagina, POR_PAGINA);

  const cambiar = <K extends Filtro>(clave: K, valor: FiltrosTableros[K]) => {
    setFiltros((f) => cambiarFiltroTableros(tableros, f, clave, valor));
    setPagina(1);
  };
  const restablecer = () => { setFiltros(FILTROS_TABLEROS_VACIOS); setPagina(1); };

  const voz = useBusquedaPorVoz({
    lang: idioma === 'en' ? 'en-US' : 'es-ES',
    onTexto: (texto) => { cambiar('texto', texto); avisar(t('filtros.vozResultado', { texto })); }
  });
  const alternarVoz = () => {
    if (!voz.escuchando) avisar(t('filtros.vozEscuchando'));
    voz.alternar();
  };
  // Error de la última escucha (salvo silencio), anunciado en la región de estado del filtro.
  const errorVoz = voz.error && voz.error !== 'no-speech' && voz.error !== 'aborted' ? t('filtros.vozError') : '';

  const tExportar: Traductor = (clave, valores) => t(`exportar.${clave}` as Parameters<typeof t>[0], valores);
  const tCompartir: Traductor = (clave, valores) => t(`compartir.${clave}` as Parameters<typeof t>[0], valores);

  const exportar = async (formato: 'pdf' | 'excel') => {
    if (exportando) return;
    setExportando(formato);
    try {
      if (formato === 'pdf') await exportarListaPdf(filtrados, tExportar, idioma);
      else { await exportarListaExcel(filtrados, tExportar); avisar(t('exportar.excelListo')); }
    } catch (e) {
      avisar(e instanceof ErrorExportacion ? e.message : t('exportar.error'), 'error');
      if (!(e instanceof ErrorExportacion)) console.error(e);
    } finally {
      setExportando(null);
    }
  };

  const compartir = async (tab: Tablero) => {
    try {
      if (await compartirTablero(tab, tCompartir) === 'copiado') avisar(t('compartir.copiado'));
    } catch {
      avisar(t('compartir.error'), 'error');
    }
  };

  const alternarTema = () => {
    const nuevo = oscuro ? 'light' : 'dark';
    setTema(nuevo);
    avisar(t('tema.aviso', { modo: nuevo === 'dark' ? 'oscuro' : 'claro' }));
  };

  // Chips de filtros activos (con botón para quitar cada uno).
  const chips: { clave: Filtro; icono: string; texto: string }[] = [];
  if (filtros.tipo) chips.push({ clave: 'tipo', icono: 'fa-layer-group', texto: t(`tipos.${filtros.tipo}`) });
  if (filtros.institucion) chips.push({ clave: 'institucion', icono: 'fa-building', texto: filtros.institucion });
  if (filtros.dependencia) chips.push({ clave: 'dependencia', icono: 'fa-sitemap', texto: filtros.dependencia });
  if (filtros.texto) chips.push({ clave: 'texto', icono: 'fa-search', texto: `"${filtros.texto}"` });

  const contadoresVisibles = [
    { icono: 'fa-building', valor: contadores.instituciones, etiqueta: t('contadores.instituciones') },
    { icono: 'fa-table', valor: contadores.tableros, etiqueta: t('contadores.tableros') },
    { icono: 'fa-university', valor: contadores.ministerios, etiqueta: t('contadores.ministerios') },
    { icono: 'fa-file-signature', valor: contadores.secretarias, etiqueta: t('contadores.secretarias') },
    { icono: 'fa-sitemap', valor: contadores.otras, etiqueta: t('contadores.otras') },
    { icono: 'fa-filter', valor: contadores.total, etiqueta: t('contadores.filtrados') }
  ];

  return (
    <section className={`section${oscuro ? ' theme-dark' : ''}`} id="directorio" aria-labelledby="tableros-titulo">
      <div className="section-header directorio-cabecera">
        <div>
          <div className="section-tag"><TextoEditable espacio="tableros" paquete="texts_tableros" clave="tableros.tag" /></div>
          <h2 id="tableros-titulo" className="section-title"><TextoEditable espacio="tableros" paquete="texts_tableros" clave="tableros.title" /></h2>
          <p className="directorio-aviso">
            <i className="fas fa-info-circle" aria-hidden="true" /> <TextoEditable espacio="tableros" paquete="texts_tableros" clave="tableros.disclaimer" />
          </p>
        </div>
        <div className="directorio-acciones">
          <div className="view-toggle" role="group" aria-label={t('vista.etiqueta')}>
            {(['grid', 'list'] as const).map((v) => (
              <button key={v} type="button" className={vista === v ? 'active' : undefined} aria-pressed={vista === v} onClick={() => { setVista(v); setPagina(1); }}>
                <i className={`fas ${v === 'grid' ? 'fa-th' : 'fa-list'}`} aria-hidden="true" /> {t(v === 'grid' ? 'vista.tarjetas' : 'vista.lista')}
              </button>
            ))}
          </div>
          <button type="button" className="btn-tema" aria-pressed={oscuro} onClick={alternarTema}>
            <i className="fas fa-palette" aria-hidden="true" /> {t('tema.cambiar')}
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-bar-header">
          <div className="filter-bar-title">
            <i className="fas fa-sliders-h icono-cian" aria-hidden="true" /> <TextoEditable espacio="tableros" paquete="texts_tableros" clave="tableros.filters_title" />
          </div>
          {chips.length > 0 ? (
            <div className="filter-active-count"><i className="fas fa-filter" aria-hidden="true" /> {t('filtros.activos', { total: chips.length })}</div>
          ) : null}
        </div>
        <div className="filter-grid">
          <div className="filter-group">
            <label className="filter-label" htmlFor="filtro-tipo"><i className="fas fa-layer-group" aria-hidden="true" /> {t('filtros.tipo')}</label>
            <select id="filtro-tipo" className={filtros.tipo ? 'has-value' : undefined} value={filtros.tipo} onChange={(e) => cambiar('tipo', e.target.value as FiltrosTableros['tipo'])}>
              <option value="">{t('filtros.tipoTodos')}</option>
              {TIPOS_TABLERO.map((tipo) => <option key={tipo} value={tipo}>{t(`tipos.${tipo}`)}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label className="filter-label" htmlFor="filtro-institucion"><i className="fas fa-building" aria-hidden="true" /> {t('filtros.institucion')}</label>
            <select id="filtro-institucion" className={filtros.institucion ? 'has-value' : undefined} value={filtros.institucion} onChange={(e) => cambiar('institucion', e.target.value)}>
              <option value="">{t('filtros.institucionTodas')}</option>
              {instituciones.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label className="filter-label" htmlFor="filtro-unidad"><i className="fas fa-sitemap" aria-hidden="true" /> {t('filtros.unidad')}</label>
            <select id="filtro-unidad" className={filtros.dependencia ? 'has-value' : undefined} value={filtros.dependencia} disabled={unidades.length === 0} onChange={(e) => cambiar('dependencia', e.target.value)}>
              <option value="">{t('filtros.unidadTodas')}</option>
              {unidades.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label className="filter-label" htmlFor="filtro-texto"><i className="fas fa-search" aria-hidden="true" /> {t('filtros.busqueda')}</label>
            <div className="voice-row">
              <div className="input-clear-wrapper">
                <input
                  id="filtro-texto"
                  type="search"
                  className={filtros.texto ? 'has-value' : undefined}
                  placeholder={t('filtros.busquedaPlaceholder')}
                  value={filtros.texto}
                  onChange={(e) => cambiar('texto', e.target.value)}
                />
                {filtros.texto ? (
                  <button type="button" className="input-clear-btn" aria-label={t('filtros.limpiarTexto')} title={t('filtros.limpiarTexto')} onClick={() => cambiar('texto', '')}>
                    <i className="fas fa-times" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              {voz.soportado ? (
                <button
                  type="button"
                  className={`voice-btn${voz.escuchando ? ' listening' : ''}`}
                  aria-pressed={voz.escuchando}
                  aria-label={voz.escuchando ? t('filtros.vozDetener') : t('filtros.voz')}
                  title={t('filtros.voz')}
                  onClick={alternarVoz}
                >
                  <i className={`fas ${voz.escuchando ? 'fa-microphone-slash' : 'fa-microphone'}`} aria-hidden="true" />
                </button>
              ) : null}
            </div>
            {errorVoz ? <p className="voz-error" role="alert">{errorVoz}</p> : null}
          </div>
        </div>
        {chips.length > 0 ? (
          <ul className="active-chips-bar" aria-label={t('filtros.chips')}>
            {chips.map((c) => (
              <li key={c.clave} className="active-filter-chip">
                <i className={`fas ${c.icono}`} aria-hidden="true" /> {c.texto}
                <button type="button" aria-label={t('filtros.quitar', { valor: c.texto })} onClick={() => cambiar(c.clave, '')}>
                  <i className="fas fa-times" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="filter-actions">
          <button type="button" className="btn-reset" onClick={restablecer}><i className="fas fa-undo-alt" aria-hidden="true" /> {t('filtros.restablecer')}</button>
        </div>
      </div>

      <ul className="counter-row" aria-label={t('contadores.etiqueta')}>
        {contadoresVisibles.map((c) => (
          <li key={c.etiqueta} className="counter-badge">
            <div className="counter-badge-icon"><i className={`fas ${c.icono}`} aria-hidden="true" /></div>
            <div>
              <div className="counter-val">{estado === 'listo' ? c.valor : '—'}</div>
              <div className="counter-lbl">{c.etiqueta}</div>
            </div>
          </li>
        ))}
      </ul>

      <p className="sr-only" role="status" aria-live="polite">
        {estado === 'listo' ? t('resultados.anuncio', { total: filtrados.length }) : ''}
      </p>

      {estado === 'cargando' ? (
        <p className="resultados-mensaje" role="status"><i className="fas fa-spinner fa-spin" aria-hidden="true" /> {t('resultados.cargando')}</p>
      ) : estado === 'error' ? (
        <p className="resultados-mensaje" role="alert"><i className="fas fa-exclamation-triangle" aria-hidden="true" /> {t('resultados.error')}</p>
      ) : vistaPagina.filas.length === 0 ? (
        <div className="resultados-mensaje">
          <i className="fas fa-search resultados-icono" aria-hidden="true" />
          <p>{t('resultados.vacio')}</p>
        </div>
      ) : (
        <ul className={`dir-grid${vista === 'list' ? ' list-view' : ''}`}>
          {vistaPagina.filas.map((tab) => (
            <li key={tab.id} className="dir-grid-item">
              <TarjetaTablero tablero={tab} onDetalles={setDetalle} onCompartir={(x) => void compartir(x)} />
            </li>
          ))}
        </ul>
      )}

      {vistaPagina.totalPaginas > 1 ? (
        <nav className="pagination-wrap" aria-label={t('resultados.paginacion')}>
          {Array.from({ length: vistaPagina.totalPaginas }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              className={n === vistaPagina.pagina ? 'active' : undefined}
              aria-current={n === vistaPagina.pagina ? 'page' : undefined}
              aria-label={t('resultados.pagina', { numero: n })}
              onClick={() => setPagina(n)}
            >
              {n}
            </button>
          ))}
        </nav>
      ) : null}

      <div className="export-row">
        <button type="button" className="btn-export" disabled={exportando !== null} aria-busy={exportando === 'pdf'} onClick={() => void exportar('pdf')}>
          <i className={`fas ${exportando === 'pdf' ? 'fa-spinner fa-spin' : 'fa-file-pdf'}`} aria-hidden="true" /> {t('exportar.pdf')}
        </button>
        <button type="button" className="btn-export excel" disabled={exportando !== null} aria-busy={exportando === 'excel'} onClick={() => void exportar('excel')}>
          <i className={`fas ${exportando === 'excel' ? 'fa-spinner fa-spin' : 'fa-file-excel'}`} aria-hidden="true" /> {t('exportar.excel')}
        </button>
      </div>

      <DetalleTablero tablero={detalle} onCerrar={() => setDetalle(null)} onCompartir={(x) => void compartir(x)} />
    </section>
  );
}
