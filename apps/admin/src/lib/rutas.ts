// Pantallas del panel: ruta, título y permiso. El menú y la guardia de rutas usan esta lista.
// El permiso aquí es solo de interfaz: firestore.rules decide en cada lectura y escritura.
import type { Pantalla } from '@pia/datos/admin';

export interface Ruta {
  pantalla: Pantalla;
  ruta: string;
  titulo: string;
  enMenu: boolean;
}

export const RUTAS: readonly Ruta[] = [
  { pantalla: 'tablero', ruta: '/', titulo: 'Tablero', enMenu: true },
  { pantalla: 'vehiculos', ruta: '/vehiculos/', titulo: 'Vehículos', enMenu: true },
  { pantalla: 'vehiculos-instituciones', ruta: '/vehiculos/instituciones/', titulo: 'Instituciones vehiculares', enMenu: true },
  { pantalla: 'directorio', ruta: '/directorio/', titulo: 'Directorio de Acceso', enMenu: true },
  { pantalla: 'canales', ruta: '/canales/', titulo: 'Canales por la Integridad', enMenu: true },
  { pantalla: 'tableros', ruta: '/tableros/', titulo: 'Tu Gobierno en Números', enMenu: true },
  { pantalla: 'riesgo', ruta: '/riesgo/', titulo: 'Riesgo en la Mira', enMenu: true },
  { pantalla: 'metricas', ruta: '/metricas/', titulo: 'Métricas del portal', enMenu: true },
  { pantalla: 'paginas', ruta: '/paginas/', titulo: 'Visibilidad de páginas', enMenu: true },
  { pantalla: 'textos', ruta: '/textos/', titulo: 'Textos e idiomas', enMenu: true },
  { pantalla: 'apariencia', ruta: '/apariencia/', titulo: 'KPIs e imágenes de fondo', enMenu: true },
  { pantalla: 'guia-multilingue', ruta: '/guia-multilingue/', titulo: 'Guía multilingüe', enMenu: true },
  { pantalla: 'usuarios', ruta: '/usuarios/', titulo: 'Usuarios', enMenu: true },
  { pantalla: 'bitacora', ruta: '/bitacora/', titulo: 'Bitácora', enMenu: true },
  { pantalla: 'guia-tecnica', ruta: '/guia-tecnica/', titulo: 'Guía técnica', enMenu: true },
  { pantalla: 'cuenta', ruta: '/cuenta/contrasena/', titulo: 'Cambiar contraseña', enMenu: false }
];

export const RUTA_INGRESO = '/ingresar/';
export const RUTA_CONTRASENA = '/cuenta/contrasena/';

/** Ruta registrada que corresponde a una ruta del navegador (con o sin barra final). */
export function rutaDe(pathname: string): Ruta | undefined {
  const p = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return RUTAS.find((r) => r.ruta === p);
}
