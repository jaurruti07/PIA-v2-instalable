'use client';
// Ficha de una institución (diálogo) con tres pestañas: canales (estado Activo/N/D de cada uno),
// información completa (datos generales y de contacto, compartir y ficha PDF) y ubicación (Waze /
// Google Maps; sin mapa embebido porque la CSP no permite iframes).
import { useId, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { canalNoDisponible, enlacesMapa, type CanalInstitucion } from '@pia/datos';
import { Dialogo } from '@/components/Dialogo';
import { EnlaceExterno } from '@/components/EnlaceExterno';
import { Pestanas } from '@/components/listados/Pestanas';
import { BotonFavorito } from './TarjetaCanal';
import { ValorCanal, type TipoCanal } from './ValorCanal';

type Pestana = 'canales' | 'detalles' | 'ubicacion';

interface Props {
  institucion: CanalInstitucion | null;
  mostrarProtocolo: boolean;
  favorito: boolean;
  onFavorito: (nombre: string) => void;
  onCerrar: () => void;
  onCompartir: (i: CanalInstitucion) => void;
  onExportar: (i: CanalInstitucion) => Promise<void>;
}

function Dato({ etiqueta, valor, tipo = 'texto', completo = false }: { etiqueta: string; valor: string; tipo?: TipoCanal; completo?: boolean }) {
  return (
    <div className={`modal-detail-item${completo ? ' full' : ''}${canalNoDisponible(valor) ? ' is-unavailable' : ''}`}>
      <dt className="lbl">{etiqueta}</dt>
      <dd className="val"><ValorCanal tipo={tipo} valor={valor} /></dd>
    </div>
  );
}

function TarjetaCanalModal({ icono, etiqueta, valor, tipo }: { icono: string; etiqueta: string; valor: string; tipo: TipoCanal }) {
  const t = useTranslations('canales.comun');
  const hay = !canalNoDisponible(valor);
  const texto: ReactNode = tipo === 'formulario' ? t('abrirFormulario') : undefined;
  return (
    <li className={`modal-channel-card ${hay ? 'has-channel' : 'no-channel'}`}>
      <span className={`modal-channel-status ${hay ? 'status-active' : 'status-inactive'}`}>{hay ? t('activo') : t('nd')}</span>
      <div className="modal-channel-icon" aria-hidden="true"><i className={`fas ${icono}`} /></div>
      <div className="modal-channel-info">
        <div className="modal-channel-label">{etiqueta}</div>
        <div className="modal-channel-val"><ValorCanal tipo={tipo} valor={valor} textoFormulario={texto} /></div>
      </div>
    </li>
  );
}

export function FichaCanal({ institucion: i, mostrarProtocolo, favorito, onFavorito, onCerrar, onCompartir, onExportar }: Props) {
  const t = useTranslations('canales');
  const tituloId = useId();
  const [pestana, setPestana] = useState<Pestana>('canales');
  const [exportando, setExportando] = useState(false);
  const cerrar = () => { setPestana('canales'); onCerrar(); };

  let contenido: ReactNode = null;
  if (i) {
    const mapa = enlacesMapa(i.ubicacion || i.direccion);
    const nv = t('comun.nuevaVentana');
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
          <h2 id={tituloId} className="modal-inst-name">{i.institucion}</h2>
          <div className="modal-meta-row">
            <span className="modal-badge"><i className="fas fa-broadcast-tower" aria-hidden="true" /> {t('comun.canalesN', { total: i.canales })}</span>
            {i.tipo ? <span className="modal-tipo-badge">{i.tipo}</span> : null}
            <BotonFavorito nombre={i.institucion} activo={favorito} onFavorito={onFavorito} className="modal-fav-btn" />
          </div>
        </div>
        <Pestanas<Pestana>
          etiqueta={t('ficha.pestanas')}
          activa={pestana}
          onCambiar={setPestana}
          pestanas={[
            {
              clave: 'canales', titulo: t('ficha.canales'), icono: 'fa-broadcast-tower',
              contenido: (
                <ul className="modal-channels-grid">
                  <TarjetaCanalModal icono="fa-phone-alt" etiqueta={t('comun.telefono')} valor={i.telefono} tipo="telefono" />
                  <TarjetaCanalModal icono="fa-envelope" etiqueta={t('comun.correo')} valor={i.correo} tipo="correo" />
                  <TarjetaCanalModal icono="fa-globe" etiqueta={t('comun.formulario')} valor={i.formulario} tipo="formulario" />
                  <TarjetaCanalModal icono="fa-building" etiqueta={t('comun.atencionPresencial')} valor={i.tipocom} tipo="texto" />
                  <TarjetaCanalModal icono="fa-comment-dots" etiqueta={t('comun.otro')} valor={i.otro} tipo="texto" />
                </ul>
              )
            },
            {
              clave: 'detalles', titulo: t('ficha.detalles'), icono: 'fa-info-circle',
              contenido: (
                <>
                  <div className="modal-detail-section">
                    <h3 className="modal-detail-section-title"><i className="fas fa-info-circle" aria-hidden="true" /> {t('ficha.datosGenerales')}</h3>
                    <dl className="modal-detail-grid">
                      <Dato etiqueta={t('ficha.tipo')} valor={i.tipo} />
                      <Dato etiqueta={t('ficha.canalesHabilitados')} valor={String(i.canales)} />
                      <Dato etiqueta={t('ficha.tipoComunicacion')} valor={i.tipocom} />
                      <Dato etiqueta={t('comun.horarioAtencion')} valor={i.horario} />
                      {mostrarProtocolo ? <Dato etiqueta={t('comun.protocolo')} valor={i.protocolo ? t('comun.si') : t('comun.no')} /> : null}
                    </dl>
                  </div>
                  <div className="modal-detail-section">
                    <h3 className="modal-detail-section-title"><i className="fas fa-broadcast-tower" aria-hidden="true" /> {t('ficha.datosContacto')}</h3>
                    <dl className="modal-detail-grid">
                      <Dato etiqueta={t('comun.telefono')} valor={i.telefono} tipo="telefono" />
                      <Dato etiqueta={t('comun.correo')} valor={i.correo} tipo="correo" />
                      <Dato etiqueta={t('comun.formulario')} valor={i.formulario} tipo="formulario" />
                      <Dato etiqueta={t('comun.otro')} valor={i.otro} />
                      <Dato etiqueta={t('comun.direccion')} valor={i.direccion} completo />
                    </dl>
                  </div>
                  <div className="modal-actions-row">
                    <button type="button" className="modal-action-btn whatsapp" onClick={() => onCompartir(i)}>
                      <i className="fab fa-whatsapp" aria-hidden="true" /> {t('ficha.compartirWhatsapp')}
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
                      <Dato etiqueta={t('ficha.direccionCompleta')} valor={i.direccion} completo />
                      <Dato etiqueta={t('comun.horario')} valor={i.horario} />
                    </dl>
                  </div>
                  {mapa ? (
                    <>
                      <p className="nota-mapa">{t('ficha.mapaNota')}</p>
                      <div className="modal-actions-row">
                        <EnlaceExterno href={mapa.waze} className="modal-action-btn waze" avisoVentana={nv}><i className="fab fa-waze" aria-hidden="true" /> {t('comun.abrirWaze')}</EnlaceExterno>
                        <EnlaceExterno href={mapa.google} className="modal-action-btn gmaps" avisoVentana={nv}><i className="fas fa-map-marked-alt" aria-hidden="true" /> {t('comun.googleMaps')}</EnlaceExterno>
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
    <Dialogo abierto={i !== null} onCerrar={cerrar} tituloId={tituloId} className="dialogo-canales">
      {contenido}
    </Dialogo>
  );
}
