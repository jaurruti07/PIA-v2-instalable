'use client';
// Punto único de acceso a datos de las páginas. Los componentes importan `datos()` de aquí y nunca llaman
// a la API directamente. La caché, la deduplicación y la validación son de createPortalData (@pia/datos).
import { createPortalData, type PortalData } from '@pia/datos';
import { createRestBackend } from '@pia/datos/autoalojado';
import { crearRegistroVisitas, entornoNavegador, type RegistroVisitas } from '@pia/datos/visitas';
import { conAnalitica } from '@/features/analitica/analitica';

let instancia: PortalData | null = null;

/**
 * - `?actualizar=1` en la dirección (el enlace «Ver en el sitio público» del panel): descarta las
 *   copias guardadas para que lo recién editado se vea ya. SOLO fuerza esa relectura; el parámetro se
 *   quita de la barra de direcciones y no hace nada más.
 * - Al volver a la pestaña (visibilitychange) se revalidan los paquetes en uso cuya copia pasó la
 *   ventana de frescura (60 s): un visitante con la pestaña abierta ve las ediciones al regresar o al
 *   navegar, sin recargar.
 */
function prepararNavegador(p: PortalData): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get('actualizar') === '1') {
      p.invalidate();
      url.searchParams.delete('actualizar');
      window.history.replaceState(window.history.state, '', url.pathname + (url.search === '?' ? '' : url.search) + url.hash);
    }
  } catch {
    // URL o historial no disponibles: no pasa nada.
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') p.revalidate();
  });
}

export function datos(): PortalData {
  if (!instancia) {
    instancia = createPortalData(createRestBackend());
    prepararNavegador(instancia);
  }
  return instancia;
}

let registro: RegistroVisitas | null = null;

/** Registro de la auditoría de visitas. No hace nada fuera del navegador. Nunca lanza. */
export function visitas(): RegistroVisitas {
  // Con Google Analytics al lado (solo si la compilación tiene ID y el visitante aceptó; ver
  // features/analitica): la auditoría registra igual con o sin él.
  registro ??= conAnalitica(crearRegistroVisitas(entornoNavegador()));
  return registro;
}
