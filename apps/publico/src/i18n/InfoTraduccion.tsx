'use client';
// Estado de la traducción del idioma de la página, para el aviso de traducción preliminar y la pista
// «traducción parcial» del selector. Lo compilado (cobertura.ts) se reemplaza por el resumen que
// publica el panel con el paquete i18n_<idioma> (cuenta las ediciones revisadas), si existe.
import { createContext, useContext, type ReactNode } from 'react';
import { useLocale } from 'next-intl';
import { mostrarAvisoBorrador, porcentajeCobertura, type ClaveI18n } from '@pia/datos';
import { useBundle } from '@/lib/useBundle';
import type { CoberturaIdioma } from './cobertura';
import { idiomaDe, type Idioma } from './idiomas';

const Contexto = createContext<Partial<Record<Idioma, CoberturaIdioma>>>({});

export function ProveedorInfoTraduccion({ cobertura, children }: { cobertura: Partial<Record<Idioma, CoberturaIdioma>>; children: ReactNode }) {
  return <Contexto.Provider value={cobertura}>{children}</Contexto.Provider>;
}

export interface InfoTraduccion {
  /** 0–100: textos con traducción propia. */
  porcentaje: number;
  /** Mostrar el aviso de traducción automática sin revisar. */
  aviso: boolean;
}

export function useInfoTraduccion(): InfoTraduccion {
  const idioma = idiomaDe(useLocale());
  const otro = idioma !== 'es';
  const compilada = useContext(Contexto)[idioma];
  const paquete = useBundle(`i18n_${otro ? idioma : 'en'}` as ClaveI18n, otro);
  if (!otro || !compilada) return { porcentaje: 100, aviso: false };
  const resumen = paquete.estado === 'listo' ? paquete.datos?.resumen ?? null : null;
  const r = resumen ?? compilada.resumen;
  return { porcentaje: porcentajeCobertura(r), aviso: mostrarAvisoBorrador(compilada.estado, resumen, compilada.resumen.borradores) };
}
