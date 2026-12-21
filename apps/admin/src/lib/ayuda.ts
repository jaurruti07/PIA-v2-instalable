// Ayuda para quienes usan el panel: una sola fuente para el recorrido guiado de cada pantalla
// (components/Recorrido.tsx: sus pasos y lo que señala cada uno), la página Ayuda (/ayuda/) y el
// manual de usuario (docs/manual-de-usuario.md, que genera scripts/admin/generar-manual.mjs).
//
// Solo datos: sin React ni Firebase (el generador del manual lo importa desde Node). Cada paso cita
// los botones y menús tal como los muestra la pantalla, entre «comillas latinas». Si cambia una
// etiqueta en una pantalla, cámbiela aquí y corra `npm run manual:generar`
// (`tests/unit/manual-usuario.test.mjs` falla si el manual quedó desactualizado, y
// `tests/e2e/admin/ayuda.spec.ts` revisa que cada etiqueta citada exista en su pantalla, y
// `tests/e2e/admin/recorridos.spec.ts` que cada paso del recorrido señale algo que existe).
//
// Lo que no todos pueden hacer:
// - Una pantalla se muestra en la Ayuda solo a quien la ve en el menú (`puedeVerPantalla`); las de
//   administración llevan `administracion: true` y en el manual van bajo «Solo administración».
// - Una guía con `pantallas` se muestra solo a quien ve alguna de ellas (y, con `modulos`, a quien
//   tiene alguno de esos módulos); `quien` dice quién puede.
// - Un paso o nota que empieza con PREFIJO_SOLO_ADMIN solo lo ven las cuentas de administración.
import {
  LARGO_MINIMO_CONTRASENA, MODULOS_ASIGNABLES, NOMBRES_PANTALLA as N, esAdmin, puedeGestionar, puedeVerPantalla,
  type ClaveModulo, type Pantalla, type PerfilOperador
} from '@pia/datos/admin';
import { plural } from './formato';

/** Comienzo de los pasos y notas que solo ve la administración (el manual los conserva). */
export const PREFIJO_SOLO_ADMIN = 'Solo administración: ';

/**
 * Cuándo ve la ciudadanía un cambio en los módulos que publican paquetes. Es el mismo texto que
 * CUANDO_SE_VE de ./sitioPublico.ts (la prueba del manual compara los dos).
 */
export const CUANDO_SE_VE_PAQUETES = 'La ciudadanía ve cada cambio a más tardar 1 minuto después de guardarlo.';

/**
 * Única frase sobre cuándo el panel vuelve a pedir la contraseña (Reautenticar.tsx, VIGENCIA_MS = 4 min).
 * Toda mención de la contraseña de confirmación en la ayuda usa esta frase (regla en
 * tests/unit/manual-usuario.test.mjs): así nunca se dice «pide la contraseña» sin la condición.
 */
