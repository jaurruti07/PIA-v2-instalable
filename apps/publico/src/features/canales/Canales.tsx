'use client';
// Parte interactiva de Canales por la Integridad: cinta de indicadores (sobre el catálogo
// completo), listado con filtros que se aplican al pulsar «Buscar» o Enter (como en el sitio
// heredado), contadores del resultado, vista de tarjetas o lista, favoritos, exportación del
// listado completo y la ficha de cada institución. `antes` es contenido estático previo al listado.
import { useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  canalNoDisponible, conteosCanales, filtrarCanales, filtrosActivosCanales, FILTROS_CANALES_VACIOS, nombresCanales, paginar,
  tiposCanales, type CanalInstitucion, type FiltrosCanales, type UiKpi
} from '@pia/datos';
import { useAvisos } from '@/components/Avisos';
import { CintaIndicadores, type TextoKpi } from '@/components/CintaIndicadores';
import { AyudaEmergente } from '@/components/listados/AyudaEmergente';
import { CarruselTarjetas } from '@/components/listados/CarruselTarjetas';
import { PaginacionLista } from '@/components/listados/PaginacionLista';
import { usePreferencia } from '@/components/listados/usePreferencia';
import { useTextosEditables } from '@/lib/useTextosEditables';
import { useBusquedaPorVoz } from '@/lib/useBusquedaPorVoz';
import type { TraducirCanales } from './exportaciones';
import { FichaCanal } from './FichaCanal';
import { TarjetaCanal } from './TarjetaCanal';
import { useAccionesCanales, useCanales } from './useCanales';
import { ValorCanal, type TipoCanal } from './ValorCanal';

const POR_PAGINA = 10;

// KPI por defecto (los mismos de la semilla de `ui_config.kpis.canales`), si el panel no responde.
const KPIS: readonly { clave: string; auto: boolean; valor: string; sufijo: string; icono: string; bandera?: string }[] = [
  { clave: 'totalCanales', auto: true, valor: '0', sufijo: '', icono: 'fas fa-phone-alt' },
  { clave: 'totalInstituciones', auto: true, valor: '0', sufijo: '', icono: 'fas fa-building' },
  { clave: 'totalProtocolos', auto: true, valor: '0', sufijo: '', icono: 'fas fa-file-contract', bandera: 'showProtocolos' },
  { clave: 'accesoContinuo', auto: false, valor: '24/7', sufijo: '', icono: 'fas fa-clock' },
  { clave: 'segura', auto: false, valor: '100', sufijo: '%', icono: 'fas fa-shield-alt' },
  { clave: 'actualizada', auto: false, valor: '100', sufijo: '%', icono: 'fas fa-sync-alt' },
  { clave: 'validada', auto: false, valor: 'Validada', sufijo: '', icono: 'fas fa-user-secret' }
];
type ClaveKpi = 'totalCanales' | 'totalInstituciones' | 'totalProtocolos' | 'accesoContinuo' | 'segura' | 'actualizada' | 'validada';

type Vista = 'cards' | 'list';
type Tema = 'light' | 'dark';

