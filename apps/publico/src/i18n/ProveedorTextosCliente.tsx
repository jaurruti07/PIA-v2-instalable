'use client';
// Aplica en el navegador las ediciones de textos del panel («Textos e idiomas») sobre los catálogos
// compilados, y entrega el resultado a next-intl.
//
// Orden de resolución de cada texto (resolverMensaje, @pia/datos/textos-i18n):
//   1. edición del idioma de la página  (paquete i18n_<idioma>)
//   2. catálogo estático del idioma     (messages/<idioma>/*.json)
//   3. edición en español               (paquete i18n_es_<grupo>)
//   4. catálogo español                 (messages/es/*.json)
// Lecturas: una por paquete y por sesión (con revalidación cada 60 s como máximo y solo al usarse):
// en español i18n_es_portal + i18n_es_<página>; en otro idioma, además i18n_<idioma>. Fuera del
// español, si hay ediciones se carga una vez el catálogo español de los espacios (JSON estático) para
// saber qué textos caen al español y validar los marcadores.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { aplicarSobrescrituras, grupoDeEspacio, type ArbolMensajes, type ClaveI18n, type EspacioTextos, type TextosPorEspacio } from '@pia/datos';
import { useBundle } from '@/lib/useBundle';
import type { Espacio, Mensajes } from './catalogos';
import type { Idioma } from './idiomas';

const catalogosEs = new Map<Espacio, Promise<Mensajes | null>>();

/** Catálogo español de un espacio (un archivo JSON estático, una vez por sesión). */
export function catalogoEspanol(espacio: Espacio): Promise<Mensajes | null> {
  let p = catalogosEs.get(espacio);
  if (!p) {
    p = import(`../../messages/es/${espacio}.json`)
      .then((m: { default: Mensajes }) => m.default)
      .catch(() => null);
    catalogosEs.set(espacio, p);
  }
  return p;
}

function tieneTextos(t: TextosPorEspacio | null | undefined, espacios: readonly Espacio[]): boolean {
  return !!t && espacios.some((e) => Object.keys(t[e] ?? {}).length > 0);
}

function unir(a: TextosPorEspacio | null, b: TextosPorEspacio | null): TextosPorEspacio | null {
  if (!a) return b;
  if (!b) return a;
  return { ...a, ...b };
}

interface Props {
  idioma: Idioma;
  espacios: readonly Espacio[];
  mensajes: Mensajes;
  /** Actualiza document.title con `<espacio de la página>.meta.titulo` si se editó. */
  titulo?: boolean;
  children: ReactNode;
}

export function ProveedorTextosCliente({ idioma, espacios, mensajes, titulo = false, children }: Props) {
  const otro = idioma !== 'es';
  const grupoPagina = grupoDeEspacio(espacios[espacios.length - 1] as EspacioTextos);
  const esPortal = useBundle('i18n_es_portal');
  const esPagina = useBundle(`i18n_es_${grupoPagina}` as ClaveI18n, grupoPagina !== 'portal');
  const propio = useBundle(`i18n_${otro ? idioma : 'en'}` as ClaveI18n, otro);

  const textosEs = unir(
    esPortal.estado === 'listo' ? esPortal.datos?.textos ?? null : null,
    esPagina.estado === 'listo' ? esPagina.datos?.textos ?? null : null
  );
  const textosIdioma = otro && propio.estado === 'listo' ? propio.datos?.textos ?? null : null;

  // Fuera del español: catálogo español de los espacios, solo si hay ediciones que aplicar.
  const necesitaEs = otro && (tieneTextos(textosEs, espacios) || tieneTextos(textosIdioma, espacios));
  const [catEs, setCatEs] = useState<Partial<Record<EspacioTextos, ArbolMensajes>> | null>(null);
  useEffect(() => {
    if (!necesitaEs || catEs) return;
    let vigente = true;
    void Promise.all(espacios.map(async (e) => [e, await catalogoEspanol(e)] as const)).then((pares) => {
      if (vigente) setCatEs(Object.fromEntries(pares.filter(([, m]) => m)) as Partial<Record<EspacioTextos, ArbolMensajes>>);
    });
    return () => { vigente = false; };
  }, [necesitaEs, catEs, espacios]);

  const final = useMemo(() => {
    if (!otro) {
      if (!tieneTextos(textosEs, espacios)) return mensajes;
      return aplicarSobrescrituras(mensajes as ArbolMensajes, { idioma, espacios: espacios as EspacioTextos[], sobrescrituras: textosEs }) as Mensajes;
    }
    if (!necesitaEs) return mensajes;
    return aplicarSobrescrituras(mensajes as ArbolMensajes, {
      idioma, espacios: espacios as EspacioTextos[], sobrescrituras: textosIdioma, sobrescriturasEs: textosEs, catalogoEs: catEs
    }) as Mensajes;
  }, [otro, idioma, espacios, mensajes, textosEs, textosIdioma, necesitaEs, catEs]);

  // Título de la pestaña: el HTML trae el del catálogo; si se editó, se cambia aquí.
  useEffect(() => {
    if (!titulo || final === mensajes) return;
    const principal = espacios[espacios.length - 1] as Espacio;
    const meta = (final[principal] as Mensajes | undefined)?.meta as Mensajes | undefined;
    const original = ((mensajes[principal] as Mensajes | undefined)?.meta as Mensajes | undefined)?.titulo;
    if (typeof meta?.titulo === 'string' && meta.titulo !== original) document.title = meta.titulo;
  }, [titulo, final, mensajes, espacios]);

  return (
    <NextIntlClientProvider
      locale={idioma}
      messages={final}
      timeZone="America/Guatemala"
      onError={(e) => { if (process.env.NODE_ENV !== 'production') console.warn(`[i18n] ${e.message}`); }}
      getMessageFallback={({ namespace, key }) => [namespace, key].filter(Boolean).join('.')}
    >
      {children}
    </NextIntlClientProvider>
  );
}
