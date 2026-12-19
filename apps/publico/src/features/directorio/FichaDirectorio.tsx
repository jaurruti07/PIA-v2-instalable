'use client';
// Ficha de una institución (diálogo) con tres pestañas: información general, acceso a la
// información (enlaces, compartir, ficha PDF) y ubicación (Waze / Google Maps; sin mapa embebido
// porque la CSP no permite iframes).
import { useId, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { enlacesAcceso, enlacesMapa, hrefCorreo, hrefTelefono, hrefWeb, nombreConSiglas, type InstitucionDirectorio } from '@pia/datos';
import { Dialogo } from '@/components/Dialogo';
import { EnlaceExterno } from '@/components/EnlaceExterno';
import { Pestanas } from '@/components/listados/Pestanas';
import { EnlacesFicha } from './EnlacesAcceso';

type Pestana = 'general' | 'acceso' | 'ubicacion';

interface Props {
  institucion: InstitucionDirectorio | null;
  onCerrar: () => void;
  onCompartir: (i: InstitucionDirectorio) => void;
  onExportar: (i: InstitucionDirectorio) => Promise<void>;
}

function Dato({ etiqueta, children, completo = false }: { etiqueta: ReactNode; children: ReactNode; completo?: boolean }) {
  return (
    <div className={`modal-detail-item${completo ? ' full' : ''}`}>
      <dt className="lbl">{etiqueta}</dt>
      <dd className="val">{children}</dd>
    </div>
  );
}

function Disponibilidad({ si }: { si: boolean }) {
  const t = useTranslations('directorio.comun');
  return si
    ? <span className="estado-si"><i className="fas fa-check-circle" aria-hidden="true" /> {t('siDisponible')}</span>
    : <span className="estado-no"><i className="fas fa-times-circle" aria-hidden="true" /> {t('noDisponible')}</span>;
}

export function FichaDirectorio({ institucion: i, onCerrar, onCompartir, onExportar }: Props) {
  const t = useTranslations('directorio');
  const tituloId = useId();
  const [pestana, setPestana] = useState<Pestana>('general');
  const [exportando, setExportando] = useState(false);

  const cerrar = () => { setPestana('general'); onCerrar(); };

  let contenido: ReactNode = null;
  if (i) {
    const nd = t('comun.noDisponible');
    const nv = t('comun.nuevaVentana');
    const correo = hrefCorreo(i.correo);
    const tel = hrefTelefono(i.telefono);
    const web = hrefWeb(i.sitioWeb);
    const mapa = enlacesMapa(i.direccion);
    const sol = enlacesAcceso(i.enlacesSolicitud, i.solicitudEnLinea, i.sitioWeb);
    const ofi = enlacesAcceso(i.enlacesOficio, i.informacionOficio, i.sitioWeb);

    const exportar = async () => {
      if (exportando) return;
      setExportando(true);
      try { await onExportar(i); } finally { setExportando(false); }
    };

    contenido = (
      <div className="card-modal">
        <div className="modal-header-strip">
          <button type="button" className="modal-close-btn" aria-label={t('ficha.cerrar')} onClick={cerrar}>
            <i className="fas fa-times" aria-hidden="true" />
          </button>
          <h2 id={tituloId} className="modal-inst-name">{nombreConSiglas(i)}</h2>
          <div className="modal-meta-row"><span className="modal-badge"><i className="fas fa-layer-group" aria-hidden="true" /> {i.sector}</span></div>
        </div>
        <Pestanas<Pestana>
          etiqueta={t('ficha.pestanas')}
          activa={pestana}
          onCambiar={setPestana}
          pestanas={[
            {
              clave: 'general', titulo: t('ficha.general'), icono: 'fa-info-circle',
              contenido: (
                <dl className="modal-detail-grid">
                  <Dato etiqueta={t('ficha.nombre')}>{i.nombre}</Dato>
                  <Dato etiqueta={t('ficha.siglas')}>{i.siglas || nd}</Dato>
                  <Dato etiqueta={t('ficha.tipo')}>{i.sector}</Dato>
                  <Dato etiqueta={t('comun.correo')}>{correo ? <a href={correo}>{i.correo}</a> : (i.correo || nd)}</Dato>
                  <Dato etiqueta={t('comun.telefono')}>{tel ? <a href={tel}>{i.telefono}</a> : (i.telefono || nd)}</Dato>
                </dl>
              )
            },
            {
              clave: 'acceso', titulo: t('ficha.acceso'), icono: 'fa-door-open',
              contenido: (
                <>
                  <div className="modal-detail-section">
                    <h3 className="modal-detail-section-title"><i className="fas fa-door-open" aria-hidden="true" /> {t('ficha.mecanismos')}</h3>
                    <dl className="modal-detail-grid">
                      <Dato completo etiqueta={<><i className="fas fa-laptop-code" aria-hidden="true" /> {t('comun.solicitudLinea')}</>}>
                        <Disponibilidad si={i.solicitudEnLinea || sol.length > 0} />
                        <EnlacesFicha tipo="solicitud" enlaces={sol} />
                      </Dato>
                      <Dato completo etiqueta={<><i className="fas fa-file-invoice" aria-hidden="true" /> {t('comun.infoOficio')}</>}>
                        <Disponibilidad si={i.informacionOficio || ofi.length > 0} />
                        <EnlacesFicha tipo="oficio" enlaces={ofi} />
                      </Dato>
                      <Dato etiqueta={t('comun.sitioWeb')}>{web ? <EnlaceExterno href={web} avisoVentana={nv}>{i.sitioWeb}</EnlaceExterno> : nd}</Dato>
                      <Dato etiqueta={t('ficha.fechaActualizacion')}>{i.ultimaActualizacion || t('comun.noEspecificada')}</Dato>
                    </dl>
                  </div>
                  <div className="modal-actions-row">
                    <button type="button" className="modal-action-btn whatsapp" onClick={() => onCompartir(i)}>
                      <i className="fab fa-whatsapp" aria-hidden="true" /> {t('comun.compartir')}
                    </button>
                    <button type="button" className="modal-action-btn pdf" onClick={() => void exportar()} disabled={exportando} aria-busy={exportando}>
                      <i className={`fas ${exportando ? 'fa-spinner fa-spin' : 'fa-file-pdf'}`} aria-hidden="true" /> {exportando ? t('exportar.generando') : t('ficha.exportarPdf')}
                    </button>
                  </div>
                </>
              )
            },
            {
              clave: 'ubicacion', titulo: t('ficha.ubicacion'), icono: 'fa-map-marker-alt',
              contenido: (
                <>
                  <div className="modal-detail-section">
                    <h3 className="modal-detail-section-title"><i className="fas fa-map-marker-alt" aria-hidden="true" /> {t('comun.direccion')}</h3>
                    <dl className="modal-detail-grid">
                      <Dato completo etiqueta={t('ficha.direccionCompleta')}>{i.direccion || nd}</Dato>
                      <Dato etiqueta={t('comun.horarioAtencion')}>{i.horario || nd}</Dato>
                    </dl>
                  </div>
                  {mapa ? (
                    <>
                      <p className="nota-mapa">{t('ficha.mapaNota')}</p>
                      <div className="modal-actions-row">
                        <EnlaceExterno href={mapa.waze} className="modal-action-btn waze" avisoVentana={nv}><i className="fab fa-waze" aria-hidden="true" /> {t('comun.abrirWaze')}</EnlaceExterno>
                        <EnlaceExterno href={mapa.google} className="modal-action-btn gmaps" avisoVentana={nv}><i className="fas fa-map-marked-alt" aria-hidden="true" /> {t('comun.abrirGoogleMaps')}</EnlaceExterno>
                      </div>
                    </>
                  ) : <p className="nota-mapa">{t('ficha.mapaNoDisponible')}</p>}
                </>
              )
            }
          ]}
        />
      </div>
    );
  }

  return (
    <Dialogo abierto={i !== null} onCerrar={cerrar} tituloId={tituloId} className="dialogo-directorio">
      {contenido}
    </Dialogo>
  );
}
