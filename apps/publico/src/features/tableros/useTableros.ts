'use client';
// Paquete `tableros` (validado por coerceBundle en createPortalData) para los componentes de la página.
import { useMemo } from 'react';
import type { Tablero } from '@pia/datos';
import { useBundle } from '@/lib/useBundle';

export interface EstadoTableros {
  estado: 'cargando' | 'listo' | 'error';
  tableros: Tablero[];
}

export function useTableros(): EstadoTableros {
  const b = useBundle('tableros');
  const tableros = useMemo(() => (b.estado === 'listo' && b.datos ? b.datos : []), [b]);
  return { estado: b.estado, tableros };
}