export const REAUTENTICACION = 'El panel le pide su contraseña solo si hace más de 4 minutos que ingresó o que la confirmó por última vez.';
const NO_PUBLICO = 'No aplica: esta pantalla es solo del panel y no cambia nada del sitio público.';
const SI_OCULTA = 'Si la página está oculta, el sitio público no la muestra en el menú y quien abre su dirección va a la portada: la administración decide cuándo se muestra.';
/** Botones de alta de todos los módulos (el manual los nombra todos; cada cuenta ve solo los suyos). */
const ALTAS: readonly (readonly [Pantalla, string])[] = [
  ['directorio', 'Nuevo registro'], ['vehiculos', 'Nuevo vehículo'], ['tableros', 'Nuevo tablero'],
  ['riesgo', 'Nueva institución'], ['metricas', 'Nueva métrica']
];
/** Listas con «Buscar por…» (Instituciones vehiculares tiene su propio filtro). */
const LISTAS_BUSCAR: readonly (readonly [Pantalla, string])[] = [
  ['directorio', 'Directorio'], ['canales', 'Canales'], ['tableros', 'Tableros'], ['riesgo', 'Riesgo'],
  ['metricas', 'Métricas'], ['usuarios', 'Usuarios']
];
const conY = (l: readonly string[], y: string) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${y} ${l[l.length - 1]}`);
const citas = (l: readonly string[]) => l.map((t) => `«${t}»`);
/** «Nuevo registro», «Nuevo vehículo»… de las pantallas indicadas (sin repetir). */
function botonesAlta(ver: (p: Pantalla) => boolean): string {
  const etiquetas = [...new Set(ALTAS.filter(([p]) => ver(p) || (p === 'directorio' && ver('canales'))).map(([, e]) => e))];
  return conY(citas(etiquetas), 'o');
}
/** Frase de búsqueda en las listas que ve la cuenta. */
function fraseBuscar(ver: (p: Pantalla) => boolean): string {
  const listas = LISTAS_BUSCAR.filter(([p]) => ver(p)).map(([, n]) => n);
  const inst = ver('vehiculos-instituciones');
  if (!listas.length) return inst ? 'En Instituciones vehiculares, escriba en «Filtrar por nombre, siglas o sector»: la lista se filtra mientras escribe.' : '';
  return `En ${listas.length === 1 ? 'la lista de' : 'las listas de'} ${conY(listas, 'y')}, escriba en el campo «Buscar por…» de la lista${inst ? ' (en Instituciones vehiculares, «Filtrar por nombre, siglas o sector»)' : ''}: la lista se filtra mientras escribe.`;
}
/** Frases que solo ve quien abre esa pantalla (las demás cuentas no tienen ese módulo). */
const SOLO_PANTALLA = new Map<string, Pantalla>();
function soloCon(pantalla: Pantalla, texto: string): string {
  SOLO_PANTALLA.set(texto, pantalla);
  return texto;
}
/** Fragmentos que se quitan de una frase a quien no ve esa pantalla. */
const FRAGMENTOS_DE: readonly (readonly [Pantalla, string])[] = [
  ['vehiculos', ' (sin la flota de vehículos)'], ['vehiculos', '; la flota de vehículos completa, solo la administración']
];
const TODAS = () => true;
const ALTAS_TODAS = botonesAlta(TODAS);
const BUSCAR_TODAS = fraseBuscar(TODAS);

const PESTANAS_MODULO =
  'Los textos, KPIs e imágenes de cabecera de la página pública están en las pestañas «Textos de la página», «KPIs» e «Imágenes de fondo»; la lista vuelve con «Registros».';

/**
 * Un paso del recorrido guiado de una pantalla. Es también un paso (o una nota) de la Ayuda y del
 * manual: el mismo texto en los tres lugares.
 */
export interface PasoAyuda {
  /** Título corto del paso en el recorrido. */
  titulo: string;
  /** Texto del paso: lo que dice el recorrido, la Ayuda y el manual. */
  texto: string;
  /**
   * Qué se señala en la pantalla: `boton:<texto visible>`, `campo:<etiqueta>`, `pestana:<nombre>`,
   * `css:<selector>`; varias opciones separadas por ` || ` (la primera que esté a la vista). Sin valor,
   * el título de la pantalla.
   */
  ancla?: string;
  /** Pestaña de la pantalla que el recorrido abre antes de este paso (su nombre visible). */
  pestana?: string;
  /** Detalle o caso especial, no un paso de la tarea: la Ayuda y el manual lo ponen en «Tenga en cuenta». */
  nota?: boolean;
  /** El control solo existe en algunas situaciones (lista vacía, sin observaciones…): si no está, el paso se explica sin señalar nada. */
  opcional?: boolean;
  /**
   * Va en el recorrido «Todas las opciones», no en el esencial que se abre solo (≤ 8 pasos). Las notas
   * lo son siempre. Así el primer día se ve lo básico y toda la configuración sigue explicada.
   */
  avanzado?: boolean;
}

/** Ayuda de una pantalla: su recorrido guiado y cuándo se nota en el sitio público. */
export interface AyudaPantalla {
  /** Nombre de la pantalla, como lo dice el menú. */
  titulo: string;
  /** Tarea principal de la pantalla, en una frase (primer paso del recorrido). */
  tarea: string;
  /** Quién ve la pantalla en el menú (según los módulos de la cuenta). */
  quien: string;
  /** Pasos del recorrido, en orden (los pasos y las notas). */
  recorrido: readonly PasoAyuda[];
  /** Una frase: cuándo ve el público lo que se cambia aquí. */
  cuandoLoVe: string;
  /** Pantalla de administración: en el manual va bajo «Solo administración». */
  administracion?: boolean;
}

/** Con los pasos y las notas como textos (la Ayuda, el manual y la prueba de citas los usan así). */
export interface AyudaPantallaTextos extends AyudaPantalla {
  pasos: readonly string[];
  notas: readonly string[];
}

const paso = (titulo: string, texto: string, ancla?: string, extra: Partial<PasoAyuda> = {}): PasoAyuda =>
  ({ titulo, texto, ...(ancla ? { ancla } : {}), ...extra });
const nota = (titulo: string, texto: string, ancla?: string, extra: Partial<PasoAyuda> = {}): PasoAyuda =>
  paso(titulo, texto, ancla, { ...extra, nota: true });

/** Pasos comunes de los módulos de contenido (Vehículos, Directorio, Canales, Tableros, Riesgo). */
const VER_SITIO = paso('Ver en el sitio público', '«Ver en el sitio público» abre la página pública de este módulo en otra pestaña, para revisar lo que ve la ciudadanía.', 'css:[data-prueba="ver-sitio-publico"]');
const FRANJA = nota('Página visible u oculta', 'La franja de visibilidad (resaltada) dice si la página está «Visible en el portal» u «Oculta (en preparación)».', 'css:[data-prueba="franja-visibilidad"]', { opcional: true });
const SIN_GUARDAR = nota('Cambios sin guardar', 'Si sale de la pantalla, cambia de pestaña, cierra un formulario o pulsa Atrás del navegador con datos escritos sin guardar, el panel pregunta «Hay cambios sin guardar»: «Seguir editando» vuelve al formulario y «Descartar cambios» los pierde. Atrás con un formulario abierto en el que no escribió nada solo lo cierra (no sale de la pantalla).');
const PUBLICACION_PENDIENTE = nota('Si la publicación falla', 'Cada cambio guardado se publica solo. Si la publicación falla, aparece el aviso «Hay cambios guardados que todavía no se ven en el sitio público» con «Reintentar publicación»: púlselo (lo guardado no se pierde).');
const PESTANAS_RECORRIDO: readonly PasoAyuda[] = [
  paso('Pestañas del módulo', PESTANAS_MODULO, 'css:main [role="tablist"]', { avanzado: true }),
  paso('Textos de la página', 'En «Textos de la página» corrige los títulos y explicaciones de la página pública: escriba en el cuadro del texto y pulse su «Guardar». Cada texto se publica por separado; «Deshacer» vuelve a lo que había.', 'campo:Idioma', { pestana: 'Textos de la página', avanzado: true }),
  paso('KPIs de la cabecera', 'En «KPIs» están las cifras de la cabecera de la página pública: «Nuevo KPI» agrega una, «Editar» la cambia y el interruptor la muestra u oculta.', 'boton:Nuevo KPI', { pestana: 'KPIs', avanzado: true }),
  paso('Imágenes de fondo', 'En «Imágenes de fondo» está el carrusel de la cabecera: «Agregar imagen» elige una imagen que el sitio ya publica (con su miniatura) o una dirección https; no se suben archivos.', 'boton:Agregar imagen', { pestana: 'Imágenes de fondo', avanzado: true })
];
/**
 * Qué valores rechazan los formularios del módulo (los mismos límites de la validación de @pia/datos y
 * de firestore.rules). Explicación sin control señalado: vale para todos los campos del formulario.
 */
function queRechaza({ web = false, correo = false, telefono = false } = {}): PasoAyuda {
  const partes = ['Cada texto tiene un largo máximo: el cuadro muestra «N de M caracteres» y no deja escribir más.'];
  if (web) partes.push('Las direcciones web deben empezar con http:// o https:// y escribirse con letras simples (sin tildes, sin ñ).');
  if (correo) partes.push('Los correos se escriben con letras simples.');
  if (telefono) partes.push('El teléfono se escribe como texto corto (por ejemplo «2230-5000 ext. 123 al 125» o «Tel. 2411-1111»).');
  partes.push('Ningún campo acepta caracteres invisibles o de control ni letras o números de otros alfabetos o de ancho completo que parecen iguales a los nuestros (posible suplantación): el formulario dice cuál es y en qué campo está.');
  partes.push('Los espacios especiales (de no separación, finos, ideográficos…) y los tabuladores de un campo que usted escribe, pega o edita se guardan como espacios comunes, y el aviso que confirma el guardado dice cuántos y en qué campos; los campos que no toca se guardan tal como estaban.');
  return paso('Qué valores rechaza el formulario', partes.join(' '), undefined, { avanzado: true });
}

/** Espacios especiales en módulos sin «Qué valores rechaza el formulario» (Apariencia, Usuarios). */
const ESPACIOS_COMUNES = nota('Espacios especiales', 'Los espacios especiales (de no separación, finos, ideográficos…) y los tabuladores que usted escribe o pega se guardan como espacios comunes, y el aviso que confirma el guardado dice cuántos y en qué campos.');

/** Buscar, editar, eliminar y exportar en una lista con «Buscar por…». */
function lista(buscar: string, alta: string, unidad: string): PasoAyuda[] {
  return [
    paso('Buscar', `Escriba en «${buscar}» para encontrar ${unidad}: la lista se filtra mientras escribe.`, `campo:${buscar}`),
    paso('Agregar', `Para agregar uno, pulse «${alta}», llene los campos (los que llevan * son obligatorios) y pulse «Guardar».`, `boton:${alta}`),
    paso('Editar y eliminar', 'En cada fila, «Editar» abre el formulario para corregir y «Guardar»; «Eliminar» pide confirmación y no se puede deshacer (mientras se elimina, la fila dice «Eliminando…»).', 'boton:Editar', { opcional: true }),
    paso('Exportar', 'Para guardar una copia, abra «Más acciones» y elija CSV (se abre en Excel) o JSON. Si escribió una búsqueda, puede exportar solo lo filtrado.', 'boton:Más acciones')
  ];
}

/** Pantallas con ayuda y recorrido, en el orden del menú. */
const PANTALLAS: Readonly<Partial<Record<Pantalla, AyudaPantalla>>> = {
  tablero: {
    titulo: N.tablero,
    tarea: 'Ver de un vistazo sus módulos y lo que tiene pendiente.',
    quien: 'Todas las cuentas.',
    recorrido: [
      paso('Sus módulos', 'Al ingresar, «Mi trabajo» muestra una tarjeta por cada módulo de contenido de su cuenta, con lo que hoy ve la ciudadanía.', 'css:.tarjeta-modulo', { opcional: true }),
      paso('Atajos de cada tarjeta', `En cada tarjeta, «Abrir» lleva al módulo, el botón de alta (${ALTAS_TODAS}, según el módulo) abre el formulario vacío y «Ver en el sitio» abre la página pública en otra pestaña.`, 'boton:Abrir', { opcional: true }),
      paso('Pendientes', 'Revise «Pendientes»: son los asuntos que conviene atender primero; cada uno trae su botón.', 'css:[data-prueba="pendientes"] || css:[data-prueba="sin-pendientes"]'),
      paso('Actualizar', '«Actualizar» vuelve a leer los datos. Mientras no lo pulse (o guarde algo), el inicio muestra lo que leyó al abrirlo en esta sesión (así abre más rápido).', 'css:[data-prueba="actualizar-inicio"]'),
      paso('Copia de respaldo', 'En «Más acciones» puede descargar una copia de respaldo de sus módulos en JSON (sin la flota de vehículos).', 'boton:Más acciones', { avanzado: true }),
      paso('Republicar', `${PREFIJO_SOLO_ADMIN}«Republicar datos públicos» vuelve a generar todo lo que lee el sitio público. ${REAUTENTICACION} En «Más acciones» están «Exportar todo (.json)» y «Exportar la flota completa (.json)».`, 'boton:Republicar datos públicos'),
      paso('Verificar publicación', `${PREFIJO_SOLO_ADMIN}«Verificar publicación» (en «Más acciones») recalcula lo que debería mostrar el sitio público y lo compara con los paquetes publicados en la base de datos (los que lee el sitio), sin publicar nada. No mira la pantalla de cada visitante: un navegador puede tardar hasta 1 minuto en tomar un paquete nuevo. Elija «Qué verificar» para leer solo una parte; queda en la bitácora.`, 'boton:Más acciones', { avanzado: true }),
      PUBLICACION_PENDIENTE,
      nota('Recorridos y ayuda', 'Cada pantalla tiene su recorrido: lo esencial se abre solo la primera vez y se repite con el botón «Cómo funciona esta pantalla» (resaltado); el botón «Todas las opciones» explica cada configuración. La «Ayuda» del menú trae todo por escrito.', 'css:[data-prueba="abrir-recorrido"]', { avanzado: false })
    ],
    cuandoLoVe: NO_PUBLICO
  },
  vehiculos: {
    titulo: N.vehiculos,
    tarea: 'Buscar, registrar, corregir o eliminar vehículos de la flota oficial.',
    quien: 'Cuentas con el módulo de vehículos («Transparencia Vehicular»).',
    recorrido: [
      paso('Buscar por placa', 'Escriba la placa o su inicio en «Placa (o su inicio)» (por ejemplo O-123ABC); si quiere, elija una «Institución». Pulse «Buscar».', 'campo:Placa (o su inicio)'),
      paso('Cero en lugar de O', 'Si escribió un cero en lugar de la letra O (0-123ABC) y no hay resultados, la lista ofrece «¿Quiso decir O-…?»: púlselo para buscar con la letra O. El panel no cambia el cero por la letra O por su cuenta.', undefined, { avanzado: true }),
      paso('Agregar un vehículo', 'Para agregar uno, pulse «Nuevo vehículo», llene «Placa» e «Institución» (obligatorios) y los demás datos que tenga, y pulse «Guardar».', 'boton:Nuevo vehículo'),
      paso('Corregir o eliminar', 'Para corregir un vehículo, pulse «Editar» en su fila, cambie los datos y pulse «Guardar». Para quitarlo, «Eliminar» y confirme: no se puede deshacer.', 'boton:Editar', { opcional: true }),
      paso('Páginas de la lista', 'La lista muestra 25 vehículos por página: use «Anterior» y «Siguiente».', 'boton:Siguiente'),
      paso('Instituciones vehiculares', 'El catálogo de instituciones (criterios y documentos públicos) está en «Instituciones vehiculares».', 'boton:Instituciones vehiculares', { avanzado: true }),
      nota('Placas como las escribe SAT', 'Placas escritas como las escribe SAT: con O0-123ABC o P0-123ABC, el campo «Placa» avisa «Se guardará como O-123ABC.» (o P-…). Con M0-123ABC el formulario pregunta «¿Qué placa es M0-123ABC?» y usted elige M (motocicleta) o MO (motocicleta oficial): no se guarda hasta que elija.', 'boton:Nuevo vehículo'),
      nota('M y MO del mismo número', 'Si registra una placa M y ya existe la MO del mismo número (o al revés), el panel pregunta «¿Es el mismo vehículo?». Pulse «Volver al formulario» para revisar, o regístrela de todos modos si es otra moto.', 'boton:Nuevo vehículo'),
      nota('Cambiar la placa', 'Si al editar cambia la «Placa», el vehículo pasa a la placa nueva: la anterior deja de existir y en el sitio público ya no se encuentra (la bitácora guarda la placa anterior). Si la placa nueva ya está registrada, no se guarda. «Tipo de placa» sigue a la placa: si la placa trae su tipo (o usted elige M o MO), la lista cambia sola.', 'boton:Editar', { opcional: true }),
      nota('Sin exportación de la flota', 'Esta pantalla no exporta la flota: la lista lee los vehículos de 25 en 25, no la flota completa. Si necesita una copia completa, pídala a la administración.'),
      nota('Copia completa', `${PREFIJO_SOLO_ADMIN}la copia completa está en «Inicio» → «Más acciones» → «Exportar la flota completa (.json)». Lleva chasis y motor (datos internos) y cuesta una lectura por vehículo.`),
      VER_SITIO, FRANJA, SIN_GUARDAR, PUBLICACION_PENDIENTE, ...PESTANAS_RECORRIDO,
      queRechaza()
    ],
    cuandoLoVe:
      'Al momento en la búsqueda por placa (una pestaña que ya la había buscado debe recargar); los totales por institución, a más tardar 1 minuto después.'
  },
  'vehiculos-instituciones': {
    titulo: 'Instituciones vehiculares',
    tarea: 'Mantener el catálogo de instituciones con sus criterios y documentos públicos.',
    quien: 'Cuentas con el módulo de vehículos («Transparencia Vehicular»).',
    recorrido: [
      paso('Volver a Vehículos', 'Esta pantalla se abre desde «Vehículos» con «Instituciones vehiculares»; el enlace «Vehículos» de la ruta de navegación (resaltada) vuelve a esa pantalla.', 'css:.migas'),
      paso('Filtrar', 'Escriba en «Filtrar por nombre, siglas o sector» para encontrar una institución.', 'campo:Filtrar por nombre, siglas o sector'),
      paso('Editar', 'Pulse «Editar» en su fila para cambiar sus datos, criterios o documentos, y luego «Guardar».', 'boton:Editar', { opcional: true }),
      paso('Agregar o quitar', 'Para agregar una, pulse «Nueva institución». Para quitarla, «Eliminar» (solo si no tiene vehículos registrados).', 'boton:Nueva institución'),
      VER_SITIO, SIN_GUARDAR, PUBLICACION_PENDIENTE,
      queRechaza({ web: true })
    ],
    cuandoLoVe: `${CUANDO_SE_VE_PAQUETES} ${SI_OCULTA}`
  },
  directorio: {
    titulo: N.directorio,
    tarea: 'Mantener al día las Unidades de Información Pública del Organismo Ejecutivo.',
    quien: 'Cuentas con el módulo «Directorio Acceso al Ejecutivo».',
    recorrido: [
      ...lista('Buscar por nombre, siglas, tipo, contacto o enlace', 'Nuevo registro', 'un registro'),
      nota('Solicitud en línea', 'La casilla «solicitud en línea» queda marcada mientras haya enlaces de solicitud; para desmarcarla, borre los enlaces. Marcada y sin enlaces, el sitio público usa el «Sitio web institucional» como enlace (la tabla dice «En línea: sí (sitio web)»).', 'boton:Nuevo registro'),
      VER_SITIO, FRANJA, SIN_GUARDAR, PUBLICACION_PENDIENTE, ...PESTANAS_RECORRIDO,
      queRechaza({ web: true, correo: true, telefono: true })
    ],
    cuandoLoVe: `${CUANDO_SE_VE_PAQUETES} ${SI_OCULTA}`
  },
  canales: {
    titulo: N.canales,
    tarea: 'Mantener los canales oficiales de denuncia de cada institución.',
    quien: 'Cuentas con el módulo «Canales por la Integridad».',
    recorrido: [
      ...lista('Buscar por institución, tipo, contacto o modalidad', 'Nuevo registro', 'un registro'),
      paso('Auditoría de calidad de datos', 'Si aparece el aviso «Auditoría de calidad de datos», pulse «Ver detalle» y use «Corregir» en cada registro observado. La revisión no cambia nada por sí sola.', 'boton:Ver detalle', { opcional: true }),
      VER_SITIO, FRANJA, SIN_GUARDAR, PUBLICACION_PENDIENTE, ...PESTANAS_RECORRIDO,
      queRechaza({ web: true, correo: true, telefono: true })
    ],
    cuandoLoVe: `${CUANDO_SE_VE_PAQUETES} ${SI_OCULTA}`
  },
  tableros: {
    titulo: N.tableros,
    tarea: 'Mantener los tableros de rendición de cuentas de cada institución.',
    quien: 'Cuentas con el módulo «Tu Gobierno en Números».',
    recorrido: [
      ...lista('Buscar por institución, siglas, tipo, dependencia, estado o enlace', 'Nuevo tablero', 'un tablero'),
      VER_SITIO, FRANJA, SIN_GUARDAR, PUBLICACION_PENDIENTE, ...PESTANAS_RECORRIDO,
      queRechaza({ web: true })
    ],
    cuandoLoVe: `${CUANDO_SE_VE_PAQUETES} ${SI_OCULTA}`
  },
  riesgo: {
    titulo: N.riesgo,
    tarea: 'Registrar la evaluación de cada institución en el ciclo anual.',
    quien: 'Cuentas con el módulo «Riesgo en la Mira».',
    recorrido: [
      paso('Ciclo', 'Elija el año en «Ciclo». Si el año no existe, créelo con «Nuevo ciclo».', 'campo:Ciclo'),
      paso('Instituciones del ciclo', 'Para agregar una institución al ciclo, pulse «Nueva institución»; para corregirla, «Editar» en su fila; luego «Guardar».', 'boton:Nueva institución'),
      paso('Buscar', 'Escriba en «Buscar por siglas, nombre, sector, estado, nivel o verificación» para filtrar la lista del ciclo.', 'campo:Buscar por siglas, nombre, sector, estado, nivel o verificación', { opcional: true }),
      paso('Estado de recolección', 'Para cambiar el «Estado de recolección del ciclo», elija el estado y pulse «Guardar estado».', 'campo:Estado de recolección del ciclo', { opcional: true }),
      paso('Cifras del ciclo', 'Revise «Cifras del ciclo»: son las mismas que muestra la página pública.', 'css:[data-prueba="cifras-riesgo"]', { opcional: true, avanzado: true }),
      paso('Exportar', 'Para guardar una copia del ciclo, abra «Más acciones» y elija CSV o JSON.', 'boton:Más acciones', { avanzado: true }),
      VER_SITIO, FRANJA, SIN_GUARDAR, PUBLICACION_PENDIENTE, ...PESTANAS_RECORRIDO,
      queRechaza({ web: true })
    ],
    cuandoLoVe: `${CUANDO_SE_VE_PAQUETES} ${SI_OCULTA}`
  },
  metricas: {
    titulo: N.metricas,
    tarea: 'Elegir las cifras de la sección «El ecosistema en cifras» de la portada.',
    quien: 'Cuentas con el módulo «Métricas y Textos del Portal Principal».',
    recorrido: [
      paso('Vista previa', 'Revise «Vista previa de la portada»: muestra las cifras como las verá el público.', 'css:main h2'),
      paso('Editar o agregar', 'Pulse «Editar» en una métrica para cambiar su título, valor o ícono, y luego «Guardar». Para agregar una, «Nueva métrica».', 'boton:Nueva métrica'),
      paso('Orden', 'Use ↑ y ↓ en la columna «Orden» para cambiar el orden de aparición.', 'css:main button[aria-label^="Subir "]', { opcional: true }),
      paso('Visible', 'Use el interruptor de la columna «Visible» para mostrar u ocultar una métrica sin borrarla.', 'css:main input[role="switch"]', { opcional: true }),
      paso('Exportar', 'En «Más acciones» puede exportar las métricas en CSV o JSON.', 'boton:Más acciones'),
      VER_SITIO, SIN_GUARDAR, PUBLICACION_PENDIENTE,
      queRechaza()
    ],
    cuandoLoVe: CUANDO_SE_VE_PAQUETES
  },
  paginas: {
    titulo: N.paginas,
    tarea: 'Mostrar u ocultar páginas completas del sitio público.',
    quien: 'Administración y cuentas con el módulo «Páginas del Portal (Visibilidad)» o «Métricas y Textos del Portal Principal».',
    recorrido: [
      paso('Tarjetas de las páginas', 'Busque la tarjeta de la página. La pastilla dice si está «Visible» u «Oculta».', 'css:[data-prueba="paginas-visibles"] || css:[data-prueba="paginas-ocultas"]'),
      paso('Ocultar', 'Para ocultarla, apague su interruptor y confirme con «Ocultar página». Los datos no se borran.', 'css:main input[role="switch"]', { opcional: true }),
      paso('Mostrar', 'Para mostrarla otra vez, encienda el interruptor.', 'css:main input[role="switch"]', { opcional: true }),
      paso('Revisar o editar', 'Use «Abrir página pública» para revisarla o «Ir al módulo» para editar su contenido.', 'boton:Abrir página pública', { opcional: true })
    ],
    cuandoLoVe:
      'A más tardar 1 minuto después: una página oculta sale del menú del sitio y quien abra su dirección va a la portada.'
  },
  textos: {
    titulo: N.textos,
    tarea: 'Corregir los textos del sitio público y sus traducciones.',
    quien: 'Cuentas con cualquier módulo de contenido; cada persona edita solo los textos de sus módulos.',
    recorrido: [
      paso('Filtros', 'Elija el «Idioma» y, si quiere, la «Página o parte» y el «Estado».', 'campo:Idioma'),
      paso('Buscar', 'Escriba en «Buscar texto» una palabra del texto que quiere cambiar.', 'campo:Buscar texto'),
      paso('Editar un texto', 'Escriba el texto nuevo en su cuadro y pulse «Guardar». «Deshacer» vuelve a lo que había antes de escribir; «Restaurar» vuelve al texto original del sitio.', 'css:.texto-editable', { opcional: true }),
      paso('Estados de traducción', 'En otro idioma, cada texto dice su estado: borrador automático, revisado, sin traducir o desactualizado (el español cambió). «Marcar como revisado» acepta un borrador sin cambiarlo.', 'campo:Estado'),
      paso('Excel', `Para trabajar fuera del panel, use «Exportar Excel (todos los idiomas)» y después «Importar Excel…»: el panel muestra una vista previa y aplica los cambios con «Aplicar N cambios». ${REAUTENTICACION}`, 'boton:Exportar Excel (todos los idiomas) || boton:Más acciones'),
      nota('Filtros con cambios', 'Con textos sin guardar, los filtros se bloquean hasta que guarde o deshaga; cambiar de idioma o de página de la lista pregunta antes de descartar.'),
      nota('Espacios especiales', 'Los espacios especiales (de no separación, finos, ideográficos…) de un texto se guardan como espacios comunes; los saltos de línea y los espacios repetidos quedan como los escribió. El aviso que confirma el guardado, o la importación de Excel, dice cuántos.')
    ],
    cuandoLoVe: `${CUANDO_SE_VE_PAQUETES} Si un texto no aparece, pulse «Republicar» en esta pantalla.`
  },
  apariencia: {
    titulo: N.apariencia,
    tarea: 'Cambiar los indicadores (KPIs) y las imágenes de cabecera de cada página pública.',
    quien: 'Cuentas con algún módulo de contenido (cada una, solo las páginas de sus módulos).',
    recorrido: [
      paso('Módulo', 'Elija la página en «Módulo». En cada módulo, las mismas opciones están en sus pestañas «KPIs» e «Imágenes de fondo».', 'campo:Módulo'),
      paso('KPIs', 'Para los indicadores, use «Nuevo KPI» o «Editar» en su fila, elija su ícono en la galería y luego «Guardar». La portada no tiene esta sección: elija otro módulo.', 'boton:Nuevo KPI || campo:Módulo'),
      paso('Imágenes de fondo', 'Para el carrusel de cabecera, use «Agregar imagen» o «Editar». Se elige una imagen que el sitio ya publica, viendo su miniatura, o una dirección https; no se suben archivos.', 'boton:Agregar imagen'),
      paso('Restaurar', '«Restaurar predeterminados» vuelve a los valores de fábrica y pide confirmación.', 'boton:Restaurar predeterminados', { opcional: true }),
      nota('Imágenes externas', 'Las imágenes del sitio se ven en miniatura; una dirección https externa no se puede mostrar en el panel: revísela con «Ver en el sitio público».'),
      ESPACIOS_COMUNES
    ],
    cuandoLoVe: `${CUANDO_SE_VE_PAQUETES} ${SI_OCULTA}`
  },
  'guia-multilingue': {
    titulo: N['guia-multilingue'],
    tarea: 'Mantener el diccionario de traducciones y las guías por voz en idiomas mayas e inglés.',
    quien: 'Cuentas con el módulo «Guía Multilingüe», «Guía Técnica del Sistema», «Métricas y Textos del Portal Principal» o «Canales por la Integridad».',
    recorrido: [
      paso('Pestañas', 'Elija la pestaña: «Diccionario y estado de traducciones», «Guía de la portada» o «Guía de Canales».', 'css:main [role="tablist"]'),
      paso('Agregar al diccionario', 'En el diccionario, elija el «Idioma», escriba el texto en español y su traducción, y pulse «Agregar a la lista».', 'boton:Agregar a la lista', { opcional: true }),
      paso('Guardar el diccionario', 'El botón «Guardar diccionario» aparece en cuanto agrega el primer cambio, junto con la lista de lo que se va a guardar: revísela y púlselo. «Descartar» quita los cambios que no ha guardado. Mientras no haya cambios, se señala «Agregar a la lista».', 'boton:Guardar diccionario || boton:Agregar a la lista', { opcional: true }),
      paso('Guías por voz', 'En las guías, corrija los textos y pulse «Guardar guía». «Restaurar originales» vuelve a los textos de fábrica.', 'pestana:Guía de la portada', { opcional: true }),
      // Mismas opciones que los demás módulos que publican (ronda 6: sin ellas no había «Todas las opciones»).
      SIN_GUARDAR, PUBLICACION_PENDIENTE
    ],
    cuandoLoVe: `${CUANDO_SE_VE_PAQUETES} La «Guía de Canales» todavía no se muestra en el sitio público nuevo.`
  },
  usuarios: {
    titulo: N.usuarios,
    tarea: 'Administrar quién entra al panel y qué módulos maneja.',
    quien: 'Solo administración.',
    administracion: true,
    recorrido: [
      paso('Buscar', 'Escriba en «Buscar por nombre, correo, rol, módulo o estado» para encontrar a la persona.', 'campo:Buscar por nombre, correo, rol, módulo o estado'),
      paso('Editar rol y módulos', 'Pulse «Editar» para cambiar su nombre, su «Rol» o sus «Módulos asignados», y luego «Guardar». Todo cambio de rol pide confirmación diciendo qué gana o pierde la cuenta.', 'boton:Editar', { opcional: true }),
      paso('Restablecer contraseña', 'Pulse «Restablecer contraseña» para enviarle un correo con el enlace para elegir otra.', 'boton:Restablecer contraseña', { opcional: true }),
      paso('Activar, desactivar, quitar', 'Pulse «Desactivar» para quitarle el acceso: desde ese momento la base de datos del contenido rechaza lo que esa cuenta intente leer o guardar, aunque tenga el panel abierto. Al guardar, el panel también le quita el acceso a «Visitas», que tiene su propia lista de lectores. «Activar» lo devuelve. «Quitar» la saca del panel.', 'boton:Desactivar || boton:Quitar', { opcional: true }),
      paso('Cuentas nuevas', `Con «Nuevo usuario» se crea una cuenta («Crear usuario»). ${REAUTENTICACION} El panel muestra una sola vez un enlace de un solo uso para que la persona elija su contraseña: no se guarda y vence (si vence, use «Restablecer contraseña»). La persona también recibe el correo de restablecimiento. Si esta instalación no tiene la función de alta, en lugar del botón aparece un aviso: las cuentas las crea el equipo técnico con un comando (vea la «Guía técnica»).`, 'boton:Nuevo usuario || css:[data-prueba="alta-usuarios"]'),
      nota('Confirmar su identidad', `${REAUTENTICACION} Para las cuentas, la base de datos exige además que la haya escrito en los últimos 5 minutos (el panel deja 1 minuto de margen). Mientras no la pide, cualquiera frente a la pantalla puede guardar: no deje el panel abierto en un equipo sin vigilancia.`),
      ESPACIOS_COMUNES
    ],
    cuandoLoVe: NO_PUBLICO
  },
  bitacora: {
    titulo: N.bitacora,
    tarea: 'Revisar quién cambió qué, cuándo y en qué pantalla.',
    quien: 'Administración y cuentas con el módulo «Bitácora de Auditoría».',
    administracion: true,
    recorrido: [
      paso('Entradas', 'Las entradas más recientes aparecen primero: fecha, usuario, acción, pantalla, registro y detalle.', 'css:main .bloque-tabla || css:main table', { opcional: true }),
      paso('Filtros', 'Use los filtros «Pantalla», «Tipo de acción», «Cuenta (correo exacto)», «Desde» y «Hasta» para encontrar un cambio.', 'campo:Pantalla'),
      paso('Más entradas', 'Si hay más de 100 entradas, pulse «Cargar entradas anteriores» al final de la lista.', 'boton:Cargar entradas anteriores', { opcional: true }),
      paso('Imprimir y exportar', 'Puede «Imprimir» la lista o exportarla desde «Más acciones» (CSV o JSON); la exportación también queda anotada en la bitácora, como «EXPORTACIÓN».', 'boton:Más acciones'),
      paso('Ver cambios', '«Ver cambios» en cada fila muestra el antes y el después de cada campo (entradas desde el 20/12/2026).', 'boton:Ver cambios', { opcional: true }),
      paso('Comprobado y declarado', 'En «Ver cambios», el título de la primera tabla dice quién comprobó esos campos del documento principal: las reglas de la base de datos (cambios hechos en el panel: «Campos que cambiaron (comprobados por las reglas)»), la función del servidor (altas de usuarios) o el script de administración (Admin SDK: sus campos no los comprueban las reglas); la exportación CSV lo trae en la columna «Comprobado por». «Declarado por el panel, no comprobado» lo escribió el navegador junto con la entrada (otros documentos del mismo cambio): las reglas no lo comparan con lo guardado.', undefined, { avanzado: true }),
      paso('Caracteres que cambiaron', 'Cada cambio dice en qué posición empieza y qué caracteres cambiaron, con su código (U+…), para que la diferencia se note aunque los caracteres se vean iguales. Lo que se quitó va tachado y lo que se agregó, subrayado; los caracteres invisibles van por su nombre (por ejemplo «[U+200B espacio de ancho cero]») y, si los dos valores se ven idénticos, un aviso lo dice.', undefined, { avanzado: true }),
      paso('Lo que la bitácora no prueba', 'La bitácora no prueba: que lo «declarado por el panel» sea cierto; quién estaba frente a la pantalla (quien use una sesión abierta actúa con el nombre de esa cuenta); el detalle campo por campo de las entradas anteriores al 20/12/2026; que el sitio público ya muestre el cambio (para eso está «Verificar publicación», en el Inicio); los cambios hechos fuera del panel (consola de Firebase o programas del equipo técnico; sí quedan las cuentas creadas con el comando de alta). Quien administre el proyecto en Google Cloud puede editar o borrar entradas desde la consola: las reglas solo lo impiden a las cuentas del panel. La hora es la del servidor al guardar.', undefined, { avanzado: true })
    ],
    cuandoLoVe: NO_PUBLICO
  },
  visitas: {
    titulo: N.visitas,
    tarea: 'Ver cómo usa la ciudadanía el sitio público: páginas vistas, placas consultadas y clics en «Reportar».',
    quien: 'Administración, o cuentas a las que se asignó a propósito el módulo de visitas («todos los módulos» no lo incluye).',
    administracion: true,
    recorrido: [
      paso('Fechas', 'Elija las fechas en «Desde» y «Hasta» y pulse «Consultar».', 'campo:Desde'),
      paso('Cifras y pestañas', 'Lea las tarjetas y recorra las pestañas «Resumen», «Placas», «Procedencia y equipos» y «Sesiones». Cada tabla trae una nota que explica qué cuenta cada columna: un visitante es un navegador, no una persona, y la última página de una sesión puede quedar sin tiempo.', 'css:[data-prueba="consulta-visitas"] || css:main [role="tablist"]', { opcional: true }),
      paso('Placas', 'En «Placas», las búsquedas de placas de ejemplo no se cuentan salvo que marque «Incluir las placas de ejemplo de la página». «Placas con intención de denuncia» cuenta clics en «Reportar»: no prueba que se haya presentado una denuncia.', 'pestana:Placas', { pestana: 'Placas', opcional: true }),
      paso('Sesiones', 'En «Sesiones» filtre por placa, procedencia, campaña, equipo o identificador y abra un recorrido para ver los pasos de una visita.', 'pestana:Sesiones', { pestana: 'Sesiones', opcional: true }),
      paso('Exportar', 'Para guardar los datos use «Más acciones» (CSV o JSON); la exportación queda anotada en la bitácora.', 'boton:Más acciones', { opcional: true }),
      paso('Conservación', `${PREFIJO_SOLO_ADMIN}en la pestaña «Conservación», «Depurar visitas antiguas» borra las visitas de hace más de los meses que elija (las reglas no dejan borrar los últimos 30 días); cada día borrado queda en «Días depurados» con quién y cuándo: las reglas lo exigen a las cuentas del panel, pero quien administre el proyecto desde la consola podría borrar sin dejarlo.`, 'pestana:Conservación', { pestana: 'Conservación', opcional: true })
    ],
    cuandoLoVe: NO_PUBLICO
  },
  'guia-tecnica': {
    titulo: N['guia-tecnica'],
    tarea: 'Consultar cómo funciona el sistema por dentro.',
    quien: 'Solo administración.',
    administracion: true,
    recorrido: [
      paso('Secciones', 'Lea las secciones en orden: arquitectura, qué pasa al guardar, paquetes públicos, seguridad, cuentas, visitas, despliegue y límites.'),
      paso('Para el día a día', 'Para el día a día del panel, use la Ayuda: esta guía es para el equipo técnico.')
    ],
    cuandoLoVe: NO_PUBLICO
  },
  cuenta: {
    titulo: 'Cambiar contraseña',
    tarea: 'Elegir una contraseña nueva para su cuenta.',
    quien: 'Todas las cuentas.',
    recorrido: [
      paso('Contraseña actual', 'Escriba su «Contraseña actual».', 'campo:Contraseña actual'),
      paso('Nueva contraseña', `Escriba la «Nueva contraseña»: al menos ${LARGO_MINIMO_CONTRASENA} caracteres, con letras y números, y sin su usuario de correo.`, 'campo:Nueva contraseña'),
      paso('Confirmar', 'Repítala en «Confirmar nueva contraseña».', 'campo:Confirmar nueva contraseña'),
      paso('Guardar', 'Pulse «Guardar contraseña». Verá el aviso «Contraseña actualizada.».', 'boton:Guardar contraseña')
    ],
    cuandoLoVe: NO_PUBLICO
  }
};

/** Pantallas con ayuda, en el orden del menú, con sus pasos y notas también como textos. */
export const AYUDA_PANTALLAS: Readonly<Partial<Record<Pantalla, AyudaPantallaTextos>>> = Object.freeze(
  Object.fromEntries(Object.entries(PANTALLAS).map(([clave, a]) => [clave, Object.freeze({
    ...a,
    pasos: a.recorrido.filter((p) => !p.nota).map((p) => p.texto),
    notas: a.recorrido.filter((p) => p.nota).map((p) => p.texto)
  })])) as Partial<Record<Pantalla, AyudaPantallaTextos>>
);

/** Ayuda de una pantalla; undefined si no tiene (sin recorrido). */
export function ayudaDePantalla(pantalla: Pantalla | undefined): AyudaPantallaTextos | undefined {
  return pantalla ? AYUDA_PANTALLAS[pantalla] : undefined;
}

/** Recorrido esencial (se abre solo; ≤ 8 pasos) o completo («Todas las opciones»). */
export type ModoRecorrido = 'esencial' | 'completo';

/** El paso va en «Todas las opciones» (las notas siempre). */
export const esAvanzado = (p: PasoAyuda): boolean => p.avanzado ?? p.nota === true;

/** Botón del encabezado que abre el recorrido completo (el último paso del esencial lo señala). */
const ANCLA_TODAS_LAS_OPCIONES = 'css:[data-prueba="abrir-recorrido-completo"]';

/**
 * Pasos del recorrido que ve el perfil, sin los de administración ni los de módulos que no tiene, con
 * las listas de botones y búsquedas de su cuenta.
 * - Esencial: presenta la pantalla (su tarea y cuándo lo ve el público), los pasos básicos y, si hay
 *   más, un último paso que dice dónde está el resto («Todas las opciones»).
 * - Completo: una presentación y todos los pasos avanzados y notas (toda la configuración).
 * Un paso sin `ancla` es una explicación: va centrado, sin recuadro.
 */
export function recorridoVisible(a: AyudaPantalla, perfil: PerfilOperador | null | undefined, modo: ModoRecorrido = 'esencial'): PasoAyuda[] {
  const visibles: PasoAyuda[] = [];
  for (const p of a.recorrido) {
    const [texto] = textosVisibles([p.texto], perfil);
    if (texto) visibles.push({ ...p, texto: texto.startsWith(PREFIJO_SOLO_ADMIN) ? texto.slice(PREFIJO_SOLO_ADMIN.length).replace(/^./, (c) => c.toUpperCase()) : texto });
  }
  const avanzados = visibles.filter(esAvanzado);
  if (modo === 'completo') {
    return [
      { titulo: `Todas las opciones de ${a.titulo}`, texto: 'Este recorrido explica cada opción y caso especial de la pantalla, además de lo esencial que muestra «Cómo funciona esta pantalla».' },
      ...avanzados
    ];
  }
  const pasos: PasoAyuda[] = [
    { titulo: a.titulo, texto: `${a.tarea} ${a.cuandoLoVe === NO_PUBLICO ? '' : `Cuándo lo ve el público: ${a.cuandoLoVe}`}`.trim() },
    ...visibles.filter((p) => !esAvanzado(p))
  ];
  if (avanzados.length) {
    pasos.push({
      titulo: 'Todas las opciones',
      texto: `Eso es lo esencial. Las demás opciones de esta pantalla (${plural(avanzados.length, 'paso', 'pasos')} más) están en el recorrido «Todas las opciones»: ábralo con «Ver todas las opciones» de este recuadro o con su botón (resaltado). La «Ayuda» del menú las trae por escrito.`,
      ancla: ANCLA_TODAS_LAS_OPCIONES
    });
  }
  return pasos;
}

/** Guía de una tarea de la página Ayuda. */
export interface GuiaTarea {
  /** Ancla en la página Ayuda (#id) y en el manual. */
  id: string;
  titulo: string;
  /** Para qué sirve, en una frase. */
  resumen: string;
  /** Quién puede hacer la tarea, en una frase. */
  quien: string;
  /** Pantallas donde se hace: la guía se muestra solo a quien ve alguna. Sin valor: a todas las cuentas. */
  pantallas?: readonly Pantalla[];
  /** Además, la cuenta debe tener alguno de estos módulos (la administración los tiene todos). */
  modulos?: readonly ClaveModulo[];
  pasos: readonly string[];
  /** Advertencias o detalles que no son pasos. */
  notas?: readonly string[];
}

/** Pantallas de contenido (las que tienen registros que crear, corregir o exportar). */
const PANTALLAS_CONTENIDO: readonly Pantalla[] = ['vehiculos', 'directorio', 'canales', 'tableros', 'riesgo', 'metricas'];

export const GUIAS_TAREAS: readonly GuiaTarea[] = Object.freeze([
  {
    id: 'ingresar',
    titulo: 'Ingresar, cambiar o restablecer la contraseña',
    resumen: 'Cómo entrar al panel, cambiar su contraseña y qué hacer si la olvidó.',
    quien: 'Todas las cuentas.',
    pasos: [
      'Abra la dirección del panel que le dio su administrador.',
      'Escriba su «Correo institucional» y su «Contraseña», y pulse «Ingresar».',
      'Si su cuenta todavía usa la contraseña inicial, el panel le pide elegir una propia antes de seguir: llene los tres campos y pulse «Guardar contraseña».',
      'Para cambiarla cuando quiera: abra «Mi cuenta» y elija «Cambiar contraseña».',
      'Si la olvidó: en la pantalla de ingreso pulse «¿Olvidó su contraseña?», escriba su correo y pulse «Enviar enlace». Abra el correo que recibe y siga el enlace.',
      'Para salir: «Mi cuenta» → «Cerrar sesión».'
    ],
    notas: [
      'La sesión dura mientras la pestaña esté abierta. Se cierra tras 30 minutos sin actividad (el panel avisa 2 minutos antes: pulse «Seguir conectado») y, aunque se use, el panel la cierra 12 horas después de ingresar. Lo que no haya guardado se pierde.',
      'Por seguridad, el panel no dice si un correo existe: si no le llega el enlace, revise que escribió bien su correo y pregunte a su administrador.'
    ]
  },
  {
    id: 'buscar',
    titulo: 'Buscar un registro',
    resumen: 'Cómo encontrar rápido lo que necesita en cada lista.',
    quien: 'Todas las cuentas, en las listas de sus módulos.',
    pasos: [
      BUSCAR_TODAS,
      soloCon('vehiculos', 'En Vehículos, escriba la placa o su inicio en «Placa (o su inicio)», elija una «Institución» si quiere, y pulse «Buscar».'),
      'En «Textos e idiomas», combine «Idioma», «Página o parte», «Estado» y «Buscar texto».',
      'Si no hay resultados, pulse «Limpiar búsqueda» para ver la lista completa.'
    ]
  },
  {
    id: 'crear',
    titulo: 'Crear un registro',
    resumen: 'Cómo agregar un registro nuevo en un módulo.',
    quien: 'Cuentas con un módulo de contenido, en sus propios módulos.',
    pantallas: PANTALLAS_CONTENIDO,
    pasos: [
      'Abra el módulo en el menú de la izquierda (o pulse el botón de alta de su tarjeta en «Inicio»).',
      `Pulse el botón de alta del módulo (${ALTAS_TODAS}, según el módulo).`,
      'Llene los campos. Los que llevan asterisco (*) son obligatorios; algunos traen una ayuda con el formato.',
      'Los textos tienen un largo máximo: cada uno muestra «N de M caracteres». Si pega un texto más largo, se corta y el panel lo dice («Se recortó a M caracteres»).',
      'Pulse «Guardar». Si falta algo, el panel lo marca en rojo junto al campo.',
      'Un aviso confirma el cambio; use «Ver en el sitio público» para revisarlo.'
    ],
    notas: [
      'Si cierra la ventana con datos escritos, el panel pregunta «Hay cambios sin guardar»: «Seguir editando» vuelve al formulario y «Descartar cambios» los pierde.',
      'Cada cambio queda anotado en la bitácora con su nombre, la fecha y el registro.'
    ]
  },
  {
    id: 'corregir',
    titulo: 'Corregir un error',
    resumen: 'Cómo arreglar un dato equivocado, ya publicado o no.',
    quien: 'Cuentas con un módulo de contenido, en sus propios módulos.',
    pantallas: PANTALLAS_CONTENIDO,
    pasos: [
      'Busque el registro (vea «Buscar un registro»).',
      'Pulse «Editar» en su fila.',
      'Corrija el dato y pulse «Guardar».',
      'Revise el cambio con «Ver en el sitio público».'
    ],
    notas: [
      'Si otra persona cambió el mismo registro mientras usted lo tenía abierto, el panel no sobrescribe esos cambios: recarga los datos y le pide revisarlos e intentar de nuevo.',
      'Si aparece el aviso «Hay cambios guardados que todavía no se ven en el sitio público», pulse «Reintentar publicación».',
      '«Eliminar» no se puede deshacer: si borró algo por error, vuelva a crearlo.'
    ]
  },
  {
    id: 'traducir',
    titulo: 'Traducir un texto',
    resumen: 'Cómo traducir o revisar un texto del sitio en un idioma maya o en inglés.',
    quien: 'Traducciones: cuentas con el módulo «Guía Multilingüe». El español de cada página: quien tiene el módulo de esa página.',
    pantallas: ['textos'],
    modulos: ['multilingual-guide'],
    pasos: [
      'Abra «Textos e idiomas» y elija el «Idioma».',
      'En «Estado», elija «Sin traducir (se ve en español)» o «Borrador automático» para ver lo que falta revisar.',
      'Escriba la traducción en el cuadro del texto y pulse «Guardar».',
      'Pulse «Marcar como revisado» solo si un hablante del idioma revisó el texto.',
      'Para traducir muchos textos a la vez, use «Exportar Excel (todos los idiomas)», trabaje en el archivo y súbalo con «Importar Excel…».'
    ],
    notas: [
      'Copie tal cual lo que va entre llaves ({…}) y las etiquetas como <b>…</b>: el sitio las reemplaza por datos o formato.'
    ]
  },
  {
    id: 'ocultar-pagina',
    titulo: 'Ocultar una página',
    resumen: 'Cómo retirar del sitio una página completa mientras se prepara, sin borrar sus datos.',
    quien: 'Administración y cuentas con el módulo «Páginas del Portal (Visibilidad)» o «Métricas y Textos del Portal Principal». Si no lo tiene, pídalo a la administración.',
    pantallas: ['paginas'],
    pasos: [
      'Abra «Visibilidad de páginas».',
      'Busque la tarjeta de la página y apague su interruptor.',
      'Confirme con «Ocultar página».',
      'Para mostrarla otra vez, encienda el interruptor.'
    ],
    notas: [
      'La página oculta sale del menú del sitio y quien abra su dirección va a la portada. Mientras tanto puede seguir preparando su contenido en el panel.'
    ]
  },
  {
    id: 'bitacora',
    titulo: 'Revisar la bitácora',
    resumen: 'Cómo saber quién hizo un cambio y cuándo.',
    quien: 'Administración y cuentas con el módulo «Bitácora de Auditoría».',
    pantallas: ['bitacora'],
    pasos: [
      'Abra «Bitácora» en el grupo «Administración» del menú.',
      'Cada entrada dice fecha, usuario, acción, pantalla, registro y detalle; las más recientes van primero.',
      'Use los filtros de la pantalla para encontrar un cambio; si hay más de 100 entradas, pulse «Cargar entradas anteriores» al final de la lista.',
      'Para guardar una copia, use «Imprimir» o exporte desde «Más acciones».'
    ],
    notas: ['Desde el panel nadie puede borrar ni cambiar una entrada de la bitácora, ni siquiera la administración: las reglas de la base de datos lo impiden. Quien administre el proyecto en Google Cloud sí podría hacerlo desde la consola.']
  },
  {
    id: 'pedir-cuenta',
    titulo: 'Pedir una cuenta o un módulo',
    resumen: 'Cómo obtiene acceso una persona nueva y cómo se pide un módulo más.',
    quien: 'Lo pide cualquier persona a la administración.',
    pasos: [
      'No hay registro abierto: la cuenta la crea la administración. Pídala a su administrador.',
      'Indique el correo institucional de la persona, su nombre o la dependencia que representa, y el rol: administración u operación de datos (con los módulos que manejará).',
      'La administración crea la cuenta y la persona recibe un enlace de un solo uso para elegir su contraseña.',
      `${PREFIJO_SOLO_ADMIN}cree la cuenta con «Nuevo usuario» en «Usuarios»; si esa función no está instalada en este entorno, la crea el equipo técnico con un comando.`,
      `${PREFIJO_SOLO_ADMIN}para cambiar los módulos de una cuenta que ya existe, use «Editar» en «Usuarios».`
    ],
    notas: [
      'El enlace de un solo uso solo debe recibirlo la persona dueña de la cuenta: quien lo tenga puede fijar la contraseña.',
      'Si ve el mensaje «Sin acceso» en una pantalla, su cuenta no tiene ese módulo: pídalo a su administrador.'
    ]
  },
  {
    id: 'exportar',
    titulo: 'Exportar datos',
    resumen: 'Cómo descargar una copia de los datos de un módulo.',
    quien: 'Cada cuenta exporta los datos de sus módulos.',
    pasos: [
      'Abra el módulo y, si quiere exportar solo una parte, escriba primero la búsqueda.',
      'Abra «Más acciones» y elija qué exportar: los registros filtrados o todos, en CSV (se abre en Excel) o JSON (respaldo técnico).',
      'En «Textos e idiomas», use «Exportar Excel (todos los idiomas)».',
      'En «Inicio», «Más acciones» ofrece una copia de respaldo de sus módulos en JSON.',
      soloCon('vehiculos', 'Vehículos no tiene exportación: la flota no se descarga desde la lista. Si necesita la copia completa, pídala a la administración.'),
      `${PREFIJO_SOLO_ADMIN}en «Inicio» → «Más acciones» están «Exportar todo (.json)» y «Exportar la flota completa (.json)».`
    ],
    notas: [
      'La copia de respaldo de «Inicio» queda anotada en la bitácora («EXPORTACIÓN»). Las exportaciones CSV o JSON de la lista de un módulo se generan en su navegador y no se anotan.',
      `${PREFIJO_SOLO_ADMIN}también quedan anotadas la flota completa (que el panel ofrece solo a la administración), la bitácora y las visitas.`,
      `${PREFIJO_SOLO_ADMIN}la copia completa y la de la flota llevan datos internos (chasis y motor de los vehículos, cuentas del panel): guárdelas en un lugar seguro.`
    ]
  }
] satisfies GuiaTarea[]);

/** Roles del panel, para la Ayuda y el manual. */
export const ROLES_AYUDA: readonly { rol: string; descripcion: string; administracion?: boolean }[] = Object.freeze([
  {
    rol: 'Administrador(a)',
    administracion: true,
    descripcion: 'Ve todos los módulos, administra las cuentas del panel, puede volver a publicar todos los datos públicos y consulta la guía técnica.'
  },
  {
    rol: 'Operador(a) de datos',
    descripcion: 'Ve y edita solo los módulos que su cuenta tiene asignados. Si necesita otro, lo pide a la administración.'
  }
]);

/** Módulos que se pueden asignar a una cuenta, con su nombre en el formulario de «Usuarios». */
export const MODULOS_AYUDA: readonly string[] = Object.freeze(MODULOS_ASIGNABLES.map((m) => m.etiqueta));

/** Glosario corto para el manual y la página Ayuda (`administracion`: solo lo ve la administración en el panel). */
export const GLOSARIO_AYUDA: readonly { termino: string; definicion: string; administracion?: boolean; pantalla?: Pantalla }[] = Object.freeze([
  { termino: 'Bitácora', definicion: 'Registro de cada cambio hecho desde el panel: quién, cuándo, en qué pantalla y qué registro. Desde el panel no se puede borrar ni cambiar.' },
  { termino: 'Módulo', definicion: 'Parte del portal que una persona puede administrar (por ejemplo, el Directorio de Acceso o una página con sus textos). Cada cuenta tiene sus módulos.' },
  { termino: 'Publicar', definicion: 'Después de cada guardado, el panel actualiza solo la copia de datos que lee el sitio público. No hay que hacer nada más.' },
  { termino: 'Republicar', definicion: 'Volver a generar las copias de datos del sitio a partir de lo guardado. Solo hace falta si un cambio no aparece en el sitio.', administracion: true },
  { termino: 'Borrador automático', definicion: 'Traducción hecha por máquina que todavía no revisa un hablante del idioma. Los idiomas con borradores muestran en el sitio un aviso de «traducción preliminar».' },
  { termino: 'Página oculta', definicion: 'Página del sitio que no aparece en el menú; quien abre su dirección va a la portada. Sus datos se conservan.' },
  { termino: 'Placa exacta', definicion: 'El sitio público solo muestra un vehículo cuando se escribe su placa completa; nunca muestra la flota completa.', pantalla: 'vehiculos' },
  { termino: 'Sesión', definicion: 'Tiempo en que su cuenta está abierta en una pestaña: termina al cerrar la pestaña, tras 30 minutos sin uso o 12 horas después de ingresar.' }
]);

/** true si el paso o la nota es solo para administración (PREFIJO_SOLO_ADMIN). */
function esSoloAdmin(texto: string): boolean {
  return texto.startsWith(PREFIJO_SOLO_ADMIN);
}

/**
 * Pasos o notas que ve el perfil: sin los de administración si no administra, y con las listas de
 * botones y pantallas reducidas a las de sus módulos (el manual, sin perfil, las nombra todas).
 */
/**
 * «Quién la ve» para el perfil: a un operador no se le nombran módulos que su cuenta no tiene
 * (ronda 7). Si la línea nombra varios módulos y la cuenta tiene solo algunos, dice cuáles le dan acceso.
 */
export function quienVisible(quien: string, perfil: PerfilOperador | null | undefined): string {
  if (!perfil || esAdmin(perfil)) return quien;
  const nombrados = MODULOS_ASIGNABLES.filter((m) => quien.includes(`«${m.etiqueta}»`));
  if (nombrados.length < 2) return quien;
  const propios = nombrados.filter((m) => puedeGestionar(perfil, m.clave));
  if (!propios.length || propios.length === nombrados.length) return quien;
  const lista = propios.map((m) => `«${m.etiqueta}»`).join(' y ');
  return `Cuentas con alguno de varios módulos; la suya, por ${propios.length === 1 ? 'el módulo' : 'los módulos'} ${lista}.`;
}

export function textosVisibles(textos: readonly string[] | undefined, perfil: PerfilOperador | null | undefined): string[] {
  const lista = textos ?? [];
  if (esAdmin(perfil)) return [...lista];
  const ver = (p: Pantalla) => puedeVerPantalla(perfil, p);
  const altas = botonesAlta(ver);
  const buscar = fraseBuscar(ver);
  return lista
    .filter((t) => !esSoloAdmin(t))
    .filter((t) => { const p = SOLO_PANTALLA.get(t); return !p || ver(p); })
    .map((t) => FRAGMENTOS_DE.reduce((x, [p, f]) => (ver(p) ? x : x.replace(f, '')), t))
    .map((t) => (t === BUSCAR_TODAS ? buscar : t.replace(ALTAS_TODAS, altas)))
    .filter(Boolean);
}

/** Términos del glosario que ve el perfil: sin los de administración ni los de módulos que no tiene. */
export function glosarioVisible(perfil: PerfilOperador | null | undefined): typeof GLOSARIO_AYUDA {
  const admin = esAdmin(perfil);
  return GLOSARIO_AYUDA.filter((g) => (admin || !g.administracion) && (!g.pantalla || admin || puedeVerPantalla(perfil, g.pantalla)));
}

/** true si el perfil ve la guía: puede abrir alguna de sus pantallas y tiene alguno de sus módulos. */
export function guiaVisible(guia: GuiaTarea, perfil: PerfilOperador | null | undefined): boolean {
  return (!guia.pantallas || guia.pantallas.some((p) => puedeVerPantalla(perfil, p)))
    && (!guia.modulos || puedeGestionar(perfil, guia.modulos));
}
