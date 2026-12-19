'use client';
// Ficha de detalle de un tablero (diálogo modal): datos, enlace, exportar a PDF, copiar enlace y compartir.
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { enlaceTablero, type Tablero } from '@pia/datos';
import { useAvisos } from '@/components/Avisos';
import { Dialogo } from '@/components/Dialogo';
import { EnlaceExterno } from '@/components/EnlaceExterno';
import { exportarFichaPdf, type Traductor } from './exportaciones';

interface Props {
  tablero: Tablero | null;
  onCerrar: () => void;
  onCompartir: (t: Tablero) => void;
}

export function DetalleTablero({ tablero: tab, onCerrar, onCompartir }: Props) {
  const t = useTranslations('tableros');
  const idioma = useLocale();
  const avisar = useAvisos();
  const [exportando, setExportando] = useState(false);
  const tExportar: Traductor = (clave, valores) => t(`exportar.${clave}` as Parameters<typeof t>[0], valores);

  const enlace = tab ? enlaceTablero(tab) : '';
  const unidad = tab?.dependencia.trim() ?? '';

  const exportar = async () => {
    if (!tab || exportando) return;
    setExportando(true);
    try {
      await exportarFichaPdf(tab, tExportar, idioma);
    } catch (e) {
      avisar(t('exportar.error'), 'error');
      console.error(e);
    } finally {
      setExportando(false);
    }
  };

  const copiar = async () => {
    if (!enlace) { avisar(t('compartir.sinEnlaceCopiar')); return; }
    try {
      await navigator.clipboard.writeText(enlace);
      avisar(t('compartir.enlaceCopiado'));
    } catch {
      avisar(t('compartir.error'), 'error');
    }
  };

  return (
    <Dialogo abierto={tab !== null} onCerrar={onCerrar} tituloId="detalle-tablero-titulo" className="card-modal">
      {tab ? (
        <>
          <div className="modal-header-strip">
            <button type="button" className="modal-close-btn" aria-label={t('detalle.cerrar')} onClick={onCerrar}><i className="fas fa-times" aria-hidden="true" /></button>
            <h2 className="modal-inst-name" id="detalle-tablero-titulo">{tab.nombre_institucion + (tab.siglas ? ` (${tab.siglas})` : '')}</h2>
            <div className="modal-meta-row">
              <span className="modal-badge"><i className="fas fa-tag" aria-hidden="true" /> {t(`tipos.${tab.tipo_dependencia}`)}</span>
              {unidad ? <span className="modal-tipo-badge"><i className="fas fa-sitemap" aria-hidden="true" /> {unidad}</span> : null}
              <span className={`modal-tipo-badge${tab.estado === 'Disponible' ? ' modal-badge' : ''}`}>{tab.estado || '—'}</span>
            </div>
          </div>
          <div className="modal-body">
            <dl className="modal-detail-grid">
              <div className="modal-detail-item"><dt className="lbl">{t('detalle.institucion')}</dt><dd className="val">{tab.nombre_institucion}</dd></div>
              <div className="modal-detail-item"><dt className="lbl">{t('detalle.siglas')}</dt><dd className="val">{tab.siglas || '—'}</dd></div>
              <div className="modal-detail-item"><dt className="lbl">{t('detalle.tipo')}</dt><dd className="val">{t(`tipos.${tab.tipo_dependencia}`)}</dd></div>
              {unidad ? <div className="modal-detail-item"><dt className="lbl">{t('detalle.unidad')}</dt><dd className="val">{unidad}</dd></div> : null}
              <div className="modal-detail-item full"><dt className="lbl">{t('detalle.descripcion')}</dt><dd className="val">{tab.descripcion || t('detalle.noDisponible')}</dd></div>
              <div className="modal-detail-item"><dt className="lbl">{t('detalle.fecha')}</dt><dd className="val">{tab.fecha_actualizacion || '—'}</dd></div>
              <div className="modal-detail-item"><dt className="lbl">{t('detalle.estado')}</dt><dd className="val">{tab.estado || '—'}</dd></div>
              <div className="modal-detail-item full">
                <dt className="lbl">{t('detalle.url')}</dt>
                <dd className="val">
                  <EnlaceExterno href={enlace} avisoVentana={t('tarjeta.nuevaVentana')} sinEnlace={t('detalle.noDisponible')}>{enlace}</EnlaceExterno>
                </dd>
              </div>
            </dl>
            <div className="modal-actions-row">
              <EnlaceExterno href={enlace} className="modal-action-btn primary" avisoVentana={t('tarjeta.nuevaVentana')}>
                <i className="fas fa-external-link-alt" aria-hidden="true" /> {t('detalle.abrir')}
              </EnlaceExterno>
              <button type="button" className="modal-action-btn pdf" disabled={exportando} aria-busy={exportando} onClick={() => void exportar()}>
                <i className={`fas ${exportando ? 'fa-spinner fa-spin' : 'fa-file-pdf'}`} aria-hidden="true" /> {t('detalle.exportarPdf')}
              </button>
              <button type="button" className="modal-action-btn outline" onClick={() => void copiar()}>
                <i className="fas fa-copy" aria-hidden="true" /> {t('detalle.copiar')}
              </button>
              <button type="button" className="modal-action-btn whatsapp" onClick={() => onCompartir(tab)}>
                <i className="fab fa-whatsapp" aria-hidden="true" /> {t('detalle.compartir')}
              </button>
            </div>
          </div>
        </>
      ) : null}
    </Dialogo>
  );
}
