// Portada del Portal de Integridad Activa. El HTML se genera al compilar (uno por idioma); las
// métricas, fondos, textos editados y visibilidad de páginas se leen en el navegador (un paquete
// por sección). La portada no está en `pages_visibility`: siempre visible.
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { IDIOMAS, idiomaDe } from '@/i18n/idiomas';
import { HeroeInicio } from '@/features/inicio/HeroeInicio';
import { CintaMetricas } from '@/features/inicio/CintaMetricas';
import { SeccionPortal } from '@/features/inicio/SeccionPortal';
import { SeccionComienza, SeccionFunciona, SeccionObtienes, SeccionPrincipios } from '@/features/inicio/SeccionesFijas';
import { CarruselPlataformas } from '@/features/inicio/CarruselPlataformas';
import { CarruselProfundidad } from '@/features/inicio/CarruselProfundidad';
import '@/features/inicio/inicio.css';
import { ProveedorTextos } from '@/i18n/ProveedorTextos';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = idiomaDe((await params).locale);
  const t = await getTranslations({ locale, namespace: 'inicio.meta' });
  return {
    title: t('titulo'),
    description: t('descripcion'),
    alternates: {
      canonical: `/${locale}/`,
      languages: Object.fromEntries(IDIOMAS.map((i) => [i, `/${i}/`]))
    }
  };
}

export default async function PaginaInicio({ params }: Props) {
  const locale = idiomaDe((await params).locale);
  setRequestLocale(locale);

  return (
    <ProveedorTextos espacios={['inicio']}>
    <main id="contenido" tabIndex={-1} className="pagina-inicio">
      <HeroeInicio />
      <CintaMetricas />
      <div className="container">
        <SeccionPortal />
        <SeccionComienza />
        <SeccionObtienes />
      </div>
      <CarruselPlataformas />
      <div className="container">
        <SeccionFunciona />
        <SeccionPrincipios />
        <CarruselProfundidad />
      </div>
    </main>
    </ProveedorTextos>
  );
}
