'use client';
// Envoltorio de las páginas que el panel puede ocultar (`pages_visibility`).
//
// Si la página está oculta, se reemplaza la navegación por la portada (location.replace, sin dejar
// la página en el historial). Una página oculta por defecto (vehiculos) no muestra su contenido
// hasta confirmar que está visible, y si no se puede confirmar, redirige (falla cerrada).
import { useEffect, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { DEFAULT_VISIBLE_PAGES, type PageKey } from '@pia/datos';
import { RUTA_PORTADA } from '@/lib/rutas';
import { useVisibilidadPaginas } from '@/lib/visibilidad';

export function PaginaControlada({ pagina, children }: { pagina: PageKey; children: ReactNode }) {
  const t = useTranslations('comun.sitio');
  const { conocida, paginas } = useVisibilidadPaginas();
  const visible = paginas[pagina];
  const ocultaPorDefecto = !DEFAULT_VISIBLE_PAGES[pagina];

  useEffect(() => {
    if (conocida && !visible) window.location.replace(RUTA_PORTADA);
  }, [conocida, visible]);

  const pendiente = (!conocida && ocultaPorDefecto) || (conocida && !visible);
  return (
    <div className="pagina-controlada" data-visibilidad={pendiente ? 'pendiente' : 'visible'} aria-busy={pendiente}>
      {pendiente ? <p className="sr-only" role="status">{t('verificandoPagina')}</p> : null}
      {children}
    </div>
  );
}
