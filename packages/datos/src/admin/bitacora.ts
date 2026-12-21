// Bitácora en palabras: cómo se muestran (y exportan) las entradas de `pia_audit_logs` a una persona
// que audita, sin claves internas, sin jerga de almacenamiento y con el registro nombrado.
//
// Forma de las entradas que escribe el panel desde 2026-12-20 (las anteriores se siguen mostrando):
// - `module`: la pantalla del panel donde se hizo el cambio (`Pantalla` de ./permisos.ts: 'directorio',
//   'vehiculos-instituciones', 'paginas', 'usuarios', 'tablero' para publicar o exportar…).
// - `target`: el registro afectado en palabras («Ministerio de Finanzas Públicas (MINFIN)»,
//   «O-123ABC», «persona@cnc.gob.gt»). Los números de registro se reutilizan tras borrar, así que el
//   nombre es lo que identifica el registro en la bitácora.
// - `record_id`: el identificador técnico (número, placa, correo, clave).
// - `details`: una frase que dice qué pasó y con qué registro, sin «en FIREBASE».

import { marcarCaracteres } from '../caracteres';
import { cambiosEnTexto, fechaHoraGuatemala } from './auditoria';
import type { EntradaBitacora } from './modelo';
import { NOMBRES_PANTALLA } from './permisos';
import { ACCION_ALTA_USUARIO } from './mensajes-alta';

/**
 * Quién escribió los documentos de la entrada y por tanto qué comprobó sus valores. Las altas de
 * usuarios las escribe el servidor con el Admin SDK (función `crearUsuario` o script): las reglas no
 * pasan por ahí (el navegador no puede crear cuentas), los comprobó el código del servidor.
 */
export function escritorDeEntrada(e: Pick<EntradaBitacora, 'action' | 'userRole'>): 'reglas' | 'funcion' | 'script' {
  if (e.userRole === 'script') return 'script';
  return e.action === ACCION_ALTA_USUARIO ? 'funcion' : 'reglas';
}

/** Título de la tabla de cambios según quién los escribió («Ver cambios»). */
export function tituloCambiosComprobados(e: Pick<EntradaBitacora, 'action' | 'userRole'>): string {
  switch (escritorDeEntrada(e)) {
    case 'funcion': return 'Campos escritos por la función del servidor (crearUsuario; los comprobó su código, no las reglas)';
    case 'script': return 'Campos escritos por el script de administración (Admin SDK; no pasan por las reglas)';
    default: return 'Campos que cambiaron (comprobados por las reglas)';
  }
}

/** Claves de módulo de las entradas anteriores (y del modelo heredado) -> nombre del menú. */
const MODULOS_ANTERIORES: Readonly<Record<string, string>> = Object.freeze({
  users: 'Usuarios',
  audit: 'Bitácora',
  guide: 'Guía técnica',
  'multilingual-guide': 'Guía multilingüe',
  'page-visibility': 'Visibilidad de páginas',
  vehiculos_instituciones: 'Instituciones vehiculares',
  portal: 'Portada del sitio',
  sistema: 'Sistema',
  sesion: 'Sesiones (ingreso y salida)'
});

/**
 * Opciones del filtro «Pantalla» de la bitácora: cada una con los valores de `module` que la
 * representan (la clave actual y la de las entradas anteriores; a lo sumo 3, límite de la consulta).
 */
export const PANTALLAS_FILTRO_BITACORA: readonly { etiqueta: string; modulos: readonly string[] }[] = Object.freeze([
  { etiqueta: 'Sesiones (ingreso y salida)', modulos: ['sesion'] },
  { etiqueta: NOMBRES_PANTALLA.tablero, modulos: ['tablero'] },
  { etiqueta: NOMBRES_PANTALLA.vehiculos, modulos: ['vehiculos'] },
  { etiqueta: NOMBRES_PANTALLA['vehiculos-instituciones'], modulos: ['vehiculos-instituciones', 'vehiculos_instituciones'] },
  { etiqueta: NOMBRES_PANTALLA.directorio, modulos: ['directorio'] },
  { etiqueta: NOMBRES_PANTALLA.canales, modulos: ['canales'] },
  { etiqueta: NOMBRES_PANTALLA.tableros, modulos: ['tableros'] },
  { etiqueta: NOMBRES_PANTALLA.riesgo, modulos: ['riesgo'] },
  { etiqueta: NOMBRES_PANTALLA.metricas, modulos: ['metricas', 'portal'] },
  { etiqueta: NOMBRES_PANTALLA.paginas, modulos: ['paginas', 'page-visibility'] },
  { etiqueta: NOMBRES_PANTALLA.textos, modulos: ['textos'] },
  { etiqueta: NOMBRES_PANTALLA.apariencia, modulos: ['apariencia'] },
  { etiqueta: NOMBRES_PANTALLA['guia-multilingue'], modulos: ['guia-multilingue', 'multilingual-guide'] },
  { etiqueta: NOMBRES_PANTALLA.usuarios, modulos: ['usuarios', 'users'] },
  { etiqueta: NOMBRES_PANTALLA.bitacora, modulos: ['bitacora', 'audit'] },
  { etiqueta: NOMBRES_PANTALLA.visitas, modulos: ['visitas'] }
]);

