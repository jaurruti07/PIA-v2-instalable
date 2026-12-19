// Transparencia Vehicular: consulta pública por placa, semáforo de cumplimiento y catálogo de
// instituciones. El HTML se genera al compilar (uno por idioma); los datos se leen en el navegador
// a través de @/lib/datos (un paquete por sección, un documento por placa consultada).
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PaginaControlada } from '@/components/PaginaControlada';
import { FondoHeroe, type Fondo } from '@/components/FondoHeroe';
import { IDIOMAS, idiomaDe } from '@/i18n/idiomas';
import { BusquedaPlaca } from '@/features/vehiculos/BusquedaPlaca';
import { Catalogo } from '@/features/vehiculos/Catalogo';
import { Semaforo } from '@/features/vehiculos/Semaforo';
import { SeccionesInformativas } from '@/features/vehiculos/SeccionesInformativas';
import '@/features/vehiculos/vehiculos.css';
import { ProveedorTextos } from '@/i18n/ProveedorTextos';

// Fondos por defecto (los mismos del sitio heredado); el panel los reemplaza con `ui_config`.
const FONDOS: readonly Fondo[] = [
  { url: '/img/vehiculosOficiales.png', titulo: '' },
  { url: '/img/vehiculo1.jpg', titulo: '' },
  { url: '/img/vehiculos2.jpg', titulo: '' },
  { url: '/img/vehiculos3.jpg', titulo: '' },
  { url: '/img/vehiculos4.png', titulo: '' }
];

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = idiomaDe((await params).locale);
  const t = await getTranslations({ locale, namespace: 'vehiculos.meta' });
  return {
    title: t('titulo'),
    description: t('descripcion'),
    alternates: {
      canonical: `/${locale}/vehiculos/`,
      languages: Object.fromEntries(IDIOMAS.map((i) => [i, `/${i}/vehiculos/`]))
    }
  };
}

export default async function PaginaVehiculos({ params }: Props) {
  const locale = idiomaDe((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'vehiculos' });

  return (
    <ProveedorTextos espacios={['vehiculos', 'escaner', 'exportar']}>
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

        <SeccionesInformativas idioma={locale} />
      </main>
    </PaginaControlada>
    </ProveedorTextos>
  );
}
