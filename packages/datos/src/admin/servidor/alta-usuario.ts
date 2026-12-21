// Alta de usuarios del panel EN EL SERVIDOR, con el Admin SDK. Una sola implementación para:
//   - la función `crearUsuario` (functions/src/index.ts), que llama el panel (Usuarios > Nuevo usuario);
//   - el script scripts/firebase/crear-usuario.mjs (primer administrador y respaldo).
//
// El Admin SDK NO pasa por firestore.rules: lo que las reglas exigen a un navegador (administrador
// activo, contraseña escrita hace ≤ 5 min, validación, bitácora con su sello en la misma escritura) lo
// exige aquí el código. Esta función es parte del límite de confianza (docs/alta-de-usuarios.md).
//
// No importa el SDK de Firebase en tiempo de ejecución: recibe Auth y Firestore del Admin SDK (o dobles
// en las pruebas) y la marca de hora del servidor.
import { createHash, randomBytes } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { calcularCambios, valoresCambiados } from '../auditoria';
import { COLECCIONES, COLECCION_ALTAS_EN_CURSO, COLECCION_CONTADORES, COLECCION_SELLOS_BITACORA, MODULOS_ASIGNABLES } from '../constantes';
import { ErrorDatos } from '../errores';
import { bitacoraADoc, usuarioADoc } from '../modelo';
import { ETIQUETAS_ROL } from '../permisos';
import { validarUsuarioNuevo, type EntradaUsuarioNuevo } from '../validacion';
import { ACCION_ALTA_USUARIO, MAX_ALTAS_POR_HORA, MENSAJES_ALTA } from '../mensajes-alta';

export { ACCION_ALTA_USUARIO, MAX_ALTAS_POR_HORA, MENSAJES_ALTA };

/** La contraseña debe haberse escrito hace a lo sumo esto (igual que autenticacionReciente() de las reglas). */
export const SEGUNDOS_REAUTENTICACION = 300;

/** Por qué no se pudo dar de alta. La función lo traduce a un código de HttpsError (CODIGO_HTTPS). */
export type MotivoAlta = 'sin-sesion' | 'sin-permiso' | 'reautenticar' | 'validacion' | 'duplicado' | 'en-curso' | 'limite' | 'ocupado' | 'agotado' | 'interno';

export class ErrorAlta extends Error {
  readonly motivo: MotivoAlta;
  readonly campos: Readonly<Record<string, string>>;
  constructor(motivo: MotivoAlta, mensaje: string, campos: Record<string, string> = {}) {
    super(mensaje);
    this.name = 'ErrorAlta';
    this.motivo = motivo;
    this.campos = Object.freeze({ ...campos });
  }
}

/** Código de HttpsError de cada motivo (https://firebase.google.com/docs/functions/callable). */
export const CODIGO_HTTPS = Object.freeze({
  'sin-sesion': 'unauthenticated',
  'sin-permiso': 'permission-denied',
  reautenticar: 'failed-precondition',
  validacion: 'invalid-argument',
  duplicado: 'already-exists',
  'en-curso': 'already-exists',
  limite: 'resource-exhausted',
  ocupado: 'unavailable',
  agotado: 'out-of-range',
  interno: 'internal'
} as const satisfies Record<MotivoAlta, string>);

/**
 * Tiempo máximo de un alta en la función: pasado este plazo se deshace lo hecho y se responde
 * «ocupado» (503), lejos del tiempo límite de la plataforma (`timeoutSeconds: 60`), que corta la
 * ejecución sin dejar limpiar (7.ª ronda, R7-B1).
 */
export const PLAZO_ALTA_MS = 20_000;
/**
 * Vigencia de una marca de alta en curso y de una reserva: más que el tiempo límite de la función. Una
 * marca más vieja es de una ejecución que la plataforma cortó: su cuenta sin rol se puede borrar.
 */
export const VIGENCIA_EN_CURSO_MS = 90_000;
/**
 * Altas en curso a la vez en todo el panel: un turno por documento `pia_contadores/turno_alta_<k>`. Las
 * demás reciben «ocupado» al instante, sin entrar a ninguna transacción (con decenas de transacciones
 * sobre el mismo documento, Firestore las pone en fila y la ráfaga llegaba al tiempo límite).
 */
export const MAX_ALTAS_EN_CURSO = 5;
/** Intentos de cada transacción (con contención, Firestore la repite). */
const INTENTOS_TRANSACCION = 10;

// ---------------------------------------------------------------------------
// Puertos: Auth del Admin SDK (forma mínima) y operaciones de Firestore que el alta necesita
// ---------------------------------------------------------------------------

