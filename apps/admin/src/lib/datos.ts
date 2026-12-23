'use client';
// Punto único de acceso a la API del panel. Las pantallas usan sesion(), datos(), lecturas() y visitas() y
// nunca llaman al servidor directamente.
import type { AdminData, LecturasPanel, SesionAdmin } from '@pia/datos/admin';
import { crearAdminDataRest, crearClientePanel, crearLectorVisitasRest, crearSesionRest, type ClientePanel } from '@pia/datos/autoalojado';
import type { DatosVisitas } from '@pia/datos/visitas';
import { ENTORNO, URL_SITIO_PUBLICO } from '@/config/entorno';

interface Panel {
  cliente: ClientePanel;
  sesion: SesionAdmin;
  datos: AdminData;
  lecturas: LecturasPanel;
}

let panel: Panel | null = null;
let visitasActuales: DatosVisitas | null = null;

/** Se crea en el primer uso (en el navegador), con un solo cliente para que el 401 de cualquiera cierre la sesión. */
function crear(): Panel {
  if (!panel) {
    const cliente = crearClientePanel();
    const nueva = crearSesionRest(cliente);
    panel = { cliente, sesion: nueva, ...crearAdminDataRest(cliente, nueva) };
  }
  return panel;
}

export const sesion = (): SesionAdmin => crear().sesion;

export const datos = (): AdminData => crear().datos;

/** Lecturas baratas de solo lectura (paquetes públicos, total de una búsqueda de vehículos). */
export const lecturas = (): LecturasPanel => crear().lecturas;

/** Auditoría de visitas. El servidor decide quién lee y quién depura. */
export function visitas(): DatosVisitas {
  visitasActuales ??= crearLectorVisitasRest(crear().cliente);
  return visitasActuales;
}

/**
 * Etiqueta del entorno para la pastilla del menú ('' en producción: no se muestra). Producción es un
 * entorno cuyo nombre empieza por «prod» (PIA_ENTORNO=produccion).
 */
export const ETIQUETA_ENTORNO = ENTORNO.startsWith('prod') ? ''
  : ENTORNO === 'local' ? 'PRUEBAS LOCALES'
    : ENTORNO ? ENTORNO.toUpperCase() : 'ENTORNO SIN DECLARAR';

/** Origen del sitio público de este entorno ('' si no se declaró): enlaces «Ver en el sitio público». */
export { URL_SITIO_PUBLICO };

export type { EstadoSesion, SesionAdmin } from '@pia/datos/admin';
