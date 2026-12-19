'use client';
// Enlaces de "Solicitud en línea" e "Información de oficio" de una institución (solo http/https
// validados por enlacesAcceso). Variante compacta para la tarjeta y detallada para la ficha.
import { useTranslations } from 'next-intl';
import { enlaceCorto } from '@pia/datos';
import { EnlaceExterno } from '@/components/EnlaceExterno';

type Tipo = 'solicitud' | 'oficio';

/** Tarjeta: "Abrir Solicitud en Línea" o "Solicitud en Línea #n"; sin enlaces, Sí/No disponible. */
export function EnlacesTarjeta({ tipo, enlaces, declarado }: { tipo: Tipo; enlaces: readonly string[]; declarado: boolean }) {
  const t = useTranslations('directorio');
  if (enlaces.length === 0) {
    return declarado
      ? <span className="estado-si"><i className="fas fa-check-circle" aria-hidden="true" /> {t('comun.siDisponible')}</span>
      : <span className="estado-no"><i className="fas fa-times-circle" aria-hidden="true" /> {t('comun.noDisponible')}</span>;
  }
  return (
    <span className="enlaces-tarjeta">
      {enlaces.map((url, n) => (
        <EnlaceExterno key={url} href={url} className="enlace-tarjeta" avisoVentana={t('comun.nuevaVentana')}>
          <i className="fas fa-external-link-alt" aria-hidden="true" />{' '}
          {enlaces.length > 1
            ? t(tipo === 'solicitud' ? 'tarjeta.solicitudN' : 'tarjeta.oficioN', { numero: n + 1 })
            : t(tipo === 'solicitud' ? 'tarjeta.abrirSolicitud' : 'tarjeta.abrirOficio')}
        </EnlaceExterno>
      ))}
    </span>
  );
}

/** Ficha: lista de botones "<Tipo> #n: dominio/ruta…". */
export function EnlacesFicha({ tipo, enlaces }: { tipo: Tipo; enlaces: readonly string[] }) {
  const t = useTranslations('directorio');
  if (enlaces.length === 0) return <div className="sin-enlaces">{t('ficha.sinEnlaces')}</div>;
  const etiqueta = t(tipo === 'solicitud' ? 'comun.solicitudCorta' : 'comun.oficioCorta');
  return (
    <div className="acceso-links-container">
      {enlaces.map((url, n) => (
        <EnlaceExterno key={url} href={url} className="acceso-link-btn" title={url} avisoVentana={t('comun.nuevaVentana')}>
          <i className={`fas ${tipo === 'solicitud' ? 'fa-globe' : 'fa-folder-open'}`} aria-hidden="true" />
          <span className="acceso-link-etiqueta">{t('ficha.enlaceN', { tipo: etiqueta, numero: n + 1 })}:</span>
          <span className="acceso-link-url">{enlaceCorto(url)}</span>
          <i className="fas fa-external-link-alt acceso-link-icono" aria-hidden="true" />
        </EnlaceExterno>
      ))}
    </div>
  );
}