export interface AuthAdminAlta {
  getUserByEmail(email: string): Promise<{ uid: string }>;
  createUser(p: { uid: string; email: string; password: string; displayName: string; emailVerified: boolean; disabled: boolean }): Promise<{ uid: string }>;
  updateUser(uid: string, p: { password?: string; disabled: boolean }): Promise<{ uid: string }>;
  revokeRefreshTokens(uid: string): Promise<void>;
  deleteUser(uid: string): Promise<void>;
  generatePasswordResetLink(email: string, ajustes?: { url: string }): Promise<string>;
}

export interface DocumentoAlta { ruta: string; datos: Record<string, unknown> }

/**
 * Lo que el alta hace DENTRO de una transacción de Firestore (todas las lecturas antes de escribir).
 * Las transacciones del Admin SDK bloquean lo que leen: dos altas a la vez se serializan sobre los
 * documentos que comparten, así que el N.º de operador y el límite por hora no se pueden duplicar.
 */
export interface TransaccionAlta {
  leer(ruta: string): Promise<Record<string, unknown> | null>;
  /** `operator_index` de todos los documentos de rol. */
  indicesDeOperador(): Promise<number[]>;
  /** Escribe al confirmar, con `updatedAt` = hora del servidor. */
  escribir(ruta: string, datos: Record<string, unknown>): void;
  borrar(ruta: string): void;
}

export interface BaseAlta {
  /** Documento de rol de una cuenta (null si no existe). */
  rol(uid: string): Promise<Record<string, unknown> | null>;
  /** uid del documento de rol con ese correo (null si no hay). */
  uidConCorreo(email: string): Promise<string | null>;
  /** Lectura simple, sin transacción (para rechazar pronto). */
  leer(ruta: string): Promise<Record<string, unknown> | null>;
  /** Corre `fn` en una transacción (reintenta si hay contención); lo que lance `fn` la anula. */
  transaccion<T>(fn: (tx: TransaccionAlta) => Promise<T>, opciones?: { intentos?: number }): Promise<T>;
  /**
   * Toma un turno libre (o vencido: más viejo que VIGENCIA_EN_CURSO_MS) de los MAX_ALTAS_EN_CURSO, con
   * escrituras condicionadas (crear si no existe; reemplazar solo si no cambió desde que se leyó), sin
   * transacción ni espera. Devuelve su identificador, o null si todos están ocupados.
   */
  tomarTurno(ahoraMs: number): Promise<string | null>;
  /** Suelta el turno (solo si sigue siendo el mismo). Si no se suelta, vence solo. */
  soltarTurno(turno: string): Promise<void>;
}

/** Documento contador del N.º de operador. */
export const RUTA_CONTADOR_OPERADORES = `${COLECCION_CONTADORES}/usuarios`;
/** Turnos de alta de todo el panel (MAX_ALTAS_EN_CURSO documentos `{id, ms}`). */
export const rutaTurnoAlta = (k: number) => `${COLECCION_CONTADORES}/turno_alta_${k}`;
/** Ventana de altas de un administrador (`marcas` de la última hora y `reservas` en curso). */
export const rutaVentanaAltas = (uid: string) => `${COLECCION_CONTADORES}/altas_${uid}`;
/** Marca de alta en curso de un correo (id = huella del correo: el correo no va en la ruta). */
export const rutaAltaEnCurso = (email: string) => `${COLECCION_ALTAS_EN_CURSO}/${createHash('sha256').update(email).digest('hex')}`;
/**
 * Tope de `operator_index` (el mismo de firestore.rules, isValidPiaUsersRoles, y de modelo.ts). Los
 * números no se reutilizan (la firma `data_operator_N` de la bitácora debe seguir siendo de una sola
 * cuenta), así que el tope es holgado: un millón de altas. Al llegar, «agotado» (no un error interno).
 */
export const MAX_INDICE_OPERADOR = 999_999;
const HORA_MS = 3_600_000;

interface ReservaGuardada { id: string; ms: number }

/** Marcas de la ventana que siguen dentro de la última hora. */
function marcasVigentes(doc: Record<string, unknown> | null, desdeMs: number): number[] {
  const m = doc?.marcas;
  return Array.isArray(m) ? m.filter((x): x is number => typeof x === 'number' && x >= desdeMs) : [];
}

/** Reservas que siguen vigentes (las de ejecuciones cortadas caducan solas). */
function reservasVigentes(doc: Record<string, unknown> | null, ahoraMs: number): ReservaGuardada[] {
  const r = doc?.reservas;
  if (!Array.isArray(r)) return [];
  return r.filter((x): x is ReservaGuardada => !!x && typeof x === 'object' && typeof (x as ReservaGuardada).id === 'string' &&
    typeof (x as ReservaGuardada).ms === 'number' && ahoraMs - (x as ReservaGuardada).ms < VIGENCIA_EN_CURSO_MS);
}

/**
 * Comprobación rápida, sin transacción ni escritura: ¿ya no caben más altas de este administrador en
 * la hora (hechas + en curso)? La comprobación que manda es la de la reserva (transacción).
 */
