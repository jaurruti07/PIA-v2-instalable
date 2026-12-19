'use client';
// Un texto editable desde el panel para usar dentro de componentes de servidor. Envuelve la API
// compartida useTextosEditables (src/lib/useTextosEditables.ts): el catálogo guarda estos textos en
// `<espacio>.editables.<clave>` y la clave es la misma de `texts_<módulo>`.
// Uso: <TextoEditable espacio="tableros" paquete="texts_tableros" clave="hero.eyebrow" />
import { useTranslations } from 'next-intl';
import type { Espacio } from '@/i18n/catalogos';
import { useTextosEditables, type PaqueteTextos } from '@/lib/useTextosEditables';

interface Props {
  espacio: Espacio;
  paquete: PaqueteTextos;
  /** Clave dentro de `<espacio>.editables` (sin variables ni etiquetas). */
  clave: string;
}

export function TextoEditable({ espacio, paquete, clave }: Props) {
  // El espacio se elige en tiempo de ejecución: la clave no se puede verificar en compilación.
  const t = useTranslations(`${espacio}.editables` as never) as unknown as (c: string) => string;
  const te = useTextosEditables(t, { espacio, prefijo: 'editables', paquete });
  return <>{te(clave)}</>;
}
