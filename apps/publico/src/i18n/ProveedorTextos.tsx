// Textos que viajan al navegador. Los componentes de servidor leen todos los catálogos al compilar;
// a los componentes de cliente solo se envían los espacios que usa la página (más `comun`), para no
// repetir los ~105 KB de todos los catálogos en el HTML de cada página.
//
//   layout.tsx: <ProveedorTextos>               → solo `comun` (encabezado, pie, avisos)
//   page.tsx:   <ProveedorTextos espacios={['directorio']}>…</ProveedorTextos>
import type { ReactNode } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { Espacio } from './catalogos';

export async function ProveedorTextos({ espacios = [], children }: { espacios?: readonly Espacio[]; children: ReactNode }) {
  const todos = await getMessages();
  const elegidos = Object.fromEntries((['comun', ...espacios] as const).map((e) => [e, todos[e]]));
  return <NextIntlClientProvider messages={elegidos as typeof todos}>{children}</NextIntlClientProvider>;
}
