'use client';
// Catálogo de instituciones (paquete `vehiculos_instituciones`): una sola lectura compartida por
// la búsqueda, el semáforo, el catálogo y la ficha (la caché de @pia/datos evita lecturas repetidas).
import { useMemo } from 'react';
import type { InstitucionVehicular } from '@pia/datos';
import { useBundle } from '@/lib/useBundle';

export interface Catalogo {
  estado: 'cargando' | 'listo' | 'error';
  instituciones: readonly InstitucionVehicular[];
}

const VACIO: readonly InstitucionVehicular[] = [];

export function useCatalogo(): Catalogo {
  const b = useBundle('vehiculos_instituciones');
  return useMemo(() => ({
    estado: b.estado,
    instituciones: b.estado === 'listo' && b.datos ? b.datos.catalogInstituciones : VACIO
  }), [b]);
}
