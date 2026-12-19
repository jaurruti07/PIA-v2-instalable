// Textos que viajan al navegador. A los componentes de cliente solo se envían los espacios que usa
// la página (más `comun`), para no repetir los ~105 KB de todos los catálogos en el HTML de cada
// página. Todo el texto visible de las páginas se pinta en componentes de cliente (useTranslations):
// así ProveedorTextosCliente puede aplicar encima las ediciones del panel (paquetes i18n_*), que
// llegan en tiempo de ejecución. El texto que se pintara en el servidor quedaría fijo en el HTML.
//
//   layout.tsx: <ProveedorTextos>               → solo `comun` (encabezado, pie, avisos)
//   page.tsx:   <ProveedorTextos espacios={['directorio']}>…</ProveedorTextos>
import type { ReactNode } from 'react';
import { getLocale, getMessages } from 'next-intl/server';
import type { Espacio, Mensajes } from './catalogos';
import { idiomaDe } from './idiomas';
import { ProveedorTextosCliente } from './ProveedorTextosCliente';

export async function ProveedorTextos({ espacios = [], children }: { espacios?: readonly Espacio[]; children: ReactNode }) {
  const todos = (await getMessages()) as Mensajes;
  const lista = ['comun', ...espacios] as Espacio[];
  const elegidos = Object.fromEntries(lista.map((e) => [e, todos[e] ?? {}])) as Mensajes;
  return (
    <ProveedorTextosCliente idioma={idiomaDe(await getLocale())} espacios={lista} mensajes={elegidos} titulo={espacios.length > 0}>
      {children}
    </ProveedorTextosCliente>
  );
}
