'use client';
// Ficha institucional (diálogo): encabezado con sector, siglas, total de vehículos y porcentaje,
// pestañas de criterios y documentos públicos, nota de transparencia y exportación PDF/Excel.
import { useId, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CRITERIOS_VEHICULARES, estadoCriterio, resumenCriterios, safeHref, type InstitucionVehicular } from '@pia/datos';
import { useAvisos } from '@/components/Avisos';
import { Dialogo } from '@/components/Dialogo';
import { EnlaceExterno } from '@/components/EnlaceExterno';
import { dosDecimales } from '@/lib/formato';
import { hrefPagina } from '@/lib/rutas';
// exportaciones.ts carga jsPDF / write-excel-file solo al exportar (import() interno).
import { ErrorExportacion, exportarFicha, type FormatoFicha } from './exportaciones';
import { useTextosExportar } from './textosExportar';

type Pestana = 'criterios' | 'documentos';

const ESTADO_UI = {
  cumple: { clase: 'pass', icono: 'fa-check-circle' },
  proceso: { clase: 'proceso', icono: 'fa-clock' },
  nocumple: { clase: 'fail', icono: 'fa-times-circle' }
} as const;

const COLOR_NIVEL = { cumple: 'nivel-verde', proceso: 'nivel-ambar', nocumple: 'nivel-rojo' } as const;

