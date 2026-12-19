'use client';
// Tarjeta giratoria de una institución (vista "Tarjetas"): al frente, tipo, disponibilidad y canales;
// al reverso, el detalle con enlaces. La cara oculta es `inert` (no recibe foco ni la leen los
// lectores de pantalla). El mapa embebido del sitio heredado no se incluye (CSP frame-src 'none').
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { enlacesAcceso, enlacesMapa, hrefCorreo, hrefTelefono, hrefWeb, nombreConSiglas, type InstitucionDirectorio } from '@pia/datos';
import { EnlaceExterno } from '@/components/EnlaceExterno';
import { EnlacesTarjeta } from './EnlacesAcceso';

interface Props {
  institucion: InstitucionDirectorio;
  onAmpliar: (i: InstitucionDirectorio) => void;
  onCompartir: (i: InstitucionDirectorio) => void;
}

function Disponible({ valor }: { valor: string }) {
  const t = useTranslations('directorio.comun');
  return valor ? <span className="chip-active">{t('activo')}</span> : <span className="chip-inactive" aria-label={t('noDisponible')}>—</span>;
}

export function TarjetaDirectorio({ institucion: i, onAmpliar, onCompartir }: Props) {
  const t = useTranslations('directorio');
  const [girada, setGirada] = useState(false);
  const nombre = nombreConSiglas(i);
  const mapa = enlacesMapa(i.direccion);
  const correo = hrefCorreo(i.correo);
  const tel = hrefTelefono(i.telefono);
  const web = hrefWeb(i.sitioWeb);
  const nd = t('comun.noDisponible');
  const nv = t('comun.nuevaVentana');

  const insignia = (si: boolean, texto: string) => (
    <span className={`acceso-badge ${si ? 'si' : 'no'}`}>
      <i className={`fas ${si ? 'fa-check-circle' : 'fa-times-circle'}`} aria-hidden="true" /> {texto}
    </span>
  );

  return (
    <article className={`flip-card${girada ? ' flipped' : ''}`} aria-label={nombre}>
      <div className="flip-inner">
        <div className="flip-front" inert={girada}>
          <div className="card-strip">
            <h3 className="card-name">{nombre}</h3>
            <div className="card-meta">
              <span className="card-channels-badge">{i.sector}</span>
              {insignia(i.solicitudEnLinea, t('comun.solicitudCorta'))}
              {insignia(i.informacionOficio, t('comun.oficioCorta'))}
              <button type="button" className="btn-expand-card" onClick={() => onAmpliar(i)} aria-label={t('tarjeta.ampliarDe', { nombre })} title={t('tarjeta.ampliar')}>
                <i className="fas fa-expand-alt" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="card-body">
            <div className="channel-row"><div className="channel-row-left"><i className="fas fa-envelope" aria-hidden="true" /> {t('comun.correo')}</div><Disponible valor={i.correo} /></div>
            <div className="channel-row"><div className="channel-row-left"><i className="fas fa-phone-alt" aria-hidden="true" /> {t('comun.telefono')}</div><Disponible valor={i.telefono} /></div>
            <div className="channel-row">
              <div className="channel-row-left"><i className="fas fa-clock" aria-hidden="true" /> {t('comun.horario')}</div>
              {i.horario ? <span className="chip-active">{i.horario}</span> : <span className="chip-inactive" aria-label={nd}>—</span>}
            </div>
          </div>
          <div className="card-foot-row">
            <button type="button" className="btn-flip-card" onClick={() => setGirada(true)} aria-label={t('tarjeta.verDetallesDe', { nombre })}>
              {t('tarjeta.verDetalles')} <i className="fas fa-arrow-right" aria-hidden="true" />
            </button>
            <button type="button" className="btn-expand-card-foot" onClick={() => onAmpliar(i)} aria-label={t('tarjeta.ampliarDe', { nombre })}>
              <i className="fas fa-expand-alt" aria-hidden="true" /> {t('tarjeta.ampliar')}
            </button>
          </div>
        </div>

        <div className="flip-back" inert={!girada}>
          <div className="card-strip">
            <div className="card-name" aria-hidden="true">{nombre}</div>
            <div className="card-meta"><span className="card-channels-badge">{i.sector}</span></div>
          </div>
          <dl className="back-body">
            <div className="detail-row"><dt className="detail-label">{t('comun.direccion')}</dt><dd className="detail-val">{i.direccion || nd}</dd></div>
            <div className="detail-row"><dt className="detail-label">{t('comun.correo')}</dt><dd className="detail-val">{correo ? <a href={correo}>{i.correo}</a> : (i.correo || nd)}</dd></div>
            <div className="detail-row"><dt className="detail-label">{t('comun.telefono')}</dt><dd className="detail-val">{tel ? <a href={tel}>{i.telefono}</a> : (i.telefono || nd)}</dd></div>
            <div className="detail-row"><dt className="detail-label">{t('comun.horarioAtencion')}</dt><dd className="detail-val">{i.horario || nd}</dd></div>
            <div className="detail-row"><dt className="detail-label">{t('comun.sitioWeb')}</dt><dd className="detail-val">{web ? <EnlaceExterno href={web} avisoVentana={nv}>{i.sitioWeb}</EnlaceExterno> : nd}</dd></div>
            <div className="detail-row">
              <dt className="detail-label"><i className="fas fa-laptop-code" aria-hidden="true" /> {t('comun.solicitudLinea')}</dt>
              <dd className="detail-val"><EnlacesTarjeta tipo="solicitud" enlaces={enlacesAcceso(i.enlacesSolicitud, i.solicitudEnLinea, i.sitioWeb)} declarado={i.solicitudEnLinea} /></dd>
            </div>
            <div className="detail-row">
              <dt className="detail-label"><i className="fas fa-file-invoice" aria-hidden="true" /> {t('comun.infoOficio')}</dt>
              <dd className="detail-val"><EnlacesTarjeta tipo="oficio" enlaces={enlacesAcceso(i.enlacesOficio, i.informacionOficio, i.sitioWeb)} declarado={i.informacionOficio} /></dd>
            </div>
            {mapa ? (
              <div className="map-links">
                <EnlaceExterno href={mapa.waze} className="map-link" avisoVentana={nv}><i className="fab fa-waze" aria-hidden="true" /> {t('comun.waze')}</EnlaceExterno>
                <EnlaceExterno href={mapa.google} className="map-link" avisoVentana={nv}><i className="fas fa-map-marked-alt" aria-hidden="true" /> {t('comun.googleMaps')}</EnlaceExterno>
              </div>
            ) : null}
          </dl>
          <div className="back-foot">
            <button type="button" className="btn-share" onClick={() => onCompartir(i)} aria-label={t('comun.compartirDe', { nombre })}>
              <i className="fab fa-whatsapp" aria-hidden="true" /> {t('comun.compartir')}
            </button>
            <button type="button" className="btn-back-card" onClick={() => setGirada(false)}>
              <i className="fas fa-arrow-left" aria-hidden="true" /> {t('tarjeta.regresar')}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
