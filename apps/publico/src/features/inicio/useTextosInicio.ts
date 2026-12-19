'use client';
// Textos de la portada: catálogo `inicio.editables` + ediciones del panel (`texts_portal`, con las
// mismas claves que data-pia-text de la portada heredada) + diccionario multilingüe del panel.
import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { useTextosEditables, type ClavesDe } from '@/lib/useTextosEditables';
import type catalogo from '../../../messages/es/inicio.json';

export type ClaveEditableInicio = ClavesDe<(typeof catalogo)['editables']>;
export type ClaveFijaInicio = ClavesDe<(typeof catalogo)['ui']>;

export function useTextosInicio() {
  const t = useTranslations('inicio.editables');
  const traducir = useCallback((c: ClaveEditableInicio) => t(c), [t]);
  return useTextosEditables(traducir, { espacio: 'inicio', prefijo: 'editables', paquete: 'texts_portal' });
}

/** Textos fijos de la portada (no editables en el panel) con el diccionario multilingüe encima. */
export function useTextosFijosInicio() {
  const t = useTranslations('inicio.ui');
  const traducir = useCallback((c: ClaveFijaInicio) => t(c), [t]);
  return useTextosEditables(traducir, { espacio: 'inicio', prefijo: 'ui' });
}
