// Canales por la Integridad: canales de denuncia administrativa de las instituciones del Organismo
// Ejecutivo, con filtros, búsqueda por voz, favoritos, ficha por institución, exportación y (si el
// panel lo activa) el tablero de cumplimiento del protocolo CNC. Los textos se pueden editar desde
// el panel (`texts_canales`, solo en español); los datos se leen en el navegador (paquetes
// `canales` y `canales_settings`).
// Los textos visibles los pinta CuerpoCanales (cliente) para que reflejen los textos editados.
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { IDIOMAS, idiomaDe } from '@/i18n/idiomas';
import { CuerpoCanales } from '@/features/canales/CuerpoCanales';
import '@/features/canales/canales.css';
import { ProveedorTextos } from '@/i18n/ProveedorTextos';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = idiomaDe((await params).locale);
  const t = await getTranslations({ locale, namespace: 'canales.meta' });
  return {
    title: t('titulo'),
    description: t('descripcion'),
    alternates: {
      canonical: `/${locale}/canales-por-la-integridad/`,
      languages: Object.fromEntries(IDIOMAS.map((i) => [i, `/${i}/canales-por-la-integridad/`]))
    }
  };
}

export default async function PaginaCanales({ params }: Props) {
  const locale = idiomaDe((await params).locale);
  setRequestLocale(locale);

  return (
    <ProveedorTextos espacios={['canales']}>
      <CuerpoCanales />
    </ProveedorTextos>
  );
}
