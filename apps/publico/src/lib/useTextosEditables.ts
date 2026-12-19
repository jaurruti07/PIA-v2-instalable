'use client';
// Textos del catálogo con las ediciones del panel encima (API compartida para todas las páginas).
//
//   const t = useTranslations('inicio.editables');
//   const te = useTextosEditables(t, { espacio: 'inicio', prefijo: 'editables', paquete: 'texts_portal' });
//   te('hero.title_prefix')            // texto del catálogo + edición de texts_portal['hero.title_prefix']
//   te.dato(metrica.titulo, 'x.y')     // dato en español de un paquete, traducido si es el valor por defecto
//
// - La clave del texto en `texts_*` es la misma clave del catálogo (sin el prefijo). Por eso los
//   catálogos de las páginas con textos editables guardan esos textos bajo un objeto propio
//   (`editables`) con las claves que usa el panel (`hero.title_prefix`, `porque.tag`…).
// - Fuera del español, el diccionario del panel (`multilingual.i18n`) traduce el texto en español;
//   las reglas exactas están en resolverTexto (@pia/datos, textos-editables.ts).
// - En el HTML estático y en la hidratación se ve el catálogo; las ediciones llegan después con
//   los paquetes. Fuera del español se carga además el catálogo español del espacio (un archivo
//   JSON estático, una vez por sesión) para saber qué texto falta traducir; mientras no llega, no
//   se aplica nada.
import { useEffect, useMemo, useState } from 'react';
import { useLocale } from 'next-intl';
import { diccionarioMultilingue, resolverTexto, valorEnRuta, type BundleKey } from '@pia/datos';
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

/** Paquetes `texts_*` (textos en español editados desde el panel). */
export type PaqueteTextos = Extract<BundleKey, `texts_${string}`>;

export interface OpcionesTextosEditables {
  /** Espacio de nombres del catálogo (messages/<idioma>/<espacio>.json). */
  espacio: Espacio;
  /** Ruta dentro del espacio donde están los textos editables (la del useTranslations, sin el espacio). */
  prefijo?: string;
  /** Paquete `texts_*` con las ediciones en español; sin él solo se aplica el diccionario multilingüe. */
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

const catalogosEs = new Map<string, Promise<Mensajes | null>>();

function catalogoEspanol(espacio: Espacio): Promise<Mensajes | null> {
  let p = catalogosEs.get(espacio);
  if (!p) {
    p = import(`../../messages/es/${espacio}.json`)
      .then((m: { default: Mensajes }) => m.default)
      .catch(() => null);
    catalogosEs.set(espacio, p);
  }
  return p;
}

export function useTextosEditables<C extends string>(t: (clave: C) => string, opciones: OpcionesTextosEditables): TextosEditables<C> {
  const { espacio, prefijo, paquete } = opciones;
  const idioma = idiomaDe(useLocale());
  const otroIdioma = idioma !== 'es';
  const textos = useBundle(paquete ?? 'texts_portal', paquete !== undefined);
  const multilingue = useBundle('multilingual', otroIdioma);
  const [espanol, setEspanol] = useState<{ espacio: string; mensajes: Mensajes } | null>(null);

  const ediciones = textos.estado === 'listo' ? textos.datos : null;
  const diccionario = useMemo(
    () => (otroIdioma && multilingue.estado === 'listo' ? diccionarioMultilingue(multilingue.datos, INFO_IDIOMAS[idioma].claveHeredada) : null),
    [otroIdioma, multilingue, idioma]
  );
  // Fuera del español hace falta el catálogo español para comparar (ediciones, diccionario, datos).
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
    // Fuera del español, sin el catálogo español no se sabe qué falta traducir: no se toca nada.
    const listo = !otroIdioma || catEs !== null;

    const texto = (clave: C) => {
      const traducido = t(clave);
      if (!listo) return traducido;
      const es = otroIdioma ? valorEnRuta(catEs, ruta(clave)) ?? traducido : traducido;
      const editado = ediciones && Object.prototype.hasOwnProperty.call(ediciones, clave) ? ediciones[clave] : null;
      return resolverTexto({ idioma, es, traducido, editadoEs: editado, diccionario });
    };

    const dato = (valorEs: string, clavePorDefecto?: C) => {
      if (!otroIdioma) return valorEs || (clavePorDefecto !== undefined ? t(clavePorDefecto) : '');
      if (clavePorDefecto !== undefined) {
        const traducido = t(clavePorDefecto);
        // Sin dato, o sin el catálogo español todavía: el texto del catálogo.
        if (!valorEs || !catEs) return traducido;
        const es = valorEnRuta(catEs, ruta(clavePorDefecto));
        if (es !== undefined && valorEs.trim() === es.trim()) return resolverTexto({ idioma, es, traducido, diccionario });
      }
      return resolverTexto({ idioma, es: valorEs, traducido: valorEs, diccionario });
    };
    return Object.assign(texto, { dato }) as TextosEditables<C>;
  }, [t, prefijo, espanol, espacio, otroIdioma, ediciones, idioma, diccionario]);
}
