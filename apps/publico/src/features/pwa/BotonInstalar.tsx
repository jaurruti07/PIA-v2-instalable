'use client';
// Botón «Instalar aplicación PIA» (portada y pie, como el heredado). En la aplicación instalada, el de
// la portada se oculta y el del pie queda deshabilitado con «PIA instalada».
import { useTranslations } from 'next-intl';
import { useAvisos } from '@/components/Avisos';
import { visitas } from '@/lib/datos';
import { instalarPwa, usePwa } from './estadoPwa';

interface Props {
  ubicacion: 'portada' | 'pie';
  className: string;
}

export function BotonInstalar({ ubicacion, className }: Props) {
  const t = useTranslations('comun.pwa');
  const avisar = useAvisos();
  const { enAplicacion, instalada } = usePwa();

  if (enAplicacion && ubicacion === 'portada') return null;

  const texto = enAplicacion || (instalada && ubicacion === 'pie') ? t('instaladaCorta') : instalada ? t('instalada') : t('instalar');
  const icono = instalada || enAplicacion ? 'fas fa-check-circle' : 'fas fa-download';

  return (
    <button
      type="button"
      className={`${className}${instalada || enAplicacion ? ' instalada' : ''}`}
      data-pia-instalar={ubicacion}
      disabled={enAplicacion}
      onClick={() => {
        void instalarPwa().then((r) => {
          visitas().evento('instalar', { detalle: r });
          if (r === 'en-aplicacion') avisar(t('yaEnAplicacion'));
        });
      }}
    >
      <i className={icono} aria-hidden="true" /> <span>{texto}</span>
    </button>
  );
}