/**
 * Tipos de acción (tarjetas de conteo y filtro «Tipo de acción»), cada uno con sus valores de `action`
 * (a lo sumo 10, límite de la consulta). Una acción nueva que no esté aquí se ve con «Todas».
 */
export const GRUPOS_ACCION_BITACORA: Readonly<Record<string, readonly string[]>> = Object.freeze({
  Creaciones: ['CREACIÓN'],
  Actualizaciones: [
    'ACTUALIZACIÓN', 'ACTUALIZACIÓN DE USUARIO', 'ACTUALIZACIÓN DE ROL', 'ACTUALIZACIÓN DE PERMISOS', 'RESTAURACIÓN',
    'PÁGINA MOSTRADA', 'PÁGINA OCULTADA', 'IMPORTACIÓN', 'ACTIVACIÓN DE USUARIO', 'DESACTIVACIÓN DE USUARIO'
  ],
  Eliminaciones: ['ELIMINACIÓN', 'ELIMINACIÓN DE USUARIO'],
  Sesiones: ['INICIO DE SESIÓN', 'CIERRE DE SESIÓN', 'CIERRE POR INACTIVIDAD', 'CIERRE POR 12 HORAS'],
  'Exportaciones y publicaciones': ['EXPORTACIÓN', 'PUBLICACIÓN', 'VERIFICACIÓN DE PUBLICACIÓN', 'RESTABLECIMIENTO DE CONTRASEÑA'],
  // Las exportaciones de visitas cuentan en «Exportaciones y publicaciones» (acción EXPORTACIÓN).
  'Depuraciones de visitas': ['DEPURACIÓN DE VISITAS']
});

/** Clave del conteo sin filtro de acción (todas las entradas del rango) que acompaña a los grupos. */
export const CONTEO_TOTAL_BITACORA = 'Total';
/** Tarjeta de red de seguridad: entradas con una acción que no está en ningún grupo. */
export const CONTEO_OTRAS_BITACORA = 'Otras acciones';

/**
 * Tarjetas del conteo por tipo: los grupos, «Otras acciones» (total menos la suma de los grupos) y el
 * total, para que las tarjetas siempre sumen el total. Sin el total (filtro por un tipo) o con algún
 * conteo desconocido (null: demasiadas entradas para contar), «Otras acciones» también es null.
 */
export function tarjetasConteoBitacora(conteos: Readonly<Record<string, number | null>>): [string, number | null][] {
  const grupos = Object.entries(conteos).filter(([k]) => k !== CONTEO_TOTAL_BITACORA);
  if (!(CONTEO_TOTAL_BITACORA in conteos)) return grupos;
  const total = conteos[CONTEO_TOTAL_BITACORA] ?? null;
  const conocidos = grupos.every(([, n]) => n !== null);
  const otras = total !== null && conocidos ? Math.max(0, total - grupos.reduce((s, [, n]) => s + (n ?? 0), 0)) : null;
  return [...grupos, [CONTEO_OTRAS_BITACORA, otras], [CONTEO_TOTAL_BITACORA, total]];
}

/** Pantalla (o módulo) de una entrada, con el nombre que usa el menú. */
export function moduloBitacoraVisible(e: Pick<EntradaBitacora, 'module' | 'target'>): string {
  // Entradas anteriores: el destino técnico dice mejor la pantalla que el módulo de permisos.
  if (/^pages_visibility\b/.test(e.target)) return NOMBRES_PANTALLA.paginas;
  if (/^ui_config\b/.test(e.target)) return NOMBRES_PANTALLA.apariencia;
  if (/^pia_textos_i18n\b/.test(e.target)) return NOMBRES_PANTALLA.textos;
  if (/^data_portal\b/.test(e.target)) return NOMBRES_PANTALLA.metricas;
  const pantalla = (NOMBRES_PANTALLA as Readonly<Record<string, string>>)[e.module];
  return pantalla ?? MODULOS_ANTERIORES[e.module] ?? e.module;
}

