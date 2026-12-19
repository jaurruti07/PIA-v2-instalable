'use client';
// Textos editables del encabezado y el pie compartidos (claves `header.*` y `footer.*` del panel,
// catálogo `comun.editables`).
//
// Igual que el sitio heredado, cada página aplica las ediciones de su propio paquete de textos
// (texts_directorio, texts_tableros…); lo que esa página no editó se toma de `texts_portal`
// (único paquete con `header.pia_abbr` / `header.pia_name`). Vehículos no tiene paquete propio.
import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/navigation';
import { paginaDeRuta, type ClavePagina } from './rutas';
import { useTextosEditables, type ClavesDe, type PaqueteTextos } from './useTextosEditables';
import type catalogo from '../../messages/es/comun.json';

export type ClaveSitio = ClavesDe<(typeof catalogo)['editables']>;

const PAQUETE_DE_PAGINA: Partial<Record<ClavePagina, PaqueteTextos>> = {
  directorio: 'texts_directorio',
  tableros: 'texts_tableros',
  canales: 'texts_canales',
  riesgo: 'texts_riesgo'
};

export function useTextosSitio(): (clave: ClaveSitio) => string {
  const t = useTranslations('comun.editables');
  const traducir = useCallback((c: ClaveSitio) => t(c), [t]);
  const pagina = paginaDeRuta(usePathname());
  const paquete = pagina ? PAQUETE_DE_PAGINA[pagina] : undefined;
  const portal = useTextosEditables(traducir, { espacio: 'comun', prefijo: 'editables', paquete: 'texts_portal' });
  const modulo = useTextosEditables(traducir, { espacio: 'comun', prefijo: 'editables', paquete });
  return useCallback((clave: ClaveSitio) => {
    if (!paquete) return portal(clave);
    const propio = modulo(clave);
    return propio !== traducir(clave) ? propio : portal(clave);
  }, [paquete, portal, modulo, traducir]);
}
