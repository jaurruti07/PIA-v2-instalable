// Auditoría de visitas del sitio público: forma de cada evento, límites y validación.
//
// Los eventos se guardan en Firebase Realtime Database (solo las visitas; el contenido sigue en
// Firestore) bajo /visitas/eventos/{día}/{id}. Las MISMAS restricciones están en database.rules.json:
// si cambia una, cambie la otra (tests/rules/visitas.test.mjs prueba las reglas con estos valores).
// Ver docs/auditoria-de-visitas.md.
//
// Nada de lo que se guarda identifica a una persona: no hay IP, ni nombre, ni correo, ni texto libre
// escrito por el visitante salvo la placa consultada (dato público). Los identificadores de visitante y
// de sesión son números al azar generados en el navegador.

/** Tipos de evento. */
export const TIPOS_EVENTO = Object.freeze([
  'vista', // se abrió una página
  'salida', // se dejó la página (tiempo en ella)
  'busqueda', // consulta de una placa
  'denuncia', // clic en «Reportar» de un resultado de placa
  'canal', // clic en un canal de denuncia (teléfono, correo o formulario) en Canales por la Integridad
  'enlace_denuncia', // clic hacia la plataforma de denuncias «Vigilando la Integridad»
  'recorrido', // recorrido guiado abierto / terminado
  'instalar', // respuesta al aviso de instalar la aplicación
  'descarga', // descarga de un archivo (PDF, Excel, CSV)
  'idioma' // cambio de idioma
] as const);
export type TipoEvento = (typeof TIPOS_EVENTO)[number];

export const DISPOSITIVOS = Object.freeze(['movil', 'tableta', 'escritorio', 'desconocido'] as const);
export const NAVEGADORES = Object.freeze(['chrome', 'edge', 'firefox', 'safari', 'samsung', 'opera', 'otro'] as const);
export const SISTEMAS = Object.freeze(['android', 'ios', 'windows', 'macos', 'linux', 'chromeos', 'otro'] as const);
export const RESULTADOS_BUSQUEDA = Object.freeze(['encontrada', 'no_encontrada', 'error'] as const);
export const ORIGENES_BUSQUEDA = Object.freeze(['texto', 'ejemplo', 'voz', 'escaner'] as const);
export const IDIOMAS_VISITA = Object.freeze(['es', 'en', 'quc', 'kek', 'cak', 'mam', 'tzj', 'poh'] as const);

export type Dispositivo = (typeof DISPOSITIVOS)[number];
export type Navegador = (typeof NAVEGADORES)[number];
export type Sistema = (typeof SISTEMAS)[number];
export type ResultadoBusqueda = (typeof RESULTADOS_BUSQUEDA)[number];
export type OrigenBusqueda = (typeof ORIGENES_BUSQUEDA)[number];

/** Expresiones de database.rules.json (sin las barras). */
export const PATRONES = Object.freeze({
  /** Identificador al azar de visitante o de sesión: 16 bytes en base64url. */
  id: /^[A-Za-z0-9_-]{22}$/,
  ruta: /^\/[A-Za-z0-9/_.-]{0,119}$/,
  referente: /^[a-z0-9.-]{1,100}$/,
  campana: /^[a-z0-9_.+-]{1,80}$/,
  medida: /^[0-9]{1,5}x[0-9]{1,5}$/,
  zona: /^[A-Za-z0-9_/+-]{1,64}$/,
  lengua: /^[A-Za-z0-9-]{2,35}$/,
  placa: /^[A-Z]{1,3}-[0-9]{3,6}[A-Z]{0,3}$/,
  detalle: /^[a-z0-9_:.-]{1,60}$/,
  /** Clave de un evento: identificador de `push` de Realtime Database. */
  clave: /^[A-Za-z0-9_-]{20}$/,
  /** Clave de un día: «d» + días desde 1970-01-01 en hora de Guatemala. */
  dia: /^d[0-9]{5}$/
});

/** Máximo de milisegundos en una página que se guarda (un día). */
export const MS_MAXIMO = 86_400_000;
/** Máximo de eventos por sesión de pestaña (database.rules.json limita `n`). */
export const EVENTOS_MAXIMOS_SESION = 100_000;
/** Eventos que una página puede enviar (freno ante un bucle de la propia página). */
export const EVENTOS_MAXIMOS_PAGINA = 300;

/** Guatemala usa UTC−6 todo el año (sin horario de verano desde 2006). */
export const DESFASE_GUATEMALA_MS = 6 * 3_600_000;
const MS_DIA = 86_400_000;

/** Evento tal como se guarda (el `ts` lo pone el servidor). */
export interface EventoVisita {
  tipo: TipoEvento;
  /** Milisegundos desde 1970 (hora del servidor de Firebase). */
  ts: number;
  visitante: string;
  sesion: string;
  /** Número del evento dentro de la sesión (1, 2, 3…): reconstruye el recorrido. */
  n: number;
  /** Ruta de la página, con idioma y sin parámetros (p. ej. /es/vehiculos/). */
  ruta: string;
  idioma: string;
  // Contexto: va en las vistas de página.
  nuevo?: boolean | undefined;
  referente?: string | undefined;
  utm_fuente?: string | undefined;
  utm_medio?: string | undefined;
  utm_campana?: string | undefined;
  dispositivo?: Dispositivo | undefined;
  navegador?: Navegador | undefined;
  sistema?: Sistema | undefined;
  pantalla?: string | undefined;
  ventana?: string | undefined;
  zona_horaria?: string | undefined;
  lengua?: string | undefined;
  /** Milisegundos en la página anterior de la misma sesión. */
  ms_anterior?: number | undefined;
  // Datos del evento.
  placa?: string | undefined;
  resultado?: ResultadoBusqueda | undefined;
  origen?: OrigenBusqueda | undefined;
  detalle?: string | undefined;
  /** Milisegundos en la página (evento `salida`). */
  ms?: number | undefined;
}

