'use client';
// Punto único de acceso a datos de las páginas. Los componentes importan `datos()` de aquí y nunca
// Firebase directamente: la rama autoalojada solo cambia este archivo para usar su API REST.
//
// El SDK de Firebase (firestore/lite, ~100 KB) se carga con import() en la primera lectura, no con
// el JavaScript inicial de la página: la caché, la deduplicación y la validación (createPortalData,
// de @pia/datos) sí están desde el principio, así `peekBundle` responde sin cargar el SDK.
import { createPortalData, type PortalBackend, type PortalData } from '@pia/datos';
import type { RegistroVisitas } from '@pia/datos/visitas';
import { crearRegistroVisitas, entornoNavegador } from '@pia/datos/visitas/firebase';
import { BASE_VISITAS, FIREBASE_CONFIG } from '@/config/firebase';
import { conAnalitica } from '@/features/analitica/analitica';

let instancia: PortalData | null = null;
let motor: Promise<PortalBackend> | null = null;

function cargarMotor(): Promise<PortalBackend> {
  motor ??= import('@pia/datos/firebase')
    .then((m) => m.createFirebaseBackend(FIREBASE_CONFIG))
    .catch((e: unknown) => { motor = null; throw e; });
  return motor;
}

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
    instancia = createPortalData({
      name: 'firebase',
      fetchBundle: async (clave) => (await cargarMotor()).fetchBundle(clave),
      fetchVehicle: async (placa, opciones) => (await cargarMotor()).fetchVehicle(placa, opciones)
    });
    prepararNavegador(instancia);
  }
  return instancia;
}

let registro: RegistroVisitas | null = null;

/**
 * Registro de la auditoría de visitas (POST a la API REST de Realtime Database, sin SDK; unos pocos
 * KB). No hace nada fuera del navegador ni si el entorno no tiene base de visitas. Nunca lanza.
 */
export function visitas(): RegistroVisitas {
  // Con Google Analytics al lado (solo si la compilación tiene ID y el visitante aceptó; ver
  // features/analitica): la auditoría registra igual con o sin él.
  registro ??= conAnalitica(crearRegistroVisitas(BASE_VISITAS, entornoNavegador()));
  return registro;
}
