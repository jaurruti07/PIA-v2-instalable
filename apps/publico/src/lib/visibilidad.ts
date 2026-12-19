'use client';
// Visibilidad de páginas (`pages_visibility`), controlada desde el panel de administración.
//
// Reglas (iguales a js/pia-ui-runtime.js):
// - Mientras no se conoce el paquete, cada página usa DEFAULT_VISIBLE_PAGES.
// - Una página oculta por defecto (vehiculos) FALLA CERRADA: si el paquete no se puede leer, se
//   trata como oculta.
import { DEFAULT_VISIBLE_PAGES, type PageKey } from '@pia/datos';
import { useBundle } from './useBundle';

export type Visibilidad = Readonly<Record<PageKey, boolean>>;

export interface EstadoVisibilidad {
  /** false mientras no hay respuesta (se usan los valores por defecto). */
  conocida: boolean;
  paginas: Visibilidad;
}

export function resolverVisibilidad(paquete: { pages: Partial<Record<PageKey, boolean>> } | null | undefined, error: boolean): Visibilidad {
  const out = { ...DEFAULT_VISIBLE_PAGES };
  if (paquete) {
    for (const k of Object.keys(out) as PageKey[]) {
      const v = paquete.pages[k];
      if (typeof v === 'boolean') out[k] = v;
    }
  } else if (error) {
    // Sin datos: las páginas ocultas por defecto siguen ocultas (fallar cerrado).
    for (const k of Object.keys(out) as PageKey[]) if (!DEFAULT_VISIBLE_PAGES[k]) out[k] = false;
  }
  return out;
}

export function useVisibilidadPaginas(): EstadoVisibilidad {
  const b = useBundle('pages_visibility');
  if (b.estado === 'cargando') return { conocida: false, paginas: DEFAULT_VISIBLE_PAGES };
  return { conocida: true, paginas: resolverVisibilidad(b.datos, b.estado === 'error') };
}