export async function rechazoTemprano(base: BaseAlta, uidAutor: string, ahoraMs: number): Promise<'limite' | null> {
  const ventana = await base.leer(rutaVentanaAltas(uidAutor));
  return marcasVigentes(ventana, ahoraMs - HORA_MS).length + reservasVigentes(ventana, ahoraMs).length >= MAX_ALTAS_POR_HORA ? 'limite' : null;
}

/** Validación del formulario (la misma del panel), como ErrorAlta('validacion'). */
function validarAlta(entrada: EntradaUsuarioNuevo): ReturnType<typeof validarUsuarioNuevo> {
  try {
    return validarUsuarioNuevo(entrada);
  } catch (invalido) {
    // Mensaje propio de la validación (español, sin detalles internos).
    if (invalido instanceof ErrorDatos) throw new ErrorAlta('validacion', invalido.message, { ...invalido.campos });
    throw invalido;
  }
}

/** Edad de una marca de alta en curso (null si no hay). */
function inicioDeMarca(marca: Record<string, unknown> | null): number | null {
  return typeof marca?.inicio_ms === 'number' ? marca.inicio_ms : null;
}

/**
 * Estado del correo, en lecturas simples (sin transacción): lo que se puede responder ANTES de tomar un
 * turno (8.ª ronda: un 409 no debe ocupar uno de los 5). La decisión que vale es la de la reserva.
 *  - ya tiene rol → «ya es usuario»;
 *  - hay una marca de alta en curso de menos de VIGENCIA_EN_CURSO_MS (de cualquier uid) → «en curso»;
 *  - cuenta de acceso sin rol: si la marca (vencida) la nombra es un alta inconclusa (se seguirá);
 *    si no, «sin rol» (salvo el script con `cuentaExistente`).
 */
export async function estadoDelCorreo(
  auth: AuthAdminAlta, base: BaseAlta, email: string, ahoraMs: number, cuentaExistente = false
): Promise<void> {
  if (await base.uidConCorreo(email)) throw new ErrorAlta('duplicado', MENSAJES_ALTA.duplicadoConRol, { email: MENSAJES_ALTA.duplicadoConRol });
  const [existente, marca] = await Promise.all([
    auth.getUserByEmail(email).catch((err: unknown) => { if (codigo(err) === 'auth/user-not-found') return null; throw err; }),
    base.leer(rutaAltaEnCurso(email))
  ]);
  if (existente && await base.rol(existente.uid)) throw new ErrorAlta('duplicado', MENSAJES_ALTA.duplicadoConRol, { email: MENSAJES_ALTA.duplicadoConRol });
  const inicio = inicioDeMarca(marca);
  if (inicio !== null && ahoraMs - inicio < VIGENCIA_EN_CURSO_MS) throw new ErrorAlta('en-curso', MENSAJES_ALTA.enCurso, { email: MENSAJES_ALTA.enCurso });
  if (existente && marca?.uid !== existente.uid && !cuentaExistente) {
    throw new ErrorAlta('duplicado', MENSAJES_ALTA.duplicadoSinRol, { email: MENSAJES_ALTA.duplicadoSinRol });
  }
}

export interface Reserva { indice: number; duplicadosPrevios: number[] }

/**
 * En UNA transacción: comprueba la reserva y el límite por hora del autor (si `limite`), asigna el
 * siguiente N.º de operador (contador; si no existe, máximo actual + 1) y escribe los documentos que
 * arma `documentos` con ese número, más el contador y la ventana; suelta la reserva y borra la marca
 * del correo. Lanza ErrorAlta sin escribir nada. `duplicadosPrevios`: números que ya estaban repetidos
 * en los datos (se informan; no se corrigen solos).
 */
