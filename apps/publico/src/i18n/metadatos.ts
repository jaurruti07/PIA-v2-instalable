// Enlaces canonical y hreflang de una página (una por idioma, más x-default en español). Las URL son
// relativas: el layout fija metadataBase con el origen del entorno de la compilación.
import type { Metadata } from 'next';
import { IDIOMAS, type Idioma } from './idiomas';

/** `ruta`: sin idioma, con barra final ('' = portada, 'directorio/'…). */
export function alternativas(locale: Idioma, ruta: string): NonNullable<Metadata['alternates']> {
  return {
    canonical: `/${locale}/${ruta}`,
    languages: { ...Object.fromEntries(IDIOMAS.map((i) => [i, `/${i}/${ruta}`])), 'x-default': `/es/${ruta}` }
  };
}
