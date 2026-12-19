'use client';
// Un texto editable desde el panel («Textos e idiomas»): `<espacio>.editables.<clave>` del catálogo,
// con la edición del panel ya aplicada por ProveedorTextosCliente.
// Uso: <TextoEditable espacio="tableros" clave="hero.eyebrow" />
import { useTranslations } from 'next-intl';
import type { Espacio } from '@/i18n/catalogos';

interface Props {
  espacio: Espacio;
  /** Clave dentro de `<espacio>.editables` (sin variables ni etiquetas). */
  clave: string;
}

export function TextoEditable({ espacio, clave }: Props) {
  // El espacio se elige en tiempo de ejecución: la clave no se puede verificar en compilación.
  const t = useTranslations(`${espacio}.editables` as never) as unknown as (c: string) => string;
  return <>{t(clave)}</>;
}
