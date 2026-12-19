// Tu Gobierno en Números: directorio de tableros de rendición de cuentas del Organismo Ejecutivo.
// El HTML se genera al compilar (uno por idioma); el paquete `tableros` se lee en el navegador a
// través de @/lib/datos. Los textos de `editables` los puede reemplazar el panel (texts_tableros).
// Los tableros se enlazan (se abren en otra ventana); no se incrustan.
// Los textos visibles los pinta CuerpoTableros (cliente) para que reflejen los textos editados.
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { IDIOMAS, idiomaDe } from '@/i18n/idiomas';
import { CuerpoTableros } from '@/features/tableros/CuerpoTableros';
import '@/features/tableros/tableros.css';
import { ProveedorTextos } from '@/i18n/ProveedorTextos';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = idiomaDe((await params).locale);
  const t = await getTranslations({ locale, namespace: 'tableros.meta' });
  return {
    title: t('titulo'),
    description: t('descripcion'),
    alternates: {
      canonical: `/${locale}/gobierno_en_numeros/`,
      languages: Object.fromEntries(IDIOMAS.map((i) => [i, `/${i}/gobierno_en_numeros/`]))
    }
  };
}

export default async function PaginaTableros({ params }: Props) {
  const locale = idiomaDe((await params).locale);
  setRequestLocale(locale);

  return (
    <ProveedorTextos espacios={['tableros']}>
      <CuerpoTableros />
    </ProveedorTextos>
  );
}
