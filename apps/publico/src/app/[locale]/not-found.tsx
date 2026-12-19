'use client';
// Página 404 dentro de un idioma. Componente de cliente: el texto sale del NextIntlClientProvider
// del diseño (espacio `comun`) para que refleje los textos editados desde el panel.
import { useTranslations } from 'next-intl';

export default function NoEncontrada() {
  const t = useTranslations('comun.errores');
  return (
    <main id="contenido" className="pagina-no-encontrada container">
      <h1>404</h1>
      <p>{t('noEncontrada')}</p>
      <p><a href="/">pia.gob.gt</a></p>
    </main>
  );
}
