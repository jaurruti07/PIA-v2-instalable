'use client';
// Textos del catálogo con las ediciones del panel (API compartida para todas las páginas).
//
//   const t = useTranslations('inicio.editables');
//   const te = useTextosEditables(t, { espacio: 'inicio', prefijo: 'editables' });
//   te('hero.title_prefix')            // texto del catálogo con la edición del panel, si la hay
//   te.dato(metrica.titulo, 'x.y')     // dato en español de un paquete, traducido si es el valor por defecto
//
// Las ediciones de textos («Textos e idiomas» del panel, paquetes i18n_*) ya vienen aplicadas en los
// mensajes de next-intl (ProveedorTextosCliente): `te(clave)` es `t(clave)`. Lo que queda aquí es
// `dato`: los DATOS en español de los paquetes (títulos de métricas, nombres…) no son textos del
// catálogo; fuera del español se muestran traducidos si coinciden con el texto por defecto del
// catálogo, o con el diccionario del panel (`multilingual.i18n`, Guía multilingüe) si lo tiene.
// Los paquetes `texts_*` del sitio heredado ya no se leen (ver docs/traducciones.md, migración).
import { useEffect, useMemo, useState } from 'react';
import { useLocale } from 'next-intl';
import { diccionarioMultilingue, resolverTexto, valorEnRuta, type BundleKey } from '@pia/datos';
import { catalogoEspanol } from '@/i18n/ProveedorTextosCliente';
import { INFO_IDIOMAS, idiomaDe } from '@/i18n/idiomas';
import type { Espacio, Mensajes } from '@/i18n/catalogos';
import { useBundle } from './useBundle';

/**
 * Claves con puntos de un objeto de textos (p. ej. `ClavesDe<typeof catalogo.editables>`), para
 * tipar `useTextosEditables` con las claves reales del catálogo.
 */
export type ClavesDe<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${ClavesDe<T[K]>}`
}[keyof T & string];

/** Paquetes `texts_*` del sitio heredado (ya no se leen; se acepta el parámetro por compatibilidad). */
export type PaqueteTextos = Extract<BundleKey, `texts_${string}`>;

export interface OpcionesTextosEditables {
  /** Espacio de nombres del catálogo (messages/<idioma>/<espacio>.json). */
  espacio: Espacio;
  /** Ruta dentro del espacio donde están los textos editables (la del useTranslations, sin el espacio). */
  prefijo?: string;
  /** Obsoleto: las ediciones llegan por los paquetes i18n_* (ProveedorTextosCliente). Se ignora. */
  paquete?: PaqueteTextos;
}

export interface TextosEditables<C extends string> {
  /** Texto del catálogo con las ediciones del panel. Solo textos sin variables ni etiquetas. */
  (clave: C): string;
  /**
   * Dato en español que viene de un paquete (p. ej. el título de una métrica). Fuera del español,
   * si el dato coincide con el texto por defecto del catálogo (`clavePorDefecto`), se muestra la
   * traducción del catálogo; si el panel lo cambió, su traducción del diccionario o el dato tal cual.
   */
  dato(valorEs: string, clavePorDefecto?: C): string;
}

export function useTextosEditables<C extends string>(t: (clave: C) => string, opciones: OpcionesTextosEditables): TextosEditables<C> {
  const { espacio, prefijo } = opciones;
  const idioma = idiomaDe(useLocale());
  const otroIdioma = idioma !== 'es';
  const multilingue = useBundle('multilingual', otroIdioma);
  const [espanol, setEspanol] = useState<{ espacio: string; mensajes: Mensajes } | null>(null);

  const diccionario = useMemo(
    () => (otroIdioma && multilingue.estado === 'listo' ? diccionarioMultilingue(multilingue.datos, INFO_IDIOMAS[idioma].claveHeredada) : null),
    [otroIdioma, multilingue, idioma]
  );
  // Fuera del español hace falta el catálogo español para comparar los datos con el texto por defecto.
  const necesitaEspanol = otroIdioma;

  useEffect(() => {
    if (!necesitaEspanol) return;
    let vigente = true;
    void catalogoEspanol(espacio).then((mensajes) => {
      if (vigente && mensajes) setEspanol({ espacio, mensajes });
    });
    return () => { vigente = false; };
  }, [necesitaEspanol, espacio]);

  return useMemo(() => {
    const ruta = (clave: string) => (prefijo ? `${prefijo}.${clave}` : clave);
    const catEs = espanol && espanol.espacio === espacio ? espanol.mensajes : null;
    const texto = (clave: C) => t(clave);

    const dato = (valorEs: string, clavePorDefecto?: C) => {
      if (!otroIdioma) return valorEs || (clavePorDefecto !== undefined ? t(clavePorDefecto) : '');
      if (clavePorDefecto !== undefined) {
        const traducido = t(clavePorDefecto);
        // Sin dato, o sin el catálogo español todavía: el texto del catálogo.
        if (!valorEs || !catEs) return traducido;
        const es = valorEnRuta(catEs, ruta(clavePorDefecto));
        if (es !== undefined && valorEs.trim() === es.trim()) return traducido;
      }
      return resolverTexto({ idioma, es: valorEs, traducido: valorEs, diccionario });
    };
    return Object.assign(texto, { dato }) as TextosEditables<C>;
  }, [t, prefijo, espanol, espacio, otroIdioma, idioma, diccionario]);
}