export function FichaInstitucional({ institucion, onCerrar }: { institucion: InstitucionVehicular | null; onCerrar: () => void }) {
  const t = useTranslations('vehiculos.ficha');
  const tc = useTranslations('vehiculos.criterios');
  const te = useTranslations('vehiculos.estados');
  const tm = useTranslations('comun.menu');
  const idioma = useLocale();
  const avisar = useAvisos();
  const textosExportar = useTextosExportar();
  const tituloId = useId();
  const base = useId();
  const [pestana, setPestana] = useState<Pestana>('criterios');
  const [exportando, setExportando] = useState<FormatoFicha | null>(null);

  // Al cerrar se vuelve a la primera pestaña para la próxima ficha.
  const cerrar = () => { setPestana('criterios'); onCerrar(); };

  const exportar = async (formato: FormatoFicha) => {
    if (!institucion || exportando) return;
    setExportando(formato);
    try {
      await exportarFicha(formato, institucion, textosExportar);
    } catch (e) {
      avisar(e instanceof ErrorExportacion ? e.message : textosExportar.t('error'), 'error');
      if (!(e instanceof ErrorExportacion)) console.error(e);
    } finally {
      setExportando(null);
    }
  };

  const r = institucion ? resumenCriterios(institucion) : null;

  // Flechas izquierda/derecha entre pestañas (patrón WAI-ARIA de pestañas).
  const teclaPestana = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const siguiente: Pestana = pestana === 'criterios' ? 'documentos' : 'criterios';
    setPestana(siguiente);
    document.getElementById(`${base}-tab-${siguiente}`)?.focus();
  };

  return (
    <Dialogo abierto={institucion !== null} onCerrar={cerrar} tituloId={tituloId} className="dialogo-ficha">
      {institucion && r ? (
        <div className="institutional-modal-content">
          <button type="button" className="ficha-cerrar" aria-label={t('cerrar')} onClick={cerrar}>
            <i className="fas fa-times" aria-hidden="true" />
          </button>

          <div className="ficha-encabezado">
            <div>
              <span className="badge badge-neutro">{institucion.sector || t('sectorPorDefecto')}</span>
              <h2 id={tituloId} className="ficha-nombre">{institucion.nombre}</h2>
              <span className="ficha-siglas">{t('siglas', { siglas: institucion.siglas || '—' })}</span>
              <p className="ficha-vehiculos">
                <i className="fas fa-car" aria-hidden="true" /> {t.rich('vehiculos', { total: institucion.totalVehiculos ?? 0, b: (c) => <strong>{c}</strong> })}
              </p>
              <p className="ficha-nota-vehiculos">{t('notaVehiculos')}</p>
            </div>
            <div className="ficha-porcentaje">
              <div className={`ficha-porcentaje-valor ${COLOR_NIVEL[r.nivel]}`}>{dosDecimales(r.porcentaje)}%</div>
              <span>{t('cumplimiento', { cumplidos: r.cumplidos })}</span>
            </div>
          </div>

          <div className="modal-tabs" role="tablist" aria-label={t('pestanas')}>
            {(['criterios', 'documentos'] as const).map((p) => (
              <button
                key={p}
                id={`${base}-tab-${p}`}
                type="button"
                role="tab"
                aria-selected={pestana === p}
                aria-controls={`${base}-panel-${p}`}
                tabIndex={pestana === p ? 0 : -1}
                className={`modal-tab-btn${pestana === p ? ' active' : ''}`}
                onClick={() => setPestana(p)}
                onKeyDown={teclaPestana}
              >
                <i className={`fas ${p === 'criterios' ? 'fa-tasks' : 'fa-folder-open'}`} aria-hidden="true" />{' '}
                {p === 'criterios' ? t('pestanaCriterios') : t('pestanaDocumentos')}
              </button>
            ))}
          </div>

          <div id={`${base}-panel-criterios`} role="tabpanel" aria-labelledby={`${base}-tab-criterios`} hidden={pestana !== 'criterios'} className="modal-tab-content">
            <div className="ficha-subtitulo-fila">
              <h3 className="ficha-subtitulo"><i className="fas fa-clipboard-check" aria-hidden="true" /> {t('criteriosTitulo')}</h3>
              <span className={`badge-status-check ${r.cumplidos === 7 ? 'pass' : 'fail'}`}>{t('criteriosCuenta', { cumplidos: r.cumplidos })}</span>
            </div>
            <ul className="ficha-criterios">
              {CRITERIOS_VEHICULARES.map((clave, i) => {
                const c = institucion.criterios[clave];
                const estado = estadoCriterio(c);
                const ui = ESTADO_UI[estado];
                const href = safeHref(c?.docUrl);
                return (
                  <li key={clave} className="criterio-check-row">
                    <div className="criterio-texto">
                      <div className="criterio-titulo">{`${i + 1}. ${tc(`${clave}.titulo`)}`}</div>
                      <div className="criterio-descripcion">{tc(`${clave}.descripcion`)}</div>
                    </div>
                    <div className="criterio-acciones">
                      <span className={`badge-status-check ${ui.clase}`}><i className={`fas ${ui.icono}`} aria-hidden="true" /> {te(estado)}</span>
                      {href ? (
                        <EnlaceExterno href={href} className="btn-doc-link" avisoVentana={tm('abreNuevaVentana')}>
                          <i className="fas fa-external-link-alt" aria-hidden="true" /> {t('consultarDocumento')}
                        </EnlaceExterno>
                      ) : <span className="criterio-sin-doc">{t('sinDocumento')}</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div id={`${base}-panel-documentos`} role="tabpanel" aria-labelledby={`${base}-tab-documentos`} hidden={pestana !== 'documentos'} className="modal-tab-content">
            <h3 className="ficha-subtitulo"><i className="fas fa-file-alt" aria-hidden="true" /> {t('documentosTitulo')}</h3>
            <p className="ficha-documentos-descripcion">{t('documentosDescripcion')}</p>
            {institucion.documentosPublicos.length === 0 ? (
              <p className="ficha-sin-documentos">{t('sinDocumentos')}</p>
            ) : (
              <ul className="ficha-documentos">
                {institucion.documentosPublicos.map((d, i) => (
                  <li key={`${d.url}-${i}`} className="ficha-documento">
                    <div>
                      <span className="badge badge-cian">{d.tipo || t('documentoTipoPorDefecto')}</span>
                      <div className="ficha-documento-titulo">{d.titulo || t('documentoTituloPorDefecto')}</div>
                      <div className="ficha-documento-portal"><i className="fas fa-university" aria-hidden="true" /> {t('portalInformacion')}</div>
                    </div>
                    <EnlaceExterno href={d.url} className="btn-doc-link btn-doc-centrado" avisoVentana={tm('abreNuevaVentana')} sinEnlace={<span className="criterio-sin-doc">{t('sinDocumento')}</span>}>
                      <i className="fas fa-external-link-alt" aria-hidden="true" /> {t('abrirPortal')}
                    </EnlaceExterno>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="ficha-nota">
            <i className="fas fa-info-circle" aria-hidden="true" /> <strong>{t('notaTitulo')}</strong> {t('nota')}
          </div>

          <div className="ficha-pie">
            <a href={hrefPagina('canales', idioma, '#directorio')} className="btn-canales-integridad">
              <i className="fas fa-shield-alt" aria-hidden="true" /> {t('denunciar')}
            </a>
            <div className="ficha-exportar">
              <button type="button" className="btn-sm primary" disabled={exportando !== null} aria-busy={exportando === 'pdf'} onClick={() => void exportar('pdf')}>
                <i className={`fas ${exportando === 'pdf' ? 'fa-spinner fa-spin' : 'fa-file-pdf'}`} aria-hidden="true" /> {t('fichaPdf')}
              </button>
              <button type="button" className="btn-sm outline" disabled={exportando !== null} aria-busy={exportando === 'excel'} onClick={() => void exportar('excel')}>
                <i className={`fas ${exportando === 'excel' ? 'fa-spinner fa-spin' : 'fa-file-excel'}`} aria-hidden="true" /> {t('excel')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </Dialogo>
  );
}
