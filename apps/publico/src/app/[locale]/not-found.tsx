// Página 404 dentro de un idioma.
import { getTranslations } from 'next-intl/server';

export default async function NoEncontrada() {
  const t = await getTranslations('comun.errores');
  return (
    <main id="contenido" className="pagina-no-encontrada container">
      <h1>404</h1>
      <p>{t('noEncontrada')}</p>
      <p><a href="/">pia.gob.gt</a></p>
    </main>
  );
}