async function confirmarAlta(
  base: BaseAlta,
  { autorUid, limite, ahora, aTiempo, idReserva, rutaMarca, documentos }: {
    autorUid: string; limite: number | null; ahora: () => number; aTiempo: () => void; idReserva: string; rutaMarca: string;
    documentos: (indice: number) => DocumentoAlta[];
  }
): Promise<Reserva> {
  return base.transaccion(async (tx) => {
    aTiempo();
    const t = ahora();
    const contador = await tx.leer(RUTA_CONTADOR_OPERADORES);
    const ventana = await tx.leer(rutaVentanaAltas(autorUid));
    const marca = await tx.leer(rutaMarca);
    const indices = await tx.indicesDeOperador();
    // Otra alta tomó el correo porque esta se pasó de la vigencia: no se confirma.
    if (marca?.reserva !== idReserva) throw new ErrorAlta('ocupado', MENSAJES_ALTA.ocupado);
    const marcas = marcasVigentes(ventana, t - HORA_MS);
    if (limite !== null && marcas.length >= limite) throw new ErrorAlta('limite', MENSAJES_ALTA.limite);
    const vistos = new Set<number>();
    const duplicadosPrevios = [...new Set(indices.filter((n) => vistos.has(n) || (vistos.add(n), false)))];
    // El contador manda; el máximo actual cubre un contador que falta o quedó atrás (p. ej. la semilla
    // escribió cuentas sin él). Saltos en la numeración son aceptables; repetidos, no.
    const siguiente = typeof contador?.siguiente_operador === 'number' ? contador.siguiente_operador : 1;
    const indice = Math.max(siguiente, Math.max(0, ...indices) + 1);
    if (indice > MAX_INDICE_OPERADOR) throw new ErrorAlta('agotado', MENSAJES_ALTA.agotado);
    for (const d of documentos(indice)) tx.escribir(d.ruta, d.datos);
    tx.escribir(RUTA_CONTADOR_OPERADORES, { docId: 'usuarios', siguiente_operador: indice + 1 });
    const sinEsta = (doc: Record<string, unknown> | null) => reservasVigentes(doc, t).filter((r) => r.id !== idReserva);
    tx.escribir(rutaVentanaAltas(autorUid), { docId: `altas_${autorUid}`, marcas: limite === null ? marcas : [...marcas, t], reservas: sinEsta(ventana) });
    tx.borrar(rutaMarca);
    return { indice, duplicadosPrevios };
  }, { intentos: INTENTOS_TRANSACCION });
}

/** BaseAlta sobre Firestore del Admin SDK. `marcaServidor` = FieldValue.serverTimestamp. */
export function baseAltaAdmin(db: Firestore, marcaServidor: () => unknown): BaseAlta {
  return {
    async rol(uid) {
      const s = await db.collection(COLECCIONES.usersRoles).doc(uid).get();
      return s.exists ? (s.data() ?? {}) : null;
    },
    async uidConCorreo(email) {
      const s = await db.collection(COLECCIONES.usersRoles).where('email', '==', email).limit(1).get();
      return s.empty ? null : (s.docs[0]?.id ?? null);
    },
    async leer(ruta) {
      const s = await db.doc(ruta).get();
      return s.exists ? (s.data() ?? {}) : null;
    },
    transaccion(fn, opciones) {
      return db.runTransaction((t) => fn({
        async leer(ruta) {
          const s = await t.get(db.doc(ruta));
          return s.exists ? (s.data() ?? {}) : null;
        },
        async indicesDeOperador() {
          const s = await t.get(db.collection(COLECCIONES.usersRoles).select('operator_index'));
          return s.docs.map((d) => Number(d.get('operator_index')) || 0).filter((n) => n > 0);
        },
        escribir(ruta, datos) {
          t.set(db.doc(ruta), { ...datos, updatedAt: marcaServidor() });
        },
        borrar(ruta) {
          t.delete(db.doc(ruta));
        }
      }), { maxAttempts: opciones?.intentos ?? INTENTOS_TRANSACCION });
    },
    async tomarTurno(ahoraMs) {
      const id = randomBytes(9).toString('base64url');
      for (let k = 0; k < MAX_ALTAS_EN_CURSO; k++) {
        const ref = db.doc(rutaTurnoAlta(k));
        const datos = { docId: `turno_alta_${k}`, id, ms: ahoraMs, updatedAt: marcaServidor() };
        try {
          await ref.create(datos);
          return `${k}:${id}`;
        } catch (err) {
          // ALREADY_EXISTS de gRPC es el código numérico 6.
          const c: unknown = err && typeof err === 'object' && 'code' in err ? err.code : null;
          if (c !== 6 && c !== 'already-exists') throw err;
        }
        // Ocupado: se toma solo si venció (ejecución cortada), y solo si nadie lo cambió desde la lectura.
        const s = await ref.get();
        const ms: unknown = s.get('ms');
        if (s.exists && s.updateTime && !(typeof ms === 'number' && ahoraMs - ms < VIGENCIA_EN_CURSO_MS)) {
          try {
            await ref.update(datos, { lastUpdateTime: s.updateTime });
            return `${k}:${id}`;
          } catch {
            // Otra alta lo tomó primero: se prueba el siguiente.
          }
        }
      }
      return null;
    },
    async soltarTurno(turno) {
      const [k, id] = turno.split(':');
      const ref = db.doc(rutaTurnoAlta(Number(k)));
      const s = await ref.get();
      if (s.exists && s.get('id') === id && s.updateTime) await ref.delete({ lastUpdateTime: s.updateTime }).catch(() => undefined);
    }
  };
}

// ---------------------------------------------------------------------------
// Alta
// ---------------------------------------------------------------------------

/** Quién da el alta, como lo anota la bitácora. */
export interface AutorAlta { uid: string; email: string; role: string }

