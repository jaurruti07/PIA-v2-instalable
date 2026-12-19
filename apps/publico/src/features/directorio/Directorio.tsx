'use client';
// Parte interactiva del directorio: cinta de indicadores (calculados sobre el resultado filtrado,
// como en el sitio heredado), filtros con búsqueda por voz, contadores, vista de lista (10 por
// página) o de tarjetas, exportación PDF/Excel del resultado y ficha de cada institución.
// `servicios` es la sección estática que va entre la cinta y el listado.
import { useMemo, useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  conteosDirectorio, filtrarDirectorio, filtrosActivosDirectorio, FILTROS_DIRECTORIO_VACIOS, hrefCorreo, hrefTelefono,
  nombreConSiglas, nombresDirectorio, paginar, sectoresDirectorio, type FiltrosDirectorio, type InstitucionDirectorio, type UiKpi
} from '@pia/datos';
import { useAvisos } from '@/components/Avisos';
import { CintaIndicadores, type TextoKpi } from '@/components/CintaIndicadores';
import { CarruselTarjetas } from '@/components/listados/CarruselTarjetas';
import { PaginacionLista } from '@/components/listados/PaginacionLista';
import { usePreferencia } from '@/components/listados/usePreferencia';
import { useTextosEditables } from '@/lib/useTextosEditables';
import { useBusquedaPorVoz } from '@/lib/useBusquedaPorVoz';
import { FichaDirectorio } from './FichaDirectorio';
import { TarjetaDirectorio } from './TarjetaDirectorio';
import { useAccionesDirectorio, useDirectorio } from './useDirectorio';
import type { TraducirDirectorio } from './exportaciones';

const POR_PAGINA = 10;
const CLAVES_KPI = ['totalInstituciones', 'totalCorreo', 'totalTelefono', 'totalSolicitud', 'totalOficio'] as const;
const ICONOS_KPI = ['fas fa-building', 'fas fa-envelope', 'fas fa-phone-alt', 'fas fa-globe', 'fas fa-file-alt'];

type Vista = 'lista' | 'tarjetas';
type Tema = 'light' | 'dark';

