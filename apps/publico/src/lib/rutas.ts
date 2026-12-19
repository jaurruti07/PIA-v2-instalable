// Mapa único de páginas del portal y de enlaces externos del menú y el pie.
//
// `migrada: true` significa que la página ya existe en este sitio (Next) bajo /<idioma>/<ruta>/.
// Las no migradas enlazan a la página heredada (ruta absoluta sin idioma) hasta que se migren:
// al migrar una página basta con cambiar su `migrada` a true.
import type { PageKey } from '@pia/datos';

export type ClavePagina = PageKey | 'inicio';

export interface PaginaPortal {
  /** Ruta sin idioma, con barra final (trailingSlash). */
  ruta: string;
  migrada: boolean;
  /** Clave en `pages_visibility` (las páginas que el panel puede ocultar). */
  visibilidad?: PageKey;
}

export const PAGINAS: Readonly<Record<ClavePagina, PaginaPortal>> = {
  inicio: { ruta: '/', migrada: true },
  directorio: { ruta: '/directorio/', migrada: true, visibilidad: 'directorio' },
  vehiculos: { ruta: '/vehiculos/', migrada: true, visibilidad: 'vehiculos' },
  tableros: { ruta: '/gobierno_en_numeros/', migrada: true, visibilidad: 'tableros' },
  riesgo: { ruta: '/riesgo/', migrada: true, visibilidad: 'riesgo' },
  canales: { ruta: '/canales-por-la-integridad/', migrada: true, visibilidad: 'canales' }
};

export const ENLACES_EXTERNOS = {
  codede: 'https://accesoalejecutivo.cnc.gob.gt/home.php',
  radiografia: 'https://radiografia.pia.gob.gt/',
  acadeti: 'https://acadeti.cnc.gob.gt/',
  vigilando: 'https://vigilando.pia.gob.gt/#/inicio',
  facebook: 'https://www.facebook.com/guatemalagob/',
  instagram: 'https://www.instagram.com/guatemalagob/',
  x: 'https://x.com/GuatemalaGob/',
  youtube: 'https://www.youtube.com/@GobiernodelaRepublicadeGuatema'
} as const;

/**
 * Href de una página del portal para el idioma actual: /<idioma><ruta> si está migrada, la ruta
 * heredada si no. `ancla` se agrega tal cual (p. ej. '#directorio').
 */
export function hrefPagina(clave: ClavePagina, idioma: string, ancla = ''): string {
  const p = PAGINAS[clave];
  return (p.migrada ? `/${idioma}${p.ruta}` : p.ruta) + ancla;
}

/** Página de destino cuando la actual está oculta (la portada heredada mientras no se migre). */
export const RUTA_PORTADA = '/';

/** Página del portal según la ruta sin idioma (p. ej. '/directorio/'), entre las ya migradas. */
export function paginaDeRuta(ruta: string): ClavePagina | undefined {
  const conBarra = ruta.endsWith('/') ? ruta : `${ruta}/`;
  if (conBarra === '/') return 'inicio';
  return (Object.keys(PAGINAS) as ClavePagina[]).find((k) => k !== 'inicio' && PAGINAS[k].migrada && conBarra.startsWith(PAGINAS[k].ruta));
}
