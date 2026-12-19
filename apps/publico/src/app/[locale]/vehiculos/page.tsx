// Transparencia Vehicular: consulta pública por placa, semáforo de cumplimiento y catálogo de
// instituciones. El HTML se genera al compilar (uno por idioma); los datos se leen en el navegador
// a través de @/lib/datos (un paquete por sección, un documento por placa consultada).
// Los textos visibles los pinta CuerpoVehiculos (cliente) para que reflejen los textos editados.
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { IDIOMAS, idiomaDe } from '@/i18n/idiomas';
import { CuerpoVehiculos } from '@/features/vehiculos/CuerpoVehiculos';
import '@/features/vehiculos/vehiculos.css';
import { ProveedorTextos } from '@/i18n/ProveedorTextos';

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

  return (
    <ProveedorTextos espacios={['vehiculos', 'escaner', 'exportar']}>
      <CuerpoVehiculos />
    </ProveedorTextos>
  );
}