/** Rol en palabras: «Administrador(a)», «Operador(a) de datos N.º 871», «Script de administración». */
export function rolBitacoraVisible(rol: string): string {
  if (rol === 'admin') return 'Administrador(a)';
  if (rol === 'script') return 'Script de administración';
  const m = /^data_operator(?:_(\d{1,4}))?$/.exec(rol);
  if (m) return m[1] ? `Operador(a) de datos N.º ${m[1]}` : 'Operador(a) de datos';
  return rol;
}

/** true si el destino es un nombre técnico de colección o paquete (entradas anteriores). */
function destinoTecnico(target: string): boolean {
  return target.endsWith('(FIREBASE)') || /^(pia_|published_data|ui_config|pages_visibility|canales_settings|data_portal)/.test(target);
}

/** Registro afectado en palabras: el nombre (entradas nuevas) o, si no lo hay, el identificador. */
export function registroBitacoraVisible(e: Pick<EntradaBitacora, 'target' | 'recordId'>): string {
  const t = e.target.trim();
  if (t && !destinoTecnico(t)) return t;
  return e.recordId.trim() || '—';
}

/**
 * Textos de la entrada que escribió el panel (nombre del registro, detalle), con cada carácter fuera
 * del teclado en español nombrado por su código: «Qʼ [U+02BC …]eqchiʼ», «8꞉ [U+A789 …]00». Es lo que
 * muestran la lista, «Ver cambios» y la exportación (7.ª ronda, Luis).
 */
export function registroBitacoraMarcado(e: Pick<EntradaBitacora, 'target' | 'recordId'>): string {
  return marcarCaracteres(registroBitacoraVisible(e), { inusuales: true });
}
export function detalleBitacoraMarcado(detalle: string): string {
  return marcarCaracteres(detalleBitacoraVisible(detalle), { inusuales: true });
}

/**
 * Documento que la entrada escribió de verdad (rutas[0], comprobado por las reglas: G de la segunda
 * ronda). El «Registro» (`target`) lo escribe el panel en palabras y las reglas no lo pueden
 * comprobar, así que la pantalla y la exportación muestran este dato al lado.
 */
export function documentoBitacora(e: Pick<EntradaBitacora, 'rutas' | 'recordId'>): string {
  return e.rutas[0] ?? e.recordId;
}

/** Detalle sin la jerga de almacenamiento que traían las entradas anteriores («en FIREBASE»). */
export function detalleBitacoraVisible(detalle: string): string {
  return detalle.replace(/\s+en FIREBASE\b/g, '').replace(/\s*\(FIREBASE\)/g, '').replace(/\.\s+Actualizado por\b/g, '. Por');
}

/**
 * Encabezados y filas de la exportación de la bitácora (CSV), en palabras: la fecha en hora de
 * Guatemala (como la pantalla) y en ISO 8601 UTC (para ordenar y cruzar), y los cambios campo a campo.
 */
export const ENCABEZADOS_BITACORA = Object.freeze([
  'Fecha y hora (Guatemala)', 'Fecha (UTC, ISO 8601)', 'Usuario', 'Rol', 'Acción', 'Pantalla', 'Registro', 'Documento escrito',
  'Detalle', 'Cambios comprobados (antes → después)', 'Otros cambios declarados por el panel (no comprobados)',
  'Comprobado por'
]);

const COMPROBADO_POR = Object.freeze({ reglas: 'Reglas de la base de datos', funcion: 'Función del servidor (crearUsuario)', script: 'Script de administración' });

export function filaBitacora(e: EntradaBitacora): string[] {
  return [
    fechaHoraGuatemala(e.timestamp), e.timestamp, e.user, rolBitacoraVisible(e.userRole), e.action, moduloBitacoraVisible(e),
    registroBitacoraMarcado(e), documentoBitacora(e), detalleBitacoraMarcado(e.details), cambiosEnTexto(e.cambios),
    cambiosEnTexto(e.cambiosDeclarados), COMPROBADO_POR[escritorDeEntrada(e)]
  ];
}

/** «Ministerio de Finanzas Públicas (MINFIN)»: nombre con siglas, para destino y detalle. */
export function nombreConSiglas(nombre: string, siglas = ''): string {
  const n = nombre.trim();
  const s = siglas.trim();
  return s && s !== 'N/A' && s !== n ? `${n} (${s})` : n;
}
