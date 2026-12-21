'use client';
// Tarjeta de una institución en la vista "Tarjetas". En el sitio heredado el giro está desactivado
// (ENABLE_CARD_FLIP = false) y se muestra siempre la cara de datos: aquí solo se dibuja esa cara.
// El mapa embebido no se incluye (CSP frame-src 'none'); quedan los enlaces a Waze y Google Maps.
import { useTranslations } from 'next-intl';
import { canalNoDisponible, enlacesMapa, type CanalInstitucion } from '@pia/datos';
import { EnlaceExterno } from '@/components/EnlaceExterno';
import { ValorCanal, type TipoCanal } from './ValorCanal';

interface Props {
  institucion: CanalInstitucion;
  mostrarProtocolo: boolean;
  favorito: boolean;
  onFavorito: (nombre: string) => void;
  onAmpliar: (i: CanalInstitucion) => void;
  onCompartir: (i: CanalInstitucion) => void;
  onPdf: (i: CanalInstitucion) => void;
}

function InsigniaProtocolo({ si }: { si: boolean }) {
  const t = useTranslations('canales.comun');
  return (
    <span className={`protocolo-badge${si ? '' : ' no'}`}>
      <i className={`fas ${si ? 'fa-check-circle' : 'fa-times-circle'}`} aria-hidden="true" /> {t('protocolo')}
      <span className="sr-only">: {si ? t('si') : t('no')}</span>
    </span>
  );
}

export function BotonFavorito({ nombre, activo, onFavorito, className }: { nombre: string; activo: boolean; onFavorito: (n: string) => void; className: string }) {
  const t = useTranslations('canales.comun');
  return (
    <button type="button" className={className} aria-pressed={activo} aria-label={t('favoritoDe', { nombre })} title={activo ? t('favoritoQuitar') : t('favorito')} onClick={() => onFavorito(nombre)}>
      <i className={`fas fa-star${activo ? ' active' : ''}`} aria-hidden="true" />
    </button>
  );
}

export function TarjetaCanal({ institucion: i, mostrarProtocolo, favorito, onFavorito, onAmpliar, onCompartir, onPdf }: Props) {
  const t = useTranslations('canales');
  const mapa = enlacesMapa(i.ubicacion || i.direccion);
  const filas: [string, string, TipoCanal][] = [
    [t('comun.telefono'), i.telefono, 'telefono'],
    [t('comun.correo'), i.correo, 'correo'],
    [t('comun.formulario'), i.formulario, 'formulario'],
    [t('comun.atencionPresencial'), i.tipocom, 'texto'],
    [t('comun.otro'), i.otro, 'texto'],
    [t('comun.direccion'), i.direccion, 'texto'],
    [t('comun.horario'), i.horario, 'texto']
  ];

  return (
    <article className="flip-card flipped flip-disabled" aria-labelledby={`canal-${i.id}`}>
      <div className="flip-inner">
        <div className="flip-back">
          <div className="card-strip">
            <h3 className="card-name" id={`canal-${i.id}`}>{i.institucion}</h3>
            <div className="card-meta">
              <span className="card-channels-badge">{t('comun.canalesN', { total: i.canales })}</span>
              {mostrarProtocolo ? <InsigniaProtocolo si={i.protocolo} /> : null}
              <BotonFavorito nombre={i.institucion} activo={favorito} onFavorito={onFavorito} className="fav-btn" />
            </div>
            <button type="button" className="btn-expand-card" onClick={() => onAmpliar(i)} aria-label={t('tarjeta.ampliarDe', { nombre: i.institucion })} title={t('tarjeta.ampliar')}>
              <i className="fas fa-expand-alt" aria-hidden="true" />
            </button>
          </div>
          <div className="back-body">
            {/* Los enlaces de mapa quedan fuera del <dl>: solo admite grupos dt/dd. */}
            <dl className="back-lista">
              {filas.map(([etiqueta, valor, tipo]) => (
                <div key={etiqueta} className={`detail-row${canalNoDisponible(valor) ? ' is-unavailable' : ''}`}>
                  <dt className="detail-label">{etiqueta}</dt>
                  <dd className="detail-val"><ValorCanal tipo={tipo} valor={valor} /></dd>
                </div>
              ))}
            </dl>
            {mapa ? (
              <div className="map-links">
                <EnlaceExterno href={mapa.waze} className="map-link" avisoVentana={t('comun.nuevaVentana')}><i className="fab fa-waze" aria-hidden="true" /> {t('comun.waze')}</EnlaceExterno>
                <EnlaceExterno href={mapa.google} className="map-link" avisoVentana={t('comun.nuevaVentana')}><i className="fas fa-map-marked-alt" aria-hidden="true" /> {t('comun.googleMaps')}</EnlaceExterno>
              </div>
            ) : null}
          </div>
          <div className="back-foot">
            <button type="button" className="btn-share" onClick={() => onCompartir(i)} aria-label={t('comun.compartirDe', { nombre: i.institucion })}>
              <i className="fab fa-whatsapp" aria-hidden="true" /> {t('comun.compartir')}
            </button>
            <button type="button" className="btn-share btn-share-pdf" onClick={() => onPdf(i)} aria-label={t('comun.pdfDe', { nombre: i.institucion })}>
              <i className="fas fa-file-pdf" aria-hidden="true" /> {t('comun.pdf')}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
