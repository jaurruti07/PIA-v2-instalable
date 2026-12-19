'use client';
// Textos editables del encabezado y el pie compartidos (catálogo `comun.editables`). Las ediciones
// del panel llegan ya aplicadas en los mensajes (paquete i18n_es_portal para el español,
// i18n_<idioma> para las traducciones; ver ProveedorTextosCliente). En el sitio heredado cada página
// podía tener su propio encabezado (texts_<página>); el script de migración lleva esas ediciones a
// `comun` (ver docs/traducciones.md).
import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import type { ClavesDe } from './useTextosEditables';
import type catalogo from '../../messages/es/comun.json';

export type ClaveSitio = ClavesDe<(typeof catalogo)['editables']>;

export function useTextosSitio(): (clave: ClaveSitio) => string {
  const t = useTranslations('comun.editables');
  return useCallback((c: ClaveSitio) => t(c), [t]);
}