/** Campos que el navegador envía; `ts` va como marcador del servidor. */
export type EventoNuevo = Omit<EventoVisita, 'ts'>;

export const CAMPOS_OBLIGATORIOS = Object.freeze(['tipo', 'ts', 'visitante', 'sesion', 'n', 'ruta', 'idioma'] as const);
const CAMPOS_TEXTO: Readonly<Record<string, RegExp | readonly string[]>> = Object.freeze({
  tipo: TIPOS_EVENTO,
  visitante: PATRONES.id,
  sesion: PATRONES.id,
  ruta: PATRONES.ruta,
  idioma: IDIOMAS_VISITA,
  referente: PATRONES.referente,
  utm_fuente: PATRONES.campana,
  utm_medio: PATRONES.campana,
  utm_campana: PATRONES.campana,
  dispositivo: DISPOSITIVOS,
  navegador: NAVEGADORES,
  sistema: SISTEMAS,
  pantalla: PATRONES.medida,
  ventana: PATRONES.medida,
  zona_horaria: PATRONES.zona,
  lengua: PATRONES.lengua,
  placa: PATRONES.placa,
  resultado: RESULTADOS_BUSQUEDA,
  origen: ORIGENES_BUSQUEDA,
  detalle: PATRONES.detalle
});
const CAMPOS_NUMERO: Readonly<Record<string, readonly [number, number]>> = Object.freeze({
  ts: [0, Number.MAX_SAFE_INTEGER],
  n: [1, EVENTOS_MAXIMOS_SESION],
  ms_anterior: [0, MS_MAXIMO],
  ms: [0, MS_MAXIMO]
});
/** Todos los campos permitidos (database.rules.json rechaza cualquier otro). */
export const CAMPOS_EVENTO: readonly string[] = Object.freeze([...Object.keys(CAMPOS_TEXTO), ...Object.keys(CAMPOS_NUMERO), 'nuevo']);

function textoValido(v: unknown, regla: RegExp | readonly string[]): boolean {
  if (typeof v !== 'string') return false;
  return regla instanceof RegExp ? regla.test(v) : regla.includes(v);
}

/** Tipos que exigen placa y resultado. */
const CON_PLACA: readonly TipoEvento[] = ['busqueda', 'denuncia'];

/**
 * Evento válido según las mismas reglas de database.rules.json (sin `ts` si `sinTs`). Lo usan el
 * registro (no envía lo que las reglas rechazarían) y el panel (descarta lo que no tenga la forma).
 */
export function esEventoValido(v: unknown, { sinTs = false }: { sinTs?: boolean } = {}): boolean {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  for (const c of CAMPOS_OBLIGATORIOS) if (!(sinTs && c === 'ts') && o[c] === undefined) return false;
  for (const [k, valor] of Object.entries(o)) {
    if (valor === undefined) continue;
    if (k === 'nuevo') { if (typeof valor !== 'boolean') return false; continue; }
    const texto = CAMPOS_TEXTO[k];
    if (texto) { if (!textoValido(valor, texto)) return false; continue; }
    const rango = CAMPOS_NUMERO[k];
    if (rango) {
      if (sinTs && k === 'ts') return false;
      if (typeof valor !== 'number' || !Number.isInteger(valor) || valor < rango[0] || valor > rango[1]) return false;
      continue;
    }
    return false;
  }
  if (CON_PLACA.includes(o.tipo as TipoEvento) && (o.placa === undefined || o.resultado === undefined)) return false;
  return true;
}

/** Evento leído de la base, o null si no tiene la forma (no confiar en lo guardado). */
export function coerceEvento(v: unknown): EventoVisita | null {
  return esEventoValido(v) ? (v as EventoVisita) : null;
}

/** Número de día en hora de Guatemala (días desde 1970-01-01). */
export function numeroDia(msUtc: number): number {
  return Math.floor((msUtc - DESFASE_GUATEMALA_MS) / MS_DIA);
}

/** Clave del día en la base («d20807»), la misma que calculan las reglas con `now`. */
export function claveDia(msUtc: number): string {
  return `d${numeroDia(msUtc)}`;
}

/** Número de día de una clave («d20807» → 20807); null si no es una clave de día. */
export function numeroDeClave(clave: string): number | null {
  return PATRONES.dia.test(clave) ? Number(clave.slice(1)) : null;
}

/** Fecha AAAA-MM-DD (hora de Guatemala) de un número de día. */
export function fechaDeDia(dia: number): string {
  return new Date(dia * MS_DIA).toISOString().slice(0, 10);
}

/** Número de día de una fecha AAAA-MM-DD; null si no es válida. */
export function diaDeFecha(fecha: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  const ms = Date.parse(`${fecha}T00:00:00Z`);
  return Number.isNaN(ms) ? null : Math.floor(ms / MS_DIA);
}

/** Fecha y hora legibles en Guatemala («2026-12-20 14:05:09») de una marca del servidor. */
export function fechaHoraGuatemala(ms: number): string {
  return new Date(ms - DESFASE_GUATEMALA_MS).toISOString().slice(0, 19).replace('T', ' ');
}