export interface ResultadoAlta {
  uid: string;
  email: string;
  nombre: string;
  rol: 'admin' | 'data_operator';
  modulos: string[];
  indice: number;
  /** Enlace de un solo uso para definir la contraseña (null si no se pudo generar). NUNCA se registra. */
  enlace: string | null;
  reutilizada: boolean;
  /** Se borró una cuenta sin rol que quedó de un alta que no terminó (marca vencida). */
  adoptada: boolean;
}

/** Contraseña aleatoria que nadie conoce: la cuenta no se usa hasta definir una con el enlace. */
function contrasenaInutilizable(): string {
  return randomBytes(48).toString('base64url');
}

/** uid de Authentication generado aquí (28 caracteres, como los de Firebase): se anota antes de crear la cuenta. */
export function uidNuevo(): string {
  return randomBytes(21).toString('base64url');
}

function textoModulos(modulos: readonly string[]): string {
  return modulos.length ? modulos.map((m) => MODULOS_ASIGNABLES.find((x) => x.clave === m)?.etiqueta ?? m).join(', ') : 'todos los módulos';
}

/**
 * El Admin SDK arma el enlace con el idioma por defecto del proyecto (`lang=en`): la página de Firebase
 * que define la contraseña saldría en inglés. Se pide en español.
 */
export function enlaceEnEspanol(enlace: string): string {
  const url = new URL(enlace);
  url.searchParams.set('lang', 'es');
  return url.toString();
}

function codigo(err: unknown): string {
  return err && typeof err === 'object' && 'code' in err && typeof err.code === 'string' ? err.code : '';
}

/**
 * Crea la cuenta (o, con `cuentaExistente`, reutiliza una sin rol: solo el script) y, en UNA
 * transacción, el documento de rol, la entrada de bitácora (con `valores.despues`) y el sello del autor.
 *
 * Ninguna ejecución cortada deja una cuenta sin rol que bloquee el correo (7.ª ronda, R7-B1):
 *   1. Reserva (transacción corta, ANTES de crear nada): cupo del autor en la hora, y la marca
 *      `pia_altas_en_curso/<huella del correo>` con el uid que tendrá la cuenta (generado aquí).
 *   2. Crea la cuenta con ese uid, DESHABILITADA, y la habilita justo antes de confirmar (sin rol y con
 *      una contraseña que nadie conoce no da acceso; habilitada, «Restablecer contraseña» le sirve si la
 *      respuesta se pierde después de confirmar).
 *   3. Confirma: rol + bitácora + sello + contador + ventana, suelta la reserva y BORRA la marca.
 * Si algo falla, se deshace (cuenta, reserva y marca). Si la plataforma corta la ejecución, queda una
 * cuenta sin rol CON su marca: la siguiente alta de ese correo la borra cuando la marca vence
 * (VIGENCIA_EN_CURSO_MS) y sigue; antes, responde «alta en curso». Lanza ErrorAlta.
 */
