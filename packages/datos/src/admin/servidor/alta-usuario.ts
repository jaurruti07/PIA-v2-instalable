// Alta de usuarios del panel EN EL SERVIDOR. Una sola implementación para:
//   - `crearUsuario` del panel (Usuarios > Nuevo usuario), vía el motor (../motor/datos.ts);
//   - el comando `crear-usuario` (primer administrador y respaldo; docs/alta-de-usuarios.md).
//
// Todo ocurre en UNA transacción: rol, cuenta de acceso, enlace, bitácora, contador de operadores y
// ventana del límite por hora. O queda todo o no queda nada.
//
// No conoce PostgreSQL: recibe `TransaccionAlta` (la implementa apps/servidor/src/admin/cuentas.ts).
import { randomBytes } from 'node:crypto';
import { serverTimestamp, type OperacionesTransaccion } from '../almacen';
import { calcularCambios, valoresCambiados } from '../auditoria';
import { COLECCIONES, COLECCION_CONTADORES, MODULOS_ASIGNABLES } from '../constantes';
import { ErrorDatos } from '../errores';
import { ACCION_ALTA_USUARIO, MAX_ALTAS_POR_HORA, MENSAJES_ALTA } from '../mensajes-alta';
import { bitacoraADoc, usuarioADoc } from '../modelo';
import { ETIQUETAS_ROL, type Rol } from '../permisos';
import { validarUsuarioNuevo, type EntradaUsuarioNuevo } from '../validacion';

export { ACCION_ALTA_USUARIO, MAX_ALTAS_POR_HORA, MENSAJES_ALTA };

/** Documento contador del N.º de operador. */
export const DOC_CONTADOR_OPERADORES = 'usuarios';
/** Ventana de altas de un administrador (`marcas` de la última hora). */
export const docVentanaAltas = (uid: string) => `altas_${uid}`;
/**
 * Tope de `operator_index` (el mismo de la base y de modelo.ts). Los números no se reutilizan (la firma
 * `data_operator_N` de la bitácora debe seguir siendo de una sola cuenta), así que el tope es holgado: un
 * millón de altas.
 */
export const MAX_INDICE_OPERADOR = 999_999;
const HORA_MS = 3_600_000;

/** Lo que el alta hace dentro de la transacción además de leer y escribir documentos. */
export interface TransaccionAlta {
  documentos: OperacionesTransaccion;
  /** ¿Hay un usuario del panel o una cuenta de acceso con ese correo? */
  existeCorreo(email: string): Promise<boolean>;
  /** Mayor `operator_index` guardado (0 si no hay usuarios). */
  mayorIndice(): Promise<number>;
  /** Crea la cuenta de acceso, sin contraseña, y su enlace de un solo uso. */
  crearCuenta(cuenta: { uid: string; email: string }): Promise<void>;
}

/** Quién da el alta, como lo anota la bitácora. */
export interface AutorAlta { uid: string; email: string; role: string }

export interface ResultadoAlta { uid: string; email: string; nombre: string; rol: Rol; modulos: string[]; indice: number }

export interface OpcionesAlta {
  /** Corre `fn` en una transacción SERIALIZABLE; la repite si otra se cruzó. */
  transaccion: <R>(fn: (t: TransaccionAlta) => Promise<R>) => Promise<R>;
  entrada: EntradaUsuarioNuevo;
  autor: AutorAlta;
  /** Altas por hora del autor (el panel: MAX_ALTAS_POR_HORA; el comando: sin límite). */
  limite: number | null;
  detalleExtra?: string;
  ahora?: () => number;
}

/** uid nuevo: 28 caracteres al azar. */
export function uidNuevo(): string {
  return randomBytes(21).toString('base64url');
}

/** Marcas de la ventana que siguen dentro de la última hora. */
function marcasVigentes(ventana: Record<string, unknown> | null, desdeMs: number): number[] {
  const m = ventana?.marcas;
  return Array.isArray(m) ? m.filter((x): x is number => typeof x === 'number' && x >= desdeMs) : [];
}

function textoModulos(modulos: readonly string[]): string {
  return modulos.length ? modulos.map((m) => MODULOS_ASIGNABLES.find((x) => x.clave === m)?.etiqueta ?? m).join(', ') : 'todos los módulos';
}