export function Directorio({ servicios }: { servicios: ReactNode }) {
  const t = useTranslations('directorio');
  const ted = useTranslations('directorio.editables') as unknown as (clave: string) => string;
  const te = useTextosEditables(ted, { espacio: 'directorio', prefijo: 'editables', paquete: 'texts_directorio' });
  const idioma = useLocale();
  const avisar = useAvisos();
  const { estado, instituciones } = useDirectorio();
  const { compartir, exportarFicha } = useAccionesDirectorio();

  const [filtros, setFiltros] = useState<FiltrosDirectorio>(FILTROS_DIRECTORIO_VACIOS);
  const [pagina, setPagina] = useState(1);
  const [vista, setVista] = useState<Vista>('lista');
  const [tema, setTema] = usePreferencia<Tema>('dir_theme', ['light', 'dark'], 'light');
  const [ficha, setFicha] = useState<InstitucionDirectorio | null>(null);
  const [exportando, setExportando] = useState<'pdf' | 'excel' | null>(null);

  const filtradas = useMemo(() => filtrarDirectorio(instituciones, filtros), [instituciones, filtros]);
  const sectores = useMemo(() => sectoresDirectorio(instituciones), [instituciones]);
  const nombres = useMemo(() => nombresDirectorio(instituciones, filtros.sector), [instituciones, filtros.sector]);
  const conteos = useMemo(() => conteosDirectorio(filtradas), [filtradas]);
  const vistaLista = paginar(filtradas, pagina, POR_PAGINA);
  const activos = filtrosActivosDirectorio(filtros);

  const cambiar = (parcial: Partial<FiltrosDirectorio>) => {
    setFiltros((f) => {
      const nuevo = { ...f, ...parcial };
      // Al cambiar el tipo, el nombre elegido se conserva solo si sigue en la lista.
      if (parcial.sector !== undefined && nuevo.institucion && !nombresDirectorio(instituciones, nuevo.sector).includes(nuevo.institucion)) nuevo.institucion = '';
      return nuevo;
    });
    setPagina(1);
  };

  const voz = useBusquedaPorVoz({
    lang: idioma === 'en' ? 'en-US' : 'es-GT',
    onTexto: (texto) => { cambiar({ busqueda: texto }); avisar(t('voz.buscando', { texto })); }
  });
  const errorVoz = voz.error && voz.error !== 'aborted' ? (voz.error === 'not-allowed' ? t('voz.sinPermiso') : t('voz.error')) : null;

  const porDefecto = useMemo<UiKpi[]>(() => CLAVES_KPI.map((clave, n) => ({
    id: n + 1, clave, modoValor: 'auto', autoKey: clave, valor: '0', sufijo: '',
    titulo: t(`cinta.kpi.${clave}.titulo`), descripcion: t(`cinta.kpi.${clave}.descripcion`),
    icono: ICONOS_KPI[n] ?? 'fas fa-chart-bar', activo: true, orden: n + 1
  })), [t]);
  const traducciones = useMemo<Record<string, TextoKpi>>(
    () => Object.fromEntries(CLAVES_KPI.map((c) => [c, { titulo: t(`cinta.kpi.${c}.titulo`), descripcion: t(`cinta.kpi.${c}.descripcion`) }])),
    [t]
  );

  const exportar = async (formato: 'pdf' | 'excel') => {
    if (exportando) return;
    if (filtradas.length === 0) { avisar(t('exportar.sinDatos'), 'error'); return; }
    setExportando(formato);
    try {
      const m = await import('./exportaciones');
      const tr = t as unknown as TraducirDirectorio;
      if (formato === 'pdf') await m.exportarListadoPdf(filtradas, tr, idioma);
      else { await m.exportarListadoExcel(filtradas, tr); avisar(t('exportar.excelListo')); }
    } catch (e) {
      console.error(e);
      avisar(t('exportar.error'), 'error');
    } finally {
      setExportando(null);
    }
  };

  const cambiarVista = (v: Vista) => { setVista(v); avisar(v === 'lista' ? t('listado.vista.cambioLista') : t('listado.vista.cambioTarjetas')); };
  const cambiarTema = () => {
    const nuevo: Tema = tema === 'dark' ? 'light' : 'dark';
    setTema(nuevo);
    avisar(nuevo === 'dark' ? t('listado.tema.oscuro') : t('listado.tema.claro'));
  };

  const chip = (icono: string, texto: string, quitar: () => void) => (
    <li className="active-filter-chip">
      <i className={`fas ${icono}`} aria-hidden="true" /> {texto}
      <button type="button" onClick={quitar} aria-label={t('filtros.quitar', { filtro: texto })}><i className="fas fa-times" aria-hidden="true" /></button>
    </li>
  );

  const contenidoListado = () => {
    if (estado === 'cargando') return <p className="dir-estado" role="status"><i className="fas fa-spinner fa-spin" aria-hidden="true" /> {t('listado.cargando')}</p>;
    if (estado === 'error') {
      return (
        <div className="dir-estado dir-estado-error" role="alert">
          <i className="fas fa-exclamation-triangle" aria-hidden="true" /> <strong>{t('listado.errorCarga')}</strong> {t('listado.errorCargaDetalle')}
        </div>
      );
    }
    if (vista === 'tarjetas') {
      return (
        <CarruselTarjetas etiqueta={t('tarjeta.carrusel')} anterior={t('tarjeta.anterior')} siguiente={t('tarjeta.siguiente')} vacio={t('listado.vacio')}>
          {filtradas.map((i) => <TarjetaDirectorio key={i.id} institucion={i} onAmpliar={setFicha} onCompartir={(x) => void compartir(x)} />)}
        </CarruselTarjetas>
      );
    }
    if (filtradas.length === 0) return <div className="dir-vacio">{t('listado.vacio')}</div>;
    const desde = (vistaLista.pagina - 1) * POR_PAGINA + 1;
    return (
      <>
        <ul className="dir-list-container">
          {vistaLista.filas.map((i) => {
            const nombre = nombreConSiglas(i);
            const correo = hrefCorreo(i.correo);
            const tel = hrefTelefono(i.telefono);
            return (
              <li key={i.id} className="dir-list-item">
                <div className="dir-list-col-main">
                  <h3 className="dir-list-title">{nombre}</h3>
                  <div className="dir-list-badges"><span className="dir-list-sector"><i className="fas fa-layer-group" aria-hidden="true" /> {i.sector}</span></div>
                </div>
                <div className="dir-list-contact">
                  <div><i className="fas fa-envelope" aria-label={t('comun.correo')} /> {correo ? <a href={correo}>{i.correo}</a> : (i.correo || <span className="dir-sin-dato">{t('lista.sinCorreo')}</span>)}</div>
                  <div><i className="fas fa-phone-alt" aria-label={t('comun.telefono')} /> {tel ? <a href={tel}>{i.telefono}</a> : (i.telefono || <span className="dir-sin-dato">{t('lista.sinTelefono')}</span>)}</div>
                  <div><i className="fas fa-clock" aria-label={t('comun.horario')} /> <span className="dir-horario">{i.horario || t('lista.horarioNoEspecificado')}</span></div>
                </div>
                <div className="dir-list-avail">
                  <span className={`acceso-badge ${i.solicitudEnLinea ? 'si' : 'no'}`}><i className={`fas ${i.solicitudEnLinea ? 'fa-check-circle' : 'fa-times-circle'}`} aria-hidden="true" /> {t('comun.solicitudCorta')}<span className="sr-only">: {i.solicitudEnLinea ? t('comun.activo') : t('comun.noDisponible')}</span></span>
                  <span className={`acceso-badge ${i.informacionOficio ? 'si' : 'no'}`}><i className={`fas ${i.informacionOficio ? 'fa-check-circle' : 'fa-times-circle'}`} aria-hidden="true" /> {t('comun.oficioCorta')}<span className="sr-only">: {i.informacionOficio ? t('comun.activo') : t('comun.noDisponible')}</span></span>
                </div>
                <div className="dir-list-actions">
                  <button type="button" className="btn-list-action btn-list-details" onClick={() => setFicha(i)} aria-label={t('lista.detallesDe', { nombre })}>
                    <i className="fas fa-info-circle" aria-hidden="true" /> {t('lista.detalles')}
                  </button>
                  <button type="button" className="btn-list-action btn-list-share" onClick={() => void compartir(i)} aria-label={t('comun.compartirDe', { nombre })} title={t('comun.compartir')}>
                    <i className="fab fa-whatsapp" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        <PaginacionLista
          pagina={vistaLista.pagina}
          totalPaginas={vistaLista.totalPaginas}
          onCambiar={setPagina}
          etiqueta={t('paginacion.etiqueta')}
          resumen={t.rich('paginacion.resumen', {
            desde, hasta: desde + vistaLista.filas.length - 1, total: filtradas.length, pagina: vistaLista.pagina, paginas: vistaLista.totalPaginas,
            b: (c) => <strong>{c}</strong>
          })}
          textos={{ anterior: t('paginacion.anterior'), siguiente: t('paginacion.siguiente'), pagina: (n) => t('paginacion.pagina', { numero: n }) }}
        />
      </>
    );
  };

  return (
    <>
      <CintaIndicadores
        modulo="directorio"
        etiqueta={te('stats.ribbon_tag')}
        valores={estado === 'listo' ? { ...conteos } : undefined}
        porDefecto={porDefecto}
        traducciones={traducciones}
      />

      <div className="container">
        {servicios}

        <section className={`section dir-seccion${tema === 'dark' ? ' theme-dark' : ''}`} id="directorio" aria-labelledby="directorio-titulo">
          <div className="section-header dir-cabecera">
            <div>
              <div className="section-tag">{te('directorio.tag')}</div>
              <h2 className="section-title" id="directorio-titulo">{te('directorio.title')}</h2>
              <p className="dir-aviso"><i className="fas fa-info-circle" aria-hidden="true" /> {te('directorio.disclaimer')}</p>
            </div>
            <div className="dir-herramientas">
              <div className="view-toggle-group" role="group" aria-label={t('listado.vista.grupo')}>
                <button type="button" className={`view-btn${vista === 'lista' ? ' active' : ''}`} aria-pressed={vista === 'lista'} onClick={() => cambiarVista('lista')}>
                  <i className="fas fa-list" aria-hidden="true" /> <span>{t('listado.vista.lista')}</span>
                </button>
                <button type="button" className={`view-btn${vista === 'tarjetas' ? ' active' : ''}`} aria-pressed={vista === 'tarjetas'} onClick={() => cambiarVista('tarjetas')}>
                  <i className="fas fa-th-large" aria-hidden="true" /> <span>{t('listado.vista.tarjetas')}</span>
                </button>
              </div>
              <button type="button" className="btn-tema" onClick={cambiarTema} aria-pressed={tema === 'dark'}>
                <i className="fas fa-palette" aria-hidden="true" /> {t('listado.tema.boton')}
              </button>
            </div>
          </div>

          <div className="filter-bar" role="search">
            <div className="filter-bar-header">
              <h3 className="filter-bar-title"><i className="fas fa-sliders-h" aria-hidden="true" /> {te('directorio.filters_title')}</h3>
              {activos > 0 ? <div className="filter-active-count"><i className="fas fa-filter" aria-hidden="true" /> {t('filtros.activos', { total: activos })}</div> : null}
            </div>
            <div className="filter-grid">
              <div className="filter-group">
                <label className="filter-label" htmlFor="dir-sector"><i className="fas fa-layer-group" aria-hidden="true" /> {t('filtros.tipo')}</label>
                <select id="dir-sector" className={filtros.sector ? 'has-value' : undefined} value={filtros.sector} onChange={(e) => cambiar({ sector: e.target.value })}>
                  <option value="">{t('filtros.todasDependencias')}</option>
                  {sectores.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="filter-group">
                <label className="filter-label" htmlFor="dir-nombre"><i className="fas fa-building" aria-hidden="true" /> {t('filtros.nombre')}</label>
                <select id="dir-nombre" className={filtros.institucion ? 'has-value' : undefined} value={filtros.institucion} onChange={(e) => cambiar({ institucion: e.target.value })}>
                  <option value="">{t('filtros.todasInstituciones')}</option>
                  {nombres.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <div className="filter-group">
                <label className="filter-label" htmlFor="dir-busqueda"><i className="fas fa-search" aria-hidden="true" /> {t('filtros.busqueda')}</label>
                <div className="voice-row">
                  <div className="input-clear-wrapper">
                    <input
                      id="dir-busqueda"
                      type="text"
                      enterKeyHint="search"
                      className={filtros.busqueda ? 'has-value' : undefined}
                      placeholder={t('filtros.busquedaMarcador')}
                      value={filtros.busqueda}
                      maxLength={120}
                      autoComplete="off"
                      onChange={(e) => cambiar({ busqueda: e.target.value })}
                    />
                    {filtros.busqueda ? (
                      <button type="button" className="input-clear-btn visible" aria-label={t('filtros.limpiarTexto')} onClick={() => cambiar({ busqueda: '' })}>
                        <i className="fas fa-times" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                  {voz.soportado ? (
                    <button
                      type="button"
                      className={`voice-btn${voz.escuchando ? ' listening' : ''}`}
                      aria-pressed={voz.escuchando}
                      aria-label={voz.escuchando ? t('voz.detener') : t('voz.buscar')}
                      title={t('voz.buscar')}
                      onClick={voz.alternar}
                    >
                      <i className={`fas ${voz.escuchando ? 'fa-stop' : 'fa-microphone'}`} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
                <p className="voz-estado" aria-live="polite">{voz.escuchando ? t('voz.escuchando') : errorVoz}</p>
              </div>
              <fieldset className="filter-group">
                <legend className="filter-label"><i className="fas fa-check-circle" aria-hidden="true" /> {t('filtros.disponibilidad')}</legend>
                <div className="filter-check-group">
                  <label><input type="checkbox" checked={filtros.solicitud} onChange={(e) => cambiar({ solicitud: e.target.checked })} /> {t('filtros.solicitud')}</label>
                  <label><input type="checkbox" checked={filtros.oficio} onChange={(e) => cambiar({ oficio: e.target.checked })} /> {t('filtros.oficio')}</label>
                </div>
              </fieldset>
            </div>
            {activos > 0 ? (
              <ul className="active-chips-bar" aria-label={t('filtros.chipsEtiqueta')}>
                {filtros.sector ? chip('fa-layer-group', filtros.sector, () => cambiar({ sector: '' })) : null}
                {filtros.institucion ? chip('fa-building', filtros.institucion, () => cambiar({ institucion: '' })) : null}
                {filtros.busqueda.trim() ? chip('fa-search', `“${filtros.busqueda.trim()}”`, () => cambiar({ busqueda: '' })) : null}
                {filtros.solicitud ? chip('fa-check-circle', t('filtros.solicitud'), () => cambiar({ solicitud: false })) : null}
                {filtros.oficio ? chip('fa-check-circle', t('filtros.oficioCorto'), () => cambiar({ oficio: false })) : null}
              </ul>
            ) : null}
            <div className="filter-actions">
              <button type="button" className="btn-reset" onClick={() => { setFiltros(FILTROS_DIRECTORIO_VACIOS); setPagina(1); }}>
                <i className="fas fa-undo-alt" aria-hidden="true" /> {t('filtros.restablecer')}
              </button>
            </div>
          </div>

          <p className="sr-only" aria-live="polite">{estado === 'listo' ? t('listado.resultados', { total: filtradas.length }) : ''}</p>

          <ul className="counter-row" aria-label={t('contadores.etiqueta')}>
            {([
              ['fa-building', conteos.totalInstituciones, t('contadores.instituciones')],
              ['fa-globe', conteos.totalSolicitud, t('contadores.solicitud')],
              ['fa-file-alt', conteos.totalOficio, t('contadores.oficio')],
              ['fa-filter', filtradas.length, t('contadores.resultados')]
            ] as const).map(([icono, valor, texto]) => (
              <li key={texto} className="counter-badge">
                <div className="counter-badge-icon" aria-hidden="true"><i className={`fas ${icono}`} /></div>
                <div><div className="counter-val">{estado === 'listo' ? valor : '…'}</div><div className="counter-lbl">{texto}</div></div>
              </li>
            ))}
          </ul>

          <div className="dir-resultados">{contenidoListado()}</div>

          <div className="export-row">
            <button type="button" className="btn-export" onClick={() => void exportar('pdf')} disabled={exportando !== null || estado !== 'listo'} aria-busy={exportando === 'pdf'}>
              <i className={`fas ${exportando === 'pdf' ? 'fa-spinner fa-spin' : 'fa-file-pdf'}`} aria-hidden="true" /> {exportando === 'pdf' ? t('exportar.generando') : t('exportar.pdf')}
            </button>
            <button type="button" className="btn-export excel" onClick={() => void exportar('excel')} disabled={exportando !== null || estado !== 'listo'} aria-busy={exportando === 'excel'}>
              <i className={`fas ${exportando === 'excel' ? 'fa-spinner fa-spin' : 'fa-file-excel'}`} aria-hidden="true" /> {exportando === 'excel' ? t('exportar.generando') : t('exportar.excel')}
            </button>
          </div>

          <FichaDirectorio institucion={ficha} onCerrar={() => setFicha(null)} onCompartir={(x) => void compartir(x)} onExportar={exportarFicha} />
        </section>
      </div>
    </>
  );
}