export function Canales() {
  const t = useTranslations('canales');
  const ted = useTranslations('canales.editables') as unknown as (clave: string) => string;
  const te = useTextosEditables(ted, { espacio: 'canales', prefijo: 'editables', paquete: 'texts_canales' });
  const idioma = useLocale();
  const avisar = useAvisos();
  const { estado, instituciones, ajustes } = useCanales();
  const { compartir, exportarFicha, favoritos, alternarFavorito } = useAccionesCanales(ajustes);

  // Borrador (lo que muestran los controles) y filtros aplicados (lo que filtra el listado).
  const [borrador, setBorrador] = useState<FiltrosCanales>(FILTROS_CANALES_VACIOS);
  const [filtros, setFiltros] = useState<FiltrosCanales>(FILTROS_CANALES_VACIOS);
  const [pagina, setPagina] = useState(1);
  const [vista, setVista] = usePreferencia<Vista>('canales_view_mode', ['cards', 'list'], 'cards');
  const [tema, setTema] = usePreferencia<Tema>('dir_theme', ['light', 'dark'], 'light');
  const [kpisVisibles, setKpisVisibles] = usePreferencia<'1' | '0'>('canales_dir_kpis_visible', ['1', '0'], '1');
  const [ficha, setFicha] = useState<CanalInstitucion | null>(null);
  const [exportando, setExportando] = useState<'pdf' | 'excel' | null>(null);
  const listaRef = useRef<HTMLDivElement>(null);

  const filtradas = useMemo(() => filtrarCanales(instituciones, filtros), [instituciones, filtros]);
  const tipos = useMemo(() => tiposCanales(instituciones), [instituciones]);
  const nombres = useMemo(() => nombresCanales(instituciones, borrador.tipo), [instituciones, borrador.tipo]);
  const catalogo = useMemo(() => conteosCanales(instituciones), [instituciones]);
  const resultado = useMemo(() => conteosCanales(filtradas), [filtradas]);
  const vistaLista = paginar(filtradas, pagina, POR_PAGINA);
  const activos = filtrosActivosCanales(filtros);
  const pendientes = JSON.stringify(borrador) !== JSON.stringify(filtros);

  const aplicar = (f: FiltrosCanales) => { setBorrador(f); setFiltros(f); setPagina(1); };
  const cambiarTipo = (tipo: string) => setBorrador((b) => ({
    ...b, tipo, institucion: b.institucion && nombresCanales(instituciones, tipo).includes(b.institucion) ? b.institucion : ''
  }));
  const quitar = (campo: keyof FiltrosCanales) => aplicar({ ...filtros, [campo]: '' });

  const voz = useBusquedaPorVoz({
    lang: idioma === 'en' ? 'en-US' : 'es-GT',
    onTexto: (texto) => { aplicar({ ...borrador, busqueda: texto }); avisar(t('voz.buscando', { texto })); }
  });
  const errorVoz = voz.error && !['aborted', 'no-speech'].includes(voz.error) ? (voz.error === 'not-allowed' ? t('voz.sinPermiso') : t('voz.error')) : null;

  const porDefecto = useMemo<UiKpi[]>(() => KPIS.map((k, n) => ({
    id: n + 1, clave: k.clave, modoValor: k.auto ? 'auto' : 'manual', autoKey: k.auto ? k.clave : '', valor: k.valor, sufijo: k.sufijo,
    titulo: t(`cinta.kpi.${k.clave as ClaveKpi}.titulo`), descripcion: t(`cinta.kpi.${k.clave as ClaveKpi}.descripcion`),
    icono: k.icono, activo: true, orden: n + 1, ...(k.bandera ? { requiresConfigFlag: k.bandera } : {})
  })), [t]);
  const traducciones = useMemo<Record<string, TextoKpi>>(
    () => Object.fromEntries(KPIS.map((k) => [k.clave, { titulo: t(`cinta.kpi.${k.clave as ClaveKpi}.titulo`), descripcion: t(`cinta.kpi.${k.clave as ClaveKpi}.descripcion`) }])),
    [t]
  );
  const banderas = useMemo(() => ({ showProtocolos: ajustes.showProtocolos, showDashboardCnc: ajustes.showDashboardCnc }), [ajustes]);

  const exportar = async (formato: 'pdf' | 'excel') => {
    if (exportando) return;
    if (instituciones.length === 0) { avisar(t('exportar.sinDatos'), 'error'); return; }
    setExportando(formato);
    try {
      const m = await import('./exportaciones');
      const tr = t as unknown as TraducirCanales;
      // Como en el sitio heredado, se exporta el catálogo completo (no el resultado filtrado).
      if (formato === 'pdf') await m.exportarListadoPdf(instituciones, ajustes, tr, idioma);
      else { await m.exportarListadoExcel(instituciones, ajustes, tr); avisar(t('exportar.excelListo')); }
    } catch (e) {
      console.error(e);
      avisar(t('exportar.error'), 'error');
    } finally {
      setExportando(null);
    }
  };

  const irAPagina = (p: number) => {
    setPagina(p);
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    listaRef.current?.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth', block: 'start' });
  };

  const cambiarTema = () => {
    const nuevo: Tema = tema === 'dark' ? 'light' : 'dark';
    setTema(nuevo);
    avisar(nuevo === 'dark' ? t('listado.tema.oscuro') : t('listado.tema.claro'));
  };

  const chip = (icono: string, texto: string, campo: keyof FiltrosCanales) => (
    <li className="active-filter-chip">
      <i className={`fas ${icono}`} aria-hidden="true" /> {texto}
      <button type="button" onClick={() => quitar(campo)} aria-label={t('filtros.quitar', { filtro: texto })}><i className="fas fa-times" aria-hidden="true" /></button>
    </li>
  );

  const etiquetaFiltro = (icono: string, texto: string, ayuda: string, htmlFor: string) => (
    <span className="filter-label">
      <label htmlFor={htmlFor}><i className={`fas ${icono}`} aria-hidden="true" /> {texto}</label>
      <AyudaEmergente etiqueta={t('filtros.ayuda')} texto={ayuda} />
    </span>
  );

  const contador = (icono: string, valor: number, texto: string, ayuda: string, clase = '') => (
    <li className={`counter-badge${clase}`}>
      <i className={`fas ${icono} counter-badge-icon`} aria-hidden="true" />
      <span className="counter-val">{estado === 'listo' ? valor : '…'}</span>
      <span className="counter-lbl"><span className="kpi-label-with-tip"><span>{texto}</span><AyudaEmergente etiqueta={t('contadores.ayuda', { titulo: texto })} texto={ayuda} /></span></span>
    </li>
  );

  const resultados = () => {
    if (estado === 'cargando') return <p className="dir-estado" role="status"><i className="fas fa-spinner fa-spin" aria-hidden="true" /> {t('listado.cargando')}</p>;
    if (estado === 'error') {
      return (
        <div className="dir-estado dir-estado-error" role="alert">
          <i className="fas fa-exclamation-triangle" aria-hidden="true" /> <strong>{t('listado.errorCarga')}</strong> {t('listado.errorCargaDetalle')}
        </div>
      );
    }
    if (vista === 'cards') {
      return (
        <CarruselTarjetas etiqueta={t('tarjeta.carrusel')} anterior={t('tarjeta.anterior')} siguiente={t('tarjeta.siguiente')} vacio={t('listado.vacio')}>
          {filtradas.map((i) => (
            <TarjetaCanal
              key={i.id}
              institucion={i}
              mostrarProtocolo={ajustes.showProtocolos}
              favorito={favoritos.has(i.institucion)}
              onFavorito={alternarFavorito}
              onAmpliar={setFicha}
              onCompartir={(x) => void compartir(x)}
              onPdf={(x) => void exportarFicha(x)}
            />
          ))}
        </CarruselTarjetas>
      );
    }
    if (filtradas.length === 0) return <div className="dir-vacio">{t('listado.vacioLista')}</div>;
    const desde = (vistaLista.pagina - 1) * POR_PAGINA + 1;
    const canalesDe = (i: CanalInstitucion): [string, string, string, TipoCanal][] => ([
      ['fa-phone-alt icono-telefono', t('comun.telefono'), i.telefono, 'telefono'],
      ['fa-envelope icono-correo', t('comun.correoCorto'), i.correo, 'correo'],
      ['fa-globe icono-formulario', t('comun.formulario'), i.formulario, 'formulario'],
      ['fa-building icono-presencial', t('comun.presencial'), i.tipocom, 'texto'],
      ['fa-map-marker-alt icono-direccion', t('comun.direccion'), i.direccion, 'texto'],
      ['fa-comment-dots icono-otro', t('comun.otro'), i.otro, 'texto'],
      ['fa-clock icono-horario', t('comun.horario'), i.horario, 'texto']
    ] as [string, string, string, TipoCanal][]).filter(([, , v]) => !canalNoDisponible(v));
    return (
      <>
        <ul className={`dir-list-container${ajustes.showProtocolos ? '' : ' no-protocolo'}`}>
          {vistaLista.filas.map((i) => {
            const lista = canalesDe(i);
            return (
              <li key={i.id} className="dir-list-item">
                <div className="dir-list-col-main">
                  <h3 className="dir-list-title">{i.institucion}</h3>
                  <div className="dir-list-badges">
                    {i.tipo ? <span className="dir-list-sector"><i className="fas fa-tag" aria-hidden="true" /> {i.tipo}</span> : null}
                    <span className="dir-list-canales"><i className="fas fa-broadcast-tower" aria-hidden="true" /> {t('comun.canalesN', { total: i.canales })}</span>
                  </div>
                </div>
                <div className="dir-list-contact">
                  <div className="dir-list-contact-header"><i className="fas fa-bullhorn" aria-hidden="true" /> {t('lista.canalesDisponibles')}</div>
                  {lista.length === 0 ? (
                    <div className="dir-channel-row"><span className="dir-en-actualizacion">{t('lista.enActualizacion')}</span></div>
                  ) : lista.map(([icono, etiqueta, valor, tipo]) => (
                    <div key={etiqueta} className="dir-channel-row">
                      <span className="dir-channel-label"><i className={`fas ${icono}`} aria-hidden="true" /> {etiqueta}:</span>
                      <span className="dir-channel-val">
                        <ValorCanal tipo={tipo} valor={valor} textoFormulario={<span className="dir-channel-link">{t('comun.abrirFormularioOficial')} <i className="fas fa-external-link-alt" aria-hidden="true" /></span>} />
                      </span>
                    </div>
                  ))}
                </div>
                {ajustes.showProtocolos ? (
                  <div className="dir-list-avail">
                    <span className={`protocolo-badge-list ${i.protocolo ? 'emitido' : 'en-proceso'}`}>
                      <i className={`fas ${i.protocolo ? 'fa-check-circle' : 'fa-clock'}`} aria-hidden="true" /> {i.protocolo ? t('comun.protocoloEmitido') : t('comun.protocoloProceso')}
                    </span>
                  </div>
                ) : null}
                <div className="dir-list-actions">
                  <button type="button" className="btn-list-action btn-list-details" onClick={() => setFicha(i)} aria-label={t('lista.detallesDe', { nombre: i.institucion })}>
                    <i className="fas fa-info-circle" aria-hidden="true" /> {t('lista.detalles')}
                  </button>
                  <button type="button" className="btn-list-action btn-list-share" onClick={() => void compartir(i)} aria-label={t('comun.compartirDe', { nombre: i.institucion })} title={t('comun.compartir')}>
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
          onCambiar={irAPagina}
          etiqueta={t('paginacion.etiqueta')}
          clases={{ nav: 'dir-list-pagination', info: 'dir-list-page-info', controles: 'dir-list-page-controls' }}
          conTexto={false}
          resumen={t.rich('paginacion.resumen', {
            desde, hasta: desde + vistaLista.filas.length - 1, total: filtradas.length, pagina: vistaLista.pagina, paginas: vistaLista.totalPaginas,
            b: (c) => <strong>{c}</strong>,
            span: (c) => <span className="dir-list-page-extra">{c}</span>
          })}
          textos={{ anterior: t('paginacion.anterior'), siguiente: t('paginacion.siguiente'), pagina: (n) => t('paginacion.pagina', { numero: n }) }}
        />
      </>
    );
  };

  return (
    <>
      <CintaIndicadores
        modulo="canales"
        etiqueta={te('stats.ribbon_tag')}
        valores={estado === 'listo' ? { ...catalogo } : undefined}
        banderas={banderas}
        porDefecto={porDefecto}
        traducciones={traducciones}
        etiquetaAyuda={(titulo) => t('cinta.ayuda', { titulo })}
      />

      <div className="container">
        <section className={`section${tema === 'dark' ? ' theme-dark' : ''}`} id="directorio" aria-labelledby="canales-listado-titulo">
          <div className="section-header can-cabecera">
            <div>
              <div className="section-tag">{te('listado.tag')}</div>
              <h2 className="section-title" id="canales-listado-titulo">{te('listado.title')}</h2>
              <p className="section-sub">{te('listado.sub_prefix')} <strong>{te('listado.sub_emphasis')}</strong> {te('listado.sub_suffix')}</p>
            </div>
          </div>

          <form className="filter-bar" role="search" onSubmit={(e) => { e.preventDefault(); aplicar(borrador); }}>
            <div className="filter-bar-header">
              <h3 className="filter-bar-title"><i className="fas fa-sliders-h" aria-hidden="true" /> {te('listado.filters_title')}</h3>
              {activos > 0 ? <div className="filter-active-count"><i className="fas fa-filter" aria-hidden="true" /> {t('filtros.activos', { total: activos })}</div> : null}
            </div>
            <div className="filter-grid">
              <div className="filter-group">
                {etiquetaFiltro('fa-layer-group', t('filtros.tipo'), t('filtros.tipoAyuda'), 'can-tipo')}
                <select id="can-tipo" className={borrador.tipo ? 'has-value' : undefined} value={borrador.tipo} onChange={(e) => cambiarTipo(e.target.value)}>
                  <option value="">{t('filtros.todosTipos')}</option>
                  {tipos.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </div>
              <div className="filter-group">
                {etiquetaFiltro('fa-building', t('filtros.nombre'), t('filtros.nombreAyuda'), 'can-nombre')}
                <select id="can-nombre" className={borrador.institucion ? 'has-value' : undefined} value={borrador.institucion} onChange={(e) => setBorrador((b) => ({ ...b, institucion: e.target.value }))}>
                  <option value="">{t('filtros.todasInstituciones')}</option>
                  {nombres.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <div className="filter-group">
                {etiquetaFiltro('fa-search', t('filtros.busqueda'), t('filtros.busquedaAyuda'), 'can-busqueda')}
                <div className="voice-row">
                  <div className="input-clear-wrapper">
                    <input
                      id="can-busqueda"
                      type="text"
                      enterKeyHint="search"
                      className={borrador.busqueda ? 'has-value' : undefined}
                      placeholder={t('filtros.busquedaMarcador')}
                      value={borrador.busqueda}
                      maxLength={120}
                      autoComplete="off"
                      onChange={(e) => setBorrador((b) => ({ ...b, busqueda: e.target.value }))}
                    />
                    {borrador.busqueda ? (
                      <button
                        type="button"
                        className="input-clear-btn visible"
                        aria-label={t('filtros.limpiarTexto')}
                        onClick={() => { const b = { ...borrador, busqueda: '' }; if (filtros.busqueda) aplicar(b); else setBorrador(b); }}
                      >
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
                      <i className={`fas ${voz.escuchando ? 'fa-microphone-slash' : 'fa-microphone'}`} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
                <p className="voz-estado" aria-live="polite">{voz.escuchando ? t('voz.escuchando') : errorVoz}</p>
              </div>
            </div>
            {activos > 0 ? (
              <ul className="active-chips-bar" aria-label={t('filtros.chipsEtiqueta')}>
                {filtros.tipo ? chip('fa-layer-group', filtros.tipo, 'tipo') : null}
                {filtros.institucion ? chip('fa-building', filtros.institucion, 'institucion') : null}
                {filtros.busqueda.trim() ? chip('fa-search', `“${filtros.busqueda.trim()}”`, 'busqueda') : null}
              </ul>
            ) : null}
            <div className="filter-actions">
              <button type="button" className="btn-reset" onClick={() => aplicar(FILTROS_CANALES_VACIOS)}>
                <i className="fas fa-undo-alt" aria-hidden="true" /> {t('filtros.restablecer')}
              </button>
              <button type="submit" className="btn-search-filters">
                <i className="fas fa-search" aria-hidden="true" /> {t('filtros.buscar')}
              </button>
            </div>
            {pendientes ? <p className="filtros-pendientes" role="status">{t('filtros.pendientes')}</p> : null}
          </form>

          <p className="sr-only" aria-live="polite">{estado === 'listo' ? t('listado.resultados', { total: filtradas.length }) : ''}</p>

          <div className="dir-subbar">
            <div className="dir-kpi-wrap">
              <ul id="can-contadores" className={`counter-row${ajustes.showProtocolos ? '' : ' no-protocolo'}${kpisVisibles === '0' ? ' is-hidden' : ''}`} aria-label={t('contadores.etiqueta')}>
                {contador('fa-building', resultado.totalInstituciones, t('contadores.instituciones'), t('contadores.institucionesAyuda'))}
                {contador('fa-bullhorn', resultado.totalCanales, t('contadores.canales'), t('contadores.canalesAyuda'))}
                {ajustes.showProtocolos ? contador('fa-file-contract', resultado.totalProtocolos, t('contadores.protocolos'), t('contadores.protocolosAyuda'), ' protocolo') : null}
              </ul>
              <button
                type="button"
                className="dir-kpi-toggle-btn"
                aria-expanded={kpisVisibles !== '0'}
                aria-controls="can-contadores"
                onClick={() => setKpisVisibles(kpisVisibles === '0' ? '1' : '0')}
              >
                <i className={`fas ${kpisVisibles === '0' ? 'fa-eye' : 'fa-eye-slash'}`} aria-hidden="true" /> <span>{kpisVisibles === '0' ? t('contadores.mostrar') : t('contadores.ocultar')}</span>
              </button>
            </div>
            <div className="dir-controls-bar">
              <div className="dir-control-group">
                <div className="view-toggle-group" role="group" aria-label={t('listado.vista.grupo')}>
                  <button type="button" className={`view-btn${vista === 'cards' ? ' active' : ''}`} aria-pressed={vista === 'cards'} onClick={() => setVista('cards')}>
                    <i className="fas fa-th-large" aria-hidden="true" /> <span>{t('listado.vista.tarjetas')}</span>
                  </button>
                  <button type="button" className={`view-btn${vista === 'list' ? ' active' : ''}`} aria-pressed={vista === 'list'} onClick={() => setVista('list')}>
                    <i className="fas fa-list" aria-hidden="true" /> <span>{t('listado.vista.lista')}</span>
                  </button>
                </div>
                <AyudaEmergente etiqueta={t('listado.vista.ayuda')} texto={t('listado.vista.ayudaTexto')} />
              </div>
              <div className="dir-control-group">
                <button type="button" className="btn-tema" onClick={cambiarTema} aria-pressed={tema === 'dark'}>
                  <i className="fas fa-palette" aria-hidden="true" /> {t('listado.tema.boton')}
                </button>
                <AyudaEmergente etiqueta={t('listado.tema.ayuda')} texto={t('listado.tema.ayudaTexto')} />
              </div>
            </div>
          </div>

          <div ref={listaRef} className="can-resultados">{resultados()}</div>

          <div className="export-row">
            <button type="button" className="btn-export" onClick={() => void exportar('pdf')} disabled={exportando !== null || estado !== 'listo'} aria-busy={exportando === 'pdf'}>
              <i className={`fas ${exportando === 'pdf' ? 'fa-spinner fa-spin' : 'fa-file-pdf'}`} aria-hidden="true" /> {exportando === 'pdf' ? t('exportar.generando') : t('exportar.pdf')}
            </button>
            <button type="button" className="btn-export excel" onClick={() => void exportar('excel')} disabled={exportando !== null || estado !== 'listo'} aria-busy={exportando === 'excel'}>
              <i className={`fas ${exportando === 'excel' ? 'fa-spinner fa-spin' : 'fa-file-excel'}`} aria-hidden="true" /> {exportando === 'excel' ? t('exportar.generando') : t('exportar.excel')}
            </button>
          </div>

          <div className="channels-legend">
            <h3 className="channels-legend-header"><i className="fas fa-circle-info" aria-hidden="true" /> <span>{t('leyenda.titulo')}</span></h3>
            <ul className="channels-row">
              {([
                ['fa-phone-alt', 'pill1', 'telefono'], ['fa-envelope', 'pill2', 'correo'], ['fa-globe', 'pill3', 'formulario'],
                ['fa-building', 'pill4', 'presencial'], ['fa-comment-dots', 'pill5', 'otro']
              ] as const).map(([icono, pill, desc]) => (
                <li key={pill} className="channel-pill">
                  <div className="channel-pill-icon" aria-hidden="true"><i className={`fas ${icono}`} /></div>
                  <span>{te(`listado.${pill}`)}</span>
                  <small className="channel-pill-desc">{t(`leyenda.${desc}`)}</small>
                </li>
              ))}
            </ul>
          </div>

          <FichaCanal
            institucion={ficha}
            mostrarProtocolo={ajustes.showProtocolos}
            favorito={ficha ? favoritos.has(ficha.institucion) : false}
            onFavorito={alternarFavorito}
            onCerrar={() => setFicha(null)}
            onCompartir={(x) => void compartir(x)}
            onExportar={exportarFicha}
          />
        </section>
      </div>
    </>
  );
}
