'use client';
// Tarjeta de un tablero (vista de tarjetas o de lista).
import { useTranslations } from 'next-intl';
import { enlaceTablero, type Tablero } from '@pia/datos';
import { EnlaceExterno } from '@/components/EnlaceExterno';

interface Props {
  tablero: Tablero;
  onDetalles: (t: Tablero) => void;
  onCompartir: (t: Tablero) => void;
}

export function TarjetaTablero({ tablero: tab, onDetalles, onCompartir }: Props) {
  const t = useTranslations('tableros');
  const enlace = enlaceTablero(tab);
  const nombre = tab.dependencia || tab.nombre_institucion;
  const idTitulo = `tablero-${tab.id}`;
  return (
    <article className="dir-card" aria-labelledby={idTitulo}>
      <div className="card-strip">
        {tab.siglas ? <div className="card-siglas">{tab.siglas}</div> : null}
        <h3 className="card-name" id={idTitulo}>{tab.nombre_institucion}</h3>
        {tab.dependencia ? (
          <div className="card-dependencia"><i className="fas fa-sitemap" aria-hidden="true" /><span>{tab.dependencia}</span></div>
        ) : null}
        <div className="card-meta">
          <span className="card-tipo">{t(`tipos.${tab.tipo_dependencia}`)}</span>
          <span className={`card-estado ${tab.estado === 'Disponible' ? 'disponible' : 'no-disponible'}`}>{tab.estado || t('tarjeta.estadoNoDisponible')}</span>
        </div>
      </div>
      <div className="card-body">
        {tab.descripcion ? <p className="desc">{tab.descripcion}</p> : null}
        <p className="fecha">
          <i className="fas fa-calendar-alt" aria-hidden="true" /> {t('tarjeta.actualizacion', { fecha: tab.fecha_actualizacion || t('tarjeta.sinFecha') })}
        </p>
        <div className="card-actions">
          <EnlaceExterno
            href={enlace}
            className="btn-card btn-card-primary"
            avisoVentana={t('tarjeta.nuevaVentana')}
            sinEnlace={<span className="btn-card btn-card-primary btn-card-inactivo"><i className="fas fa-link" aria-hidden="true" /> {t('tarjeta.sinEnlace')}</span>}
          >
            <i className="fas fa-external-link-alt" aria-hidden="true" /> {t('tarjeta.consultar')}
            <span className="sr-only">: {nombre}</span>
          </EnlaceExterno>
          <button type="button" className="btn-card btn-card-outline" aria-label={t('tarjeta.detallesDe', { nombre })} onClick={() => onDetalles(tab)}>
            <i className="fas fa-info-circle" aria-hidden="true" /> {t('tarjeta.detalles')}
          </button>
          <button type="button" className="btn-card btn-card-share" aria-label={t('tarjeta.compartirDe', { nombre })} onClick={() => onCompartir(tab)}>
            <i className="fab fa-whatsapp" aria-hidden="true" /> {t('tarjeta.compartir')}
          </button>
        </div>
      </div>
    </article>
  );
}
