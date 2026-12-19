// Las nueve plataformas del ecosistema PIA, en el orden de la portada heredada (carrusel de
// tarjetas y carrusel de acceso directo). Las internas dependen de `pages_visibility`.
import type { PageKey } from '@pia/datos';
import { ENLACES_EXTERNOS, PAGINAS, hrefPagina } from '@/lib/rutas';

export type ClavePlataforma =
  | 'directorio' | 'codede' | 'gobierno' | 'radiografia' | 'riesgo' | 'vehiculos' | 'acadeti' | 'canales' | 'vigilando';

/** Plataformas con textos editables en `texts_portal` (vehículos no tiene claves en el panel). */
export type ClavePlataformaEditable = Exclude<ClavePlataforma, 'vehiculos'>;

type Destino =
  | { tipo: 'pagina'; pagina: PageKey }
  | { tipo: 'externo'; enlace: 'codede' | 'radiografia' | 'acadeti' | 'vigilando' };

export interface Plataforma {
  clave: ClavePlataforma;
  /** Ícono Font Awesome (clase fa-…). */
  icono: string;
  /** Imagen de fondo de la tarjeta (archivo de /img). */
  imagen: string;
  destino: Destino;
  /** Tono del carrusel de acceso directo (data-tema). */
  tema: number;
}

export const PLATAFORMAS: readonly Plataforma[] = [
  { clave: 'directorio', icono: 'fa-folder-open', imagen: '/img/wallpaper_directorio_acceso_ejecutivo.png', destino: { tipo: 'pagina', pagina: 'directorio' }, tema: 1 },
  { clave: 'codede', icono: 'fa-file-alt', imagen: '/img/codede.png', destino: { tipo: 'externo', enlace: 'codede' }, tema: 2 },
  { clave: 'gobierno', icono: 'fa-chart-line', imagen: '/img/gobiernoNumerosWall.jpg', destino: { tipo: 'pagina', pagina: 'tableros' }, tema: 3 },
  { clave: 'radiografia', icono: 'fa-chart-pie', imagen: '/img/numeros.png', destino: { tipo: 'externo', enlace: 'radiografia' }, tema: 4 },
  { clave: 'riesgo', icono: 'fa-crosshairs', imagen: '/img/riesgo.png', destino: { tipo: 'pagina', pagina: 'riesgo' }, tema: 5 },
  { clave: 'vehiculos', icono: 'fa-car-side', imagen: '/img/vehiculosOficiales.png', destino: { tipo: 'pagina', pagina: 'vehiculos' }, tema: 6 },
  { clave: 'acadeti', icono: 'fa-graduation-cap', imagen: '/img/academia.jpg', destino: { tipo: 'externo', enlace: 'acadeti' }, tema: 7 },
  { clave: 'canales', icono: 'fa-bullhorn', imagen: '/img/canalesfondobanner.png', destino: { tipo: 'pagina', pagina: 'canales' }, tema: 8 },
  { clave: 'vigilando', icono: 'fa-eye', imagen: '/img/wallpapercanales1.jpg', destino: { tipo: 'externo', enlace: 'vigilando' }, tema: 9 }
];

/** Plataformas visibles según `pages_visibility` (las externas siempre). */
export function plataformasVisibles(paginas: Readonly<Record<PageKey, boolean>>): Plataforma[] {
  return PLATAFORMAS.filter((p) => p.destino.tipo === 'externo' || paginas[p.destino.pagina]);
}

export function hrefPlataforma(p: Plataforma, idioma: string): string {
  if (p.destino.tipo === 'externo') return ENLACES_EXTERNOS[p.destino.enlace];
  const clave = p.destino.pagina;
  return PAGINAS[clave] ? hrefPagina(clave, idioma) : '/';
}

export function esExterna(p: Plataforma): boolean {
  return p.destino.tipo === 'externo';
}