export async function altaDeUsuario({
  auth, base, entrada, autor, continuar = null, cuentaExistente = false, detalleExtra = '', limite = null,
  ahora = Date.now, plazoMs = null, generarUid = uidNuevo
}: {
  auth: AuthAdminAlta; base: BaseAlta; entrada: EntradaUsuarioNuevo; autor: AutorAlta;
  continuar?: string | null; cuentaExistente?: boolean; detalleExtra?: string;
  /** Altas por hora del autor (la función: MAX_ALTAS_POR_HORA; el script: sin límite). */
  limite?: number | null;
  ahora?: () => number;
  /** Tiempo máximo (la función: PLAZO_ALTA_MS; el script: sin plazo). */
  plazoMs?: number | null;
  generarUid?: () => string;
}): Promise<ResultadoAlta & { duplicadosPrevios: number[] }> {
  const v = validarAlta(entrada);
  const hasta = plazoMs === null ? Infinity : ahora() + plazoMs;
  const aTiempo = () => { if (ahora() > hasta) throw new ErrorAlta('ocupado', MENSAJES_ALTA.ocupado); };

  if (await base.uidConCorreo(v.email)) throw new ErrorAlta('duplicado', MENSAJES_ALTA.duplicadoConRol, { email: MENSAJES_ALTA.duplicadoConRol });
  let existente: { uid: string } | null = null;
  try {
    existente = await auth.getUserByEmail(v.email);
  } catch (err) {
    if (codigo(err) !== 'auth/user-not-found') throw err;
  }
  if (existente && await base.rol(existente.uid)) throw new ErrorAlta('duplicado', MENSAJES_ALTA.duplicadoConRol, { email: MENSAJES_ALTA.duplicadoConRol });

  // 1. Reserva. Nada creado todavía: cualquier fallo aquí es «ocupado» (o el motivo propio).
  const rutaMarca = rutaAltaEnCurso(v.email);
  const idReserva = randomBytes(9).toString('base64url');
  const uidPrevisto = existente && cuentaExistente ? existente.uid : generarUid();
  let destino: 'nueva' | 'reutilizar' | 'adoptar';
  try {
    destino = await base.transaccion(async (tx) => {
      aTiempo();
      const t = ahora();
      const marca = await tx.leer(rutaMarca);
      const ventana = await tx.leer(rutaVentanaAltas(autor.uid));
      // El rol de la cuenta que se vio, leído DENTRO de la transacción: otra alta del mismo correo pudo
      // confirmarse (y borrar su marca) entre la consulta de arriba y aquí (8.ª ronda, R8-B1: sin esto
      // se respondía «sin rol» a una cuenta que acababa de recibir su rol).
      const rolVisto = existente ? await tx.leer(`${COLECCIONES.usersRoles}/${existente.uid}`) : null;
      if (rolVisto) throw new ErrorAlta('duplicado', MENSAJES_ALTA.duplicadoConRol, { email: MENSAJES_ALTA.duplicadoConRol });
      const inicioMarca = inicioDeMarca(marca);
      // Marca reciente, sea del uid que sea: otra alta de este correo está en curso.
      if (inicioMarca !== null && t - inicioMarca < VIGENCIA_EN_CURSO_MS) throw new ErrorAlta('en-curso', MENSAJES_ALTA.enCurso, { email: MENSAJES_ALTA.enCurso });
      let d: 'nueva' | 'reutilizar' | 'adoptar' = 'nueva';
      if (existente) {
        // Cuenta sin rol: si su marca (vencida) la nombra, es un alta que no terminó y se reemplaza; si
        // no, se creó por otro camino y solo el script la reutiliza.
        if (marca?.uid === existente.uid) d = 'adoptar';
        else if (cuentaExistente) d = 'reutilizar';
        else throw new ErrorAlta('duplicado', MENSAJES_ALTA.duplicadoSinRol, { email: MENSAJES_ALTA.duplicadoSinRol });
      }
      const marcas = marcasVigentes(ventana, t - HORA_MS);
      const propias = reservasVigentes(ventana, t);
      if (limite !== null && marcas.length + propias.length >= limite) throw new ErrorAlta('limite', MENSAJES_ALTA.limite);
      const reserva = { id: idReserva, ms: t };
      tx.escribir(rutaMarca, { docId: rutaMarca.split('/')[1] ?? '', email: v.email, uid: uidPrevisto, autor_uid: autor.uid, inicio_ms: t, reserva: idReserva });
      tx.escribir(rutaVentanaAltas(autor.uid), { docId: `altas_${autor.uid}`, marcas, reservas: [...propias, reserva] });
      return d;
    }, { intentos: INTENTOS_TRANSACCION });
  } catch (err) {
    if (err instanceof ErrorAlta) throw err;
    throw new ErrorAlta('ocupado', MENSAJES_ALTA.ocupado);
  }

  // Deshace la reserva: suelta los cupos y borra la marca si sigue siendo la de esta alta.
  const soltarReserva = () => base.transaccion(async (tx) => {
    const t = ahora();
    const marca = await tx.leer(rutaMarca);
    const ventana = await tx.leer(rutaVentanaAltas(autor.uid));
    const sinEsta = (doc: Record<string, unknown> | null) => reservasVigentes(doc, t).filter((r) => r.id !== idReserva);
    tx.escribir(rutaVentanaAltas(autor.uid), { docId: `altas_${autor.uid}`, marcas: marcasVigentes(ventana, t - HORA_MS), reservas: sinEsta(ventana) });
    if (marca?.reserva === idReserva) tx.borrar(rutaMarca);
  }, { intentos: 5 }).catch(() => undefined);

  const reutilizada = destino === 'reutilizar';
  const uid = uidPrevisto;
  let creada = false;
  const ruta = `${COLECCIONES.usersRoles}/${uid}`;
  let reserva: Reserva;
  try {
    // 2. Cuenta: deshabilitada hasta el final; con el uid anotado en la marca.
    if (destino === 'adoptar' && existente) await auth.deleteUser(existente.uid).catch((err: unknown) => { if (codigo(err) !== 'auth/user-not-found') throw err; });
    aTiempo();
    if (reutilizada) {
      // La contraseña anterior la pudo conocer otra persona: se reemplaza y se cierran sus sesiones.
      await auth.updateUser(uid, { password: contrasenaInutilizable(), disabled: true });
      await auth.revokeRefreshTokens(uid);
    } else {
      try {
        await auth.createUser({ uid, email: v.email, password: contrasenaInutilizable(), displayName: v.nombre, emailVerified: false, disabled: true });
        creada = true;
      } catch (err) {
        // Una cuenta con ese correo apareció entre la consulta y aquí: otra alta que se confirmó del todo
        // (su marca ya se borró; R8-B1) → «ya es usuario»; si no tiene rol, se creó por otro camino.
        if (codigo(err) === 'auth/email-already-exists') {
          const otra = await auth.getUserByEmail(v.email).catch(() => null);
          const conRol = otra ? await base.rol(otra.uid).catch(() => null) : null;
          throw conRol
            ? new ErrorAlta('duplicado', MENSAJES_ALTA.duplicadoConRol, { email: MENSAJES_ALTA.duplicadoConRol })
            : new ErrorAlta('duplicado', MENSAJES_ALTA.duplicadoSinRol, { email: MENSAJES_ALTA.duplicadoSinRol });
        }
        throw err;
      }
    }
    aTiempo();
    await auth.updateUser(uid, { disabled: false });

    // 3. Confirmación.
    reserva = await confirmarAlta(base, {
      autorUid: autor.uid, limite, ahora, aTiempo, idReserva, rutaMarca,
      documentos: (indice) => {
        const rolDoc = usuarioADoc(uid, { email: v.email, displayName: v.nombre, role: v.rol, modules: v.modulos, status: 'active', operatorIndex: indice });
        const datosRol = rolDoc.data as unknown as Record<string, unknown>;
        const log = bitacoraADoc({
          uid: autor.uid, email: autor.email, role: autor.role,
          action: ACCION_ALTA_USUARIO, module: 'usuarios', target: v.email, recordId: uid,
          details: `Usuario ${v.email} ${reutilizada ? 'habilitado con su cuenta de acceso existente' : 'creado'}, rol ${ETIQUETAS_ROL[v.rol]}` +
            `${v.rol === 'admin' ? '' : `, módulos: ${textoModulos(v.modulos)}`}, N.º de operador ${indice}.${detalleExtra ? ` ${detalleExtra}` : ''}`,
          rutas: [ruta],
          cambios: calcularCambios([{ ruta, antes: null, despues: datosRol }]),
          valores: valoresCambiados(null, datosRol)
        });
        return [
          { ruta, datos: datosRol },
          { ruta: `${log.collection}/${log.id}`, datos: log.data as unknown as Record<string, unknown> },
          // El sello apunta a la última entrada del autor (el mismo modelo que exigen las reglas al panel).
          { ruta: `${COLECCION_SELLOS_BITACORA}/${autor.uid}`, datos: { docId: autor.uid, bitacora_doc_id: log.id } }
        ];
      }
    });
  } catch (err) {
    // Si la confirmación sí quedó (error ambiguo al confirmar), la cuenta tiene rol: no se toca.
    const confirmada = await base.rol(uid).then((r) => r !== null, () => false);
    if (!confirmada) {
      if (creada) await auth.deleteUser(uid).catch(() => undefined);
      await soltarReserva();
    }
    if (err instanceof ErrorAlta) throw err;
    throw new ErrorAlta('interno', MENSAJES_ALTA.interno);
  }
  const { indice } = reserva;

  let enlace: string | null = null;
  try {
    enlace = enlaceEnEspanol(await auth.generatePasswordResetLink(v.email, continuar ? { url: continuar } : undefined));
  } catch {
    enlace = null;
  }
  return {
    uid, email: v.email, nombre: v.nombre, rol: v.rol, modulos: v.modulos, indice, enlace, reutilizada,
    adoptada: destino === 'adoptar', duplicadosPrevios: reserva.duplicadosPrevios
  };
}

