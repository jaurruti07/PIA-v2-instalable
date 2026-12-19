'use client';
// Textos traducidos que necesitan las exportaciones (exportaciones.ts no usa hooks).
import { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { ClaveCriterio } from '@pia/datos';
import type { TextosExportar } from './exportaciones';

export function useTextosExportar(): TextosExportar {
  const t = useTranslations('exportar');
  const tc = useTranslations('vehiculos.criterios');
  const idioma = useLocale();
  return useMemo(() => ({
    // exportaciones.ts recibe claves como texto (no usa hooks); todas existen en messages/es/exportar.json.
    t: (clave, valores) => t(clave as Parameters<typeof t>[0], valores),
    tituloCriterio: (clave: ClaveCriterio) => tc(`${clave}.titulo`),
    descripcionCriterio: (clave: ClaveCriterio) => tc(`${clave}.descripcion`),
    idioma
  }), [t, tc, idioma]);
}
