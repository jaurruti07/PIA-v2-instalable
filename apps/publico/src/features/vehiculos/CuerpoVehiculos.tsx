'use client';
// Cuerpo de la página de Transparencia Vehicular. Es componente de cliente para que sus textos
// salgan del NextIntlClientProvider y reflejen los textos editados desde el panel (los que se leen
// en el servidor quedan fijos en el HTML compilado).
import { useTranslations } from 'next-intl';
import { PaginaControlada } from '@/components/PaginaControlada';
import { FondoHeroe, type Fondo } from '@/components/FondoHeroe';
import { BusquedaPlaca } from '@/features/vehiculos/BusquedaPlaca';
import { Catalogo } from '@/features/vehiculos/Catalogo';
import { Semaforo } from '@/features/vehiculos/Semaforo';
import { SeccionesInformativas } from '@/features/vehiculos/SeccionesInformativas';

// Fondos por defecto (los mismos del sitio heredado); el panel los reemplaza con `ui_config`.
const FONDOS: readonly Fondo[] = [
  { url: '/img/vehiculosOficiales.png', titulo: '' },
  { url: '/img/vehiculo1.jpg', titulo: '' },
  { url: '/img/vehiculos2.jpg', titulo: '' },
  { url: '/img/vehiculos3.jpg', titulo: '' },
  { url: '/img/vehiculos4.png', titulo: '' }
];

export function CuerpoVehiculos() {
  const t = useTranslations('vehiculos');

  return (
    <PaginaControlada pagina="vehiculos">
      <main id="contenido" tabIndex={-1}>
        <section className="search-hero" aria-labelledby="vehiculos-titulo">
          <FondoHeroe modulo="vehiculos" porDefecto={FONDOS} />
          <div className="container search-hero-inner">
            <div className="badge"><span /> {t('heroe.insignia')}</div>
            <h1 id="vehiculos-titulo">{t('heroe.tituloInicio')} <em>{t('heroe.tituloEnfasis')}</em></h1>
            <p className="sub">{t('heroe.subtitulo')}</p>
            <BusquedaPlaca />
          </div>
        </section>

        <section className="compliance-section" aria-labelledby="cumplimiento-titulo">
          <div className="container">
            <div className="section-header">
              <div className="tag"><span /> {t('cumplimiento.etiqueta')}</div>
              <h2 id="cumplimiento-titulo">{t('cumplimiento.titulo')}</h2>
              <p>{t('cumplimiento.descripcion')}</p>
            </div>
            <Semaforo />
          </div>
        </section>

        <section className="catalog-section" aria-labelledby="catalogo-titulo">
          <div className="container">
            <div className="section-header section-header-izquierda">
              <div className="tag"><span /> {t('catalogo.etiqueta')}</div>
              <h2 id="catalogo-titulo">{t('catalogo.tituloInicio')} <em>{t('catalogo.tituloEnfasis')}</em></h2>
              <p>{t('catalogo.descripcion')}</p>
            </div>
            <Catalogo />
          </div>
        </section>

        <SeccionesInformativas />
      </main>
    </PaginaControlada>
  );
}