// ---------------------------------------------------------------------------
// Solicitud de la función `crearUsuario`
// ---------------------------------------------------------------------------

/** Lo que la función recibe de onCall (request.auth y request.data). */
export interface SolicitudAlta {
  auth?: { uid: string; token: Readonly<Record<string, unknown>> } | null;
  data: unknown;
}

/** Lo que devuelve al panel. El enlace va SOLO en esta respuesta (no se guarda ni se registra). */
export interface RespuestaAlta { uid: string; email: string; indice: number; enlace: string | null }

/** Registro de la función (logger): nunca recibe el enlace, tokens ni la contraseña. */
export type RegistroAlta = (evento: string, datos: Record<string, string | number | boolean>) => void;

const CLAVES_SOLICITUD = new Set(['email', 'nombre', 'rol', 'modulos', 'todosLosModulos']);

/** Entrada del panel, con los tipos que se esperan; el contenido lo valida validarUsuarioNuevo. */
export function entradaDeSolicitud(data: unknown): EntradaUsuarioNuevo {
  const d = data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  const modulos: unknown = d?.modulos;
  if (!d || typeof d.email !== 'string' || typeof d.nombre !== 'string' || typeof d.rol !== 'string' ||
    !Array.isArray(modulos) || modulos.length > 30 || !modulos.every((m) => typeof m === 'string') ||
    (d.todosLosModulos !== undefined && typeof d.todosLosModulos !== 'boolean') ||
    Object.keys(d).some((k) => !CLAVES_SOLICITUD.has(k))) {
    throw new ErrorAlta('validacion', 'La solicitud no tiene el formato esperado.');
  }
  return { email: d.email, nombre: d.nombre, rol: d.rol, modulos, todosLosModulos: d.todosLosModulos === true };
}

