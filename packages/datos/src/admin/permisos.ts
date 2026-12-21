// Permisos del panel. TODO lo de este archivo es experiencia de usuario (ocultar lo que no
// corresponde y avisar antes de intentar): la barrera real son las reglas de firestore.rules,
// que repiten estas mismas condiciones en cada lectura y escritura.

import type { BundleKey } from '../tipos';
import { MODULOS_DE_PAQUETE, type ClaveModulo } from './constantes';
import { puedeVerVisitas } from '../visitas/acceso';

export type Rol = 'admin' | 'data_operator';
export type EstadoUsuario = 'active' | 'inactive';

/** Perfil del operador autenticado (de `pia_users_roles/{uid}`). */
export interface PerfilOperador {
  uid: string;
  email: string;
  nombre: string;
  rol: Rol;
  /** Lista vacía = todos los módulos (convención del panel y de las reglas). */
  modulos: string[];
  estado: EstadoUsuario;
  indiceOperador: number;
}

/**
 * Port de userCanManage (modelo heredado) y de canManageAny (firestore.rules): administrador,
 * o operador activo con la lista vacía o con alguno de los módulos.
 */
export function puedeGestionar(perfil: PerfilOperador | null | undefined, claves: ClaveModulo | readonly ClaveModulo[]): boolean {
  if (perfil?.estado !== 'active') return false;
  if (perfil.rol === 'admin') return true;
  if (perfil.rol !== 'data_operator') return false;
  const lista: readonly string[] = typeof claves === 'string' ? [claves] : claves;
  return perfil.modulos.length === 0 || lista.some((k) => perfil.modulos.includes(k));
}

export function esAdmin(perfil: PerfilOperador | null | undefined): boolean {
  return perfil?.estado === 'active' && perfil.rol === 'admin';
}

/** Pantallas del panel nuevo. Cada pantalla declara su clave y el menú se filtra con ella. */
export type Pantalla =
  | 'tablero'
  | 'cuenta'
  | 'vehiculos'
  | 'vehiculos-instituciones'
  | 'directorio'
  | 'canales'
  | 'paginas'
  | 'usuarios'
  | 'bitacora'
  | 'tableros'
  | 'riesgo'
  | 'metricas'
  | 'guia-tecnica'
  | 'textos'
  | 'apariencia'
  | 'guia-multilingue'
  | 'ayuda'
  | 'visitas';

/** Port de hasAccessToModule (admin/js/app.js) para las pantallas de este panel. */
export function puedeVerPantalla(perfil: PerfilOperador | null | undefined, pantalla: Pantalla): boolean {
  if (perfil?.estado !== 'active') return false;
  switch (pantalla) {
    case 'tablero':
    case 'cuenta':
    case 'ayuda':
      return true;
    case 'usuarios':
      return esAdmin(perfil);
    case 'vehiculos':
    case 'vehiculos-instituciones':
      return puedeGestionar(perfil, 'vehiculos');
    case 'directorio':
      return puedeGestionar(perfil, 'directorio');
    case 'canales':
      return puedeGestionar(perfil, 'canales');
    case 'paginas':
      return puedeGestionar(perfil, ['page-visibility', 'portal']);
    case 'bitacora':
      return puedeGestionar(perfil, 'audit');
    case 'tableros':
      return puedeGestionar(perfil, 'tableros');
    case 'riesgo':
      return puedeGestionar(perfil, 'riesgo');
    case 'metricas':
      return puedeGestionar(perfil, 'portal');
    case 'guia-tecnica':
      // Detalle técnico (arquitectura, reglas, despliegue): solo administración. El módulo 'guide' ya no
      // la abre; sigue dando acceso a la «Guía multilingüe». La ayuda de uso diario es la pantalla 'ayuda'.
      return esAdmin(perfil);
    case 'textos':
      // «Textos e idiomas»: el español de cada página lo edita su módulo; las traducciones, el de idiomas.
      return puedeGestionar(perfil, ['portal', 'directorio', 'tableros', 'canales', 'riesgo', 'vehiculos', 'multilingual-guide']);
    case 'apariencia':
      return puedeGestionar(perfil, ['portal', 'canales', 'directorio', 'tableros', 'riesgo', 'vehiculos']);
    case 'guia-multilingue':
      return puedeGestionar(perfil, ['multilingual-guide', 'guide', 'portal', 'canales']);
    case 'visitas':
      // Administración, o el módulo `visits` asignado a propósito («todos los módulos» no lo incluye).
      return puedeVerVisitas(perfil);
  }
}

/** true si el perfil puede regenerar el paquete público (reglas de `published_data/{clave}`). */
export function puedePublicar(perfil: PerfilOperador | null | undefined, clave: BundleKey): boolean {
  return puedeGestionar(perfil, MODULOS_DE_PAQUETE[clave]);
}

/** Rol que se anota en la bitácora (igual que auditRole del panel heredado). */
export function rolBitacora(perfil: Pick<PerfilOperador, 'rol' | 'indiceOperador'>): string {
  return perfil.rol === 'admin' ? 'admin' : `data_operator_${perfil.indiceOperador || 1}`;
}

export const ETIQUETAS_ROL: Readonly<Record<Rol, string>> = Object.freeze({
  admin: 'Administrador(a)',
  data_operator: 'Operador(a) de datos'
});

/**
 * Nombre de cada pantalla tal como lo dice el menú del panel: el menú (apps/admin/src/lib/rutas.ts),
 * la bitácora y los nombres de los archivos exportados lo toman de aquí.
 */
export const NOMBRES_PANTALLA: Readonly<Record<Pantalla, string>> = Object.freeze({
  tablero: 'Inicio',
  cuenta: 'Mi cuenta',
  vehiculos: 'Vehículos',
  'vehiculos-instituciones': 'Instituciones vehiculares',
  directorio: 'Directorio',
  canales: 'Canales',
  paginas: 'Visibilidad de páginas',
  usuarios: 'Usuarios',
  bitacora: 'Bitácora',
  tableros: 'Tu Gobierno en Números',
  riesgo: 'Riesgo en la Mira',
  metricas: 'Métricas de portada',
  'guia-tecnica': 'Guía técnica',
  textos: 'Textos e idiomas',
  apariencia: 'KPIs e imágenes',
  'guia-multilingue': 'Guía multilingüe',
  ayuda: 'Ayuda',
  visitas: 'Visitas'
});