/** Crea el usuario. Lanza ErrorDatos (validacion, duplicado, limite) sin haber escrito nada. */
export async function altaDeUsuario({ transaccion, entrada, autor, limite, detalleExtra = '', ahora = Date.now }: OpcionesAlta): Promise<ResultadoAlta> {
  const v = validarUsuarioNuevo(entrada);
  const uid = uidNuevo();
  return transaccion(async (t) => {
    const instante = ahora();
    const contador = await t.documentos.leer(COLECCION_CONTADORES, DOC_CONTADOR_OPERADORES);
    const ventana = await t.documentos.leer(COLECCION_CONTADORES, docVentanaAltas(autor.uid));
    if (await t.existeCorreo(v.email)) throw new ErrorDatos('duplicado', MENSAJES_ALTA.duplicadoConRol, { email: MENSAJES_ALTA.duplicadoConRol });
    const marcas = marcasVigentes(ventana, instante - HORA_MS);
    if (limite !== null && marcas.length >= limite) throw new ErrorDatos('limite', MENSAJES_ALTA.limite);
    // El contador manda; el máximo actual cubre un contador que falta o quedó atrás (p. ej. la semilla
    // escribió cuentas sin él). Saltos en la numeración son aceptables; repetidos, no.
    const siguiente = typeof contador?.siguiente_operador === 'number' ? contador.siguiente_operador : 1;
    const indice = Math.max(siguiente, (await t.mayorIndice()) + 1);
    if (indice > MAX_INDICE_OPERADOR) throw new ErrorDatos('validacion', MENSAJES_ALTA.agotado);

    const rol = usuarioADoc(uid, { email: v.email, displayName: v.nombre, role: v.rol, modules: v.modulos, status: 'active', operatorIndex: indice });
    const datosRol = { ...rol.data } as Record<string, unknown>;
    const ruta = `${COLECCIONES.usersRoles}/${uid}`;
    const log = bitacoraADoc({
      uid: autor.uid, email: autor.email, role: autor.role,
      action: ACCION_ALTA_USUARIO, module: 'usuarios', target: v.email, recordId: uid,
      details: `Usuario ${v.email} creado, rol ${ETIQUETAS_ROL[v.rol]}${v.rol === 'admin' ? '' : `, módulos: ${textoModulos(v.modulos)}`}` +
        `, N.º de operador ${indice}.${detalleExtra ? ` ${detalleExtra}` : ''}`,
      rutas: [ruta],
      cambios: calcularCambios([{ ruta, antes: null, despues: datosRol }]),
      valores: valoresCambiados(null, datosRol)
    });
    await t.crearCuenta({ uid, email: v.email });
    const sello = { updatedAt: serverTimestamp() };
    t.documentos.escribir(COLECCIONES.usersRoles, uid, { ...datosRol, ...sello });
    t.documentos.escribir(log.collection, log.id, { ...log.data, ...sello });
    t.documentos.escribir(COLECCION_CONTADORES, DOC_CONTADOR_OPERADORES, { docId: DOC_CONTADOR_OPERADORES, siguiente_operador: indice + 1, ...sello });
    if (limite !== null) {
      t.documentos.escribir(COLECCION_CONTADORES, docVentanaAltas(autor.uid), { docId: docVentanaAltas(autor.uid), marcas: [...marcas, instante], ...sello });
    }
    return { uid, email: v.email, nombre: v.nombre, rol: v.rol, modulos: v.modulos, indice };
  });
}

const CLAVES_SOLICITUD = new Set(['email', 'nombre', 'rol', 'modulos', 'todosLosModulos']);

/** Entrada del panel, con los tipos que se esperan; el contenido lo valida validarUsuarioNuevo. */
export function entradaDeSolicitud(data: unknown): EntradaUsuarioNuevo {
  const d = data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  const modulos: unknown = d?.modulos;
  if (!d || typeof d.email !== 'string' || typeof d.nombre !== 'string' || typeof d.rol !== 'string' ||
    !Array.isArray(modulos) || modulos.length > 30 || !modulos.every((m) => typeof m === 'string') ||
    (d.todosLosModulos !== undefined && typeof d.todosLosModulos !== 'boolean') ||
    Object.keys(d).some((k) => !CLAVES_SOLICITUD.has(k))) {
    throw new ErrorDatos('validacion', 'La solicitud no tiene el formato esperado.');
  }
  return { email: d.email, nombre: d.nombre, rol: d.rol, modulos, todosLosModulos: d.todosLosModulos === true };
}
