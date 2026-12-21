// Quién puede leer las visitas. Los roles del panel viven en Firestore (`pia_users_roles`) y las
// reglas de Realtime Database no pueden leer Firestore; por eso la base de visitas tiene su propia
// lista de lectores, /visitas_acceso/{uid} = { rol: 'admin' | 'lector', por, ts }, que se deriva de los
// roles con esta función (la misma en el panel y en scripts/firebase/visitas-acceso.mjs):
//
// - administrador activo                         → 'admin' (lee, depura y mantiene la lista)
// - operador activo con el módulo `visits` EXPLÍCITO → 'lector'
// - todo lo demás (inactivo, quitado del panel, operador sin `visits`) → sin entrada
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

/** true si el perfil puede abrir la pantalla «Visitas» (solo interfaz: decide database.rules.json). */
export function puedeVerVisitas(p: PerfilParaVisitas | null | undefined): boolean {
  return rolVisitasEsperado(p) !== null;
}

export interface CambiosAcceso {
  /** uid → rol a escribir. */
  poner: Record<string, RolVisitas>;
  /** uid a quitar. */
  quitar: string[];
}

/**
 * Diferencia entre la lista guardada y la esperada. `excepto` (el propio uid) nunca se toca: las
 * reglas no dejan que alguien cambie su propia entrada.
 */
export function diferenciaAcceso(
  actual: Readonly<Record<string, RolVisitas>>,
  perfiles: readonly PerfilParaVisitas[],
  excepto = ''
): CambiosAcceso {
  const esperado = new Map<string, RolVisitas>();
  for (const p of perfiles) {
    const r = rolVisitasEsperado(p);
    if (r) esperado.set(p.uid, r);
  }
  const poner: Record<string, RolVisitas> = {};
  const quitar: string[] = [];
  for (const [uid, rol] of esperado) if (uid !== excepto && actual[uid] !== rol) poner[uid] = rol;
  for (const uid of Object.keys(actual)) if (uid !== excepto && !esperado.has(uid)) quitar.push(uid);
  return { poner, quitar };
}