/**
 * Atiende una llamada a `crearUsuario`: autorización (sesión, administrador ACTIVO según
 * pia_users_roles, contraseña reciente), límite por autor, validación y alta. Lanza ErrorAlta.
 */
export async function atenderAlta(
  s: SolicitudAlta,
  { auth, base, ahora = Date.now, registrar: registrarEvento = () => undefined }: { auth: AuthAdminAlta; base: BaseAlta; ahora?: () => number; registrar?: RegistroAlta }
): Promise<RespuestaAlta> {
  // Cada evento lleva los milisegundos desde que empezó la llamada (para ver dónde se va el tiempo).
  const inicio = ahora();
  const registrar: RegistroAlta = (evento, datos) => registrarEvento(evento, { ...datos, ms: ahora() - inicio });
  const uid = s.auth?.uid ?? '';
  if (!s.auth || !uid) throw new ErrorAlta('sin-sesion', MENSAJES_ALTA.sinSesion);
  const perfil = await base.rol(uid);
  if (perfil?.role !== 'admin' || perfil.status !== 'active') {
    registrar('alta-rechazada', { motivo: 'sin-permiso', uidAutor: uid });
    throw new ErrorAlta('sin-permiso', MENSAJES_ALTA.sinPermiso);
  }
  const authTime = s.auth.token.auth_time;
  if (typeof authTime !== 'number' || ahora() - authTime * 1000 > SEGUNDOS_REAUTENTICACION * 1000) {
    throw new ErrorAlta('reautenticar', MENSAJES_ALTA.reautenticar);
  }
  const entrada = entradaDeSolicitud(s.data);
  // Rechazo temprano y barato (una lectura, sin crear nada): una ráfaga recibe 429/503 al instante. El
  // cupo que manda se toma en la reserva (transacción).
  if (await rechazoTemprano(base, uid, ahora())) {
    registrar('alta-rechazada', { motivo: 'limite', uidAutor: uid });
    throw new ErrorAlta('limite', MENSAJES_ALTA.limite);
  }
  // Antes del turno (8.ª ronda): un formulario inválido o un correo repetido / en curso se responde sin
  // ocupar uno de los MAX_ALTAS_EN_CURSO turnos (con ellos se podía llenar el panel a 409/400).
  try {
    const { email } = validarAlta(entrada);
    await estadoDelCorreo(auth, base, email, ahora());
  } catch (err) {
    if (err instanceof ErrorAlta) {
      if (err.motivo === 'en-curso') registrar('alta-rechazada', { motivo: err.motivo, uidAutor: uid });
      throw err;
    }
    registrar('alta-error', { uidAutor: uid, codigo: codigo(err) || 'desconocido' });
    throw new ErrorAlta('interno', MENSAJES_ALTA.interno);
  }
  // Turno: a lo sumo MAX_ALTAS_EN_CURSO altas a la vez en todo el panel; sin turno, «ocupado» al instante.
  const turno = await base.tomarTurno(ahora()).catch(() => null);
  if (!turno) {
    registrar('alta-rechazada', { motivo: 'ocupado', uidAutor: uid });
    throw new ErrorAlta('ocupado', MENSAJES_ALTA.ocupado);
  }
  const correoToken = typeof s.auth.token.email === 'string' ? s.auth.token.email.toLowerCase() : '';
  const autor: AutorAlta = { uid, email: correoToken || (typeof perfil.email === 'string' ? perfil.email : ''), role: 'admin' };
  let r: Awaited<ReturnType<typeof altaDeUsuario>>;
  try {
    r = await altaDeUsuario({ auth, base, entrada, autor, limite: MAX_ALTAS_POR_HORA, ahora, plazoMs: PLAZO_ALTA_MS });
  } catch (err) {
    if (err instanceof ErrorAlta) {
      if (err.motivo === 'limite' || err.motivo === 'ocupado' || err.motivo === 'en-curso' || err.motivo === 'agotado' || err.motivo === 'interno') registrar('alta-rechazada', { motivo: err.motivo, uidAutor: uid });
      throw err;
    }
    registrar('alta-error', { uidAutor: uid, codigo: codigo(err) || 'desconocido' });
    throw new ErrorAlta('interno', MENSAJES_ALTA.interno);
  } finally {
    await base.soltarTurno(turno).catch(() => undefined);
  }
  registrar('alta', { uidAutor: uid, uidNuevo: r.uid, rol: r.rol, indice: r.indice, enlaceGenerado: r.enlace !== null, cuentaInconclusaReemplazada: r.adoptada });
  if (r.duplicadosPrevios.length) registrar('indices-duplicados', { numeros: r.duplicadosPrevios.join(',') });
  return { uid: r.uid, email: r.email, indice: r.indice, enlace: r.enlace };
}
