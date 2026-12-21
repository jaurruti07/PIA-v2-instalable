// Pantallas del panel: ruta, título, permiso, lugar en el menú y página pública relacionada. El menú,
// la barra superior (título y migas), la guardia de rutas y los enlaces «Ver en el sitio público» usan
// esta lista. El permiso aquí es solo de interfaz: firestore.rules decide en cada lectura y escritura.
import type { PageKey } from '@pia/datos';
import { NOMBRES_PANTALLA as N, type Pantalla } from '@pia/datos/admin';
import type { NombreIcono } from '@/components/Icono';

/** Grupos del menú lateral, en orden ('' = sin encabezado: «Inicio»). */
export const GRUPOS_MENU = ['', 'Contenido del portal', 'Sitio', 'Administración', 'Ayuda'] as const;
type GrupoMenu = (typeof GRUPOS_MENU)[number];

export interface Ruta {
  pantalla: Pantalla;
  ruta: string;
  /** Título de la pantalla (barra superior y migas). */
  titulo: string;
  /** Texto en el menú (NOMBRES_PANTALLA de @pia/datos: el mismo de la bitácora y los archivos exportados); sin él, la pantalla no aparece en el menú. */
  menu?: string;
  grupo?: GrupoMenu;
  icono?: NombreIcono;
  /** Pantalla padre (migas «Vehículos › Instituciones» y elemento activo del menú). */
  padre?: string;
  /** Ruta de la página pública relacionada, sin idioma ('' = portada). Sin valor: no hay enlace. */
  publica?: string;
  /** Página cuya visibilidad pública muestra la franja del módulo. */
  pagina?: PageKey;
}

export const RUTAS: readonly Ruta[] = [
  { pantalla: 'tablero', ruta: '/', titulo: 'Inicio', menu: N.tablero, grupo: '', icono: 'casa' },
  { pantalla: 'vehiculos', ruta: '/vehiculos/', titulo: 'Vehículos', menu: N.vehiculos, grupo: 'Contenido del portal', icono: 'vehiculo', publica: 'vehiculos/', pagina: 'vehiculos' },
  { pantalla: 'vehiculos-instituciones', ruta: '/vehiculos/instituciones/', titulo: 'Instituciones', padre: '/vehiculos/', publica: 'vehiculos/', pagina: 'vehiculos' },
  { pantalla: 'directorio', ruta: '/directorio/', titulo: 'Directorio de Acceso', menu: N.directorio, grupo: 'Contenido del portal', icono: 'libro', publica: 'directorio/', pagina: 'directorio' },
  { pantalla: 'canales', ruta: '/canales/', titulo: 'Canales por la Integridad', menu: N.canales, grupo: 'Contenido del portal', icono: 'megafono', publica: 'canales-por-la-integridad/', pagina: 'canales' },
  { pantalla: 'tableros', ruta: '/tableros/', titulo: 'Tu Gobierno en Números', menu: N.tableros, grupo: 'Contenido del portal', icono: 'grafica', publica: 'gobierno_en_numeros/', pagina: 'tableros' },
  { pantalla: 'riesgo', ruta: '/riesgo/', titulo: 'Riesgo en la Mira', menu: N.riesgo, grupo: 'Contenido del portal', icono: 'alerta', publica: 'riesgo/', pagina: 'riesgo' },
  { pantalla: 'metricas', ruta: '/metricas/', titulo: 'Métricas de portada', menu: N.metricas, grupo: 'Contenido del portal', icono: 'cifras', publica: '' },
  { pantalla: 'paginas', ruta: '/paginas/', titulo: 'Visibilidad de páginas', menu: N.paginas, grupo: 'Sitio', icono: 'ojo' },
  { pantalla: 'textos', ruta: '/textos/', titulo: 'Textos e idiomas', menu: N.textos, grupo: 'Sitio', icono: 'texto' },
  { pantalla: 'apariencia', ruta: '/apariencia/', titulo: 'KPIs e imágenes de fondo', menu: N.apariencia, grupo: 'Sitio', icono: 'imagen' },
  { pantalla: 'guia-multilingue', ruta: '/guia-multilingue/', titulo: 'Guía multilingüe', menu: N['guia-multilingue'], grupo: 'Sitio', icono: 'idioma', publica: '' },
  { pantalla: 'usuarios', ruta: '/usuarios/', titulo: 'Usuarios', menu: N.usuarios, grupo: 'Administración', icono: 'usuarios' },
  { pantalla: 'bitacora', ruta: '/bitacora/', titulo: 'Bitácora', menu: N.bitacora, grupo: 'Administración', icono: 'bitacora' },
  { pantalla: 'visitas', ruta: '/visitas/', titulo: 'Visitas del sitio público', menu: N.visitas, grupo: 'Administración', icono: 'ojo', publica: '' },
  { pantalla: 'ayuda', ruta: '/ayuda/', titulo: 'Ayuda', menu: N.ayuda, grupo: 'Ayuda', icono: 'ayuda' },
  { pantalla: 'guia-tecnica', ruta: '/guia-tecnica/', titulo: 'Guía técnica', menu: N['guia-tecnica'], grupo: 'Ayuda', icono: 'documento' },
  { pantalla: 'cuenta', ruta: '/cuenta/contrasena/', titulo: 'Cambiar contraseña' }
];

export const RUTA_INGRESO = '/ingresar/';
export const RUTA_CONTRASENA = '/cuenta/contrasena/';

/** Ruta registrada que corresponde a una ruta del navegador (con o sin barra final). */
export function rutaDe(pathname: string): Ruta | undefined {
  const p = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return RUTAS.find((r) => r.ruta === p);
}
