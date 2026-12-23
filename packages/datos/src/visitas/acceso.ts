// Quién puede leer las visitas (lo decide el servidor en cada petición, con el perfil de la cuenta):
//
// - administrador activo                         → 'admin' (lee y depura)
// - operador activo con el módulo `visits` EXPLÍCITO → 'lector'
// - todo lo demás (inactivo, quitado del panel, operador sin `visits`) → sin acceso
//
// «Todos los módulos» (`modules: []`) NO incluye las visitas: son datos de comportamiento de la
// ciudadanía, no contenido del portal, y se dan solo a quien se le asignen a propósito.

export type RolVisitas = 'admin' | 'lector';

export interface PerfilParaVisitas {
  uid: string;
  rol: string;
  estado: string;
  modulos: readonly string[];
}

export function rolVisitasEsperado(p: PerfilParaVisitas | null | undefined): RolVisitas | null {
  if (p?.estado !== 'active') return null;
  if (p.rol === 'admin') return 'admin';
  if (p.rol === 'data_operator' && p.modulos.includes('visits')) return 'lector';
  return null;
}

/** true si el perfil puede leer las visitas. */
export function puedeVerVisitas(p: PerfilParaVisitas | null | undefined): boolean {
  return rolVisitasEsperado(p) !== null;
}
