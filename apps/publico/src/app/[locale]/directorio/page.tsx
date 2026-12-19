// Directorio: Acceso al Ejecutivo. Unidades de Acceso a la Información Pública del Organismo
// Ejecutivo con filtros, búsqueda por voz, ficha por institución y exportación. Los textos del
// encabezado y de las secciones informativas se pueden editar desde el panel («Textos e idiomas», paquetes
// i18n_*); los datos se leen en el navegador (paquete `directorio`).
// Los textos visibles los pinta CuerpoDirectorio (cliente) para que reflejen los textos editados.
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { idiomaDe } from '@/i18n/idiomas';
import { alternativas } from '@/i18n/metadatos';
import { CuerpoDirectorio } from '@/features/directorio/CuerpoDirectorio';
import '@/features/directorio/directorio.css';
import { ProveedorTextos } from '@/i18n/ProveedorTextos';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = idiomaDe((await params).locale);
  const t = await getTranslations({ locale, namespace: 'directorio.meta' });
  return {
    title: t('titulo'),
    description: t('descripcion'),
    alternates: alternativas(locale, 'directorio/')
  };
}

export default async function PaginaDirectorio({ params }: Props) {
  const locale = idiomaDe((await params).locale);
  setRequestLocale(locale);

  return (
    <ProveedorTextos espacios={['directorio']}>
      <CuerpoDirectorio />
    </ProveedorTextos>
  );
}
