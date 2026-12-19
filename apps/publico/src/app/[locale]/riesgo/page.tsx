// Riesgo en la Mira: monitoreo público de la gestión de riesgos de corrupción en el Organismo
// Ejecutivo. El HTML se genera al compilar (uno por idioma); el paquete `riesgo` se lee en el
// navegador a través de @/lib/datos (ProveedorRiesgo). Los textos de `editables` los puede
// reemplazar el panel (texts_riesgo).
// Los textos visibles los pinta CuerpoRiesgo (cliente) para que reflejen los textos editados.
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { IDIOMAS, idiomaDe } from '@/i18n/idiomas';
import { CuerpoRiesgo } from '@/features/riesgo/CuerpoRiesgo';
import '@/features/riesgo/riesgo.css';
import { ProveedorTextos } from '@/i18n/ProveedorTextos';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = idiomaDe((await params).locale);
  const t = await getTranslations({ locale, namespace: 'riesgo.meta' });
  return {
    title: t('titulo'),
    description: t('descripcion'),
    alternates: {
      canonical: `/${locale}/riesgo/`,
      languages: Object.fromEntries(IDIOMAS.map((i) => [i, `/${i}/riesgo/`]))
    }
  };
}

export default async function PaginaRiesgo({ params }: Props) {
  const locale = idiomaDe((await params).locale);
  setRequestLocale(locale);

  return (
    <ProveedorTextos espacios={['riesgo']}>
      <CuerpoRiesgo />
    </ProveedorTextos>
  );
}
