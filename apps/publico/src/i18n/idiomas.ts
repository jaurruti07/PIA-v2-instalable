// Idiomas del sitio público. El español es el idioma por defecto y el de respaldo: toda clave que
// falte en otro idioma se muestra en español (ver request.ts).
//
// Para agregar un idioma: añadirlo aquí, crear messages/<código>/ con los archivos que se tengan
// traducidos (los que falten caen al español) y volver a compilar. Ver docs/migracion-next.md.

export const IDIOMAS = ['es', 'en', 'quc', 'kek', 'cak', 'mam', 'tzj', 'poh'] as const;
export type Idioma = (typeof IDIOMAS)[number];
export const IDIOMA_POR_DEFECTO: Idioma = 'es';

export interface InfoIdioma {
  /** Nombre en el propio idioma, para el selector. */
  nombre: string;
  /** Clave de idioma del paquete `multilingual` (la del sitio heredado: es, en, kiche…). */
  claveHeredada: string;
  /** Etiqueta BCP 47 para el atributo lang y la síntesis/reconocimiento de voz. */
  lang: string;
}

// Códigos ISO 639-3 para los idiomas mayas (no tienen código de dos letras).
export const INFO_IDIOMAS: Readonly<Record<Idioma, InfoIdioma>> = {
  es: { nombre: 'Español', claveHeredada: 'es', lang: 'es-GT' },
  en: { nombre: 'English', claveHeredada: 'en', lang: 'en' },
  quc: { nombre: "K'iche'", claveHeredada: 'kiche', lang: 'quc' },
  kek: { nombre: "Q'eqchi'", claveHeredada: 'qeqchi', lang: 'kek' },
  cak: { nombre: 'Kaqchikel', claveHeredada: 'kaqchikel', lang: 'cak' },
  mam: { nombre: 'Mam', claveHeredada: 'mam', lang: 'mam' },
  tzj: { nombre: "Tz'utujil", claveHeredada: 'tzutujil', lang: 'tzj' },
  poh: { nombre: "Poqomchi'", claveHeredada: 'poqomchi', lang: 'poh' }
};

export function esIdioma(valor: unknown): valor is Idioma {
  return typeof valor === 'string' && (IDIOMAS as readonly string[]).includes(valor);
}

/** Idioma de los parámetros de ruta ([locale]); generateStaticParams solo genera idiomas válidos. */
export function idiomaDe(valor: string): Idioma {
  return esIdioma(valor) ? valor : IDIOMA_POR_DEFECTO;
}
