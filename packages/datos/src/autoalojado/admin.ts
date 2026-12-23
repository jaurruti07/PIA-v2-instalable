// AdminData y LecturasPanel desde el navegador: cada método pide su operación al servidor
// (`POST /api/admin/operaciones/{metodo}` con `{args}`, respuesta `{resultado, pendientes}`). La
// validación, los permisos, la transacción y la bitácora ocurren allí; aquí solo quedan los avisos de
// publicación pendiente, que llegan con cada respuesta.
import type { AdminData, EstadoCuota, PublicacionPendiente } from '../admin/admin-data';
import { ErrorDatos, MENSAJES } from '../admin/errores';
import type { LecturasPanel } from '../admin/lecturas-panel';
import { OPERACIONES_ADMIN, OPERACIONES_LECTURAS, type OperacionAdmin, type OperacionLecturas, type OperacionLocal } from '../admin/operaciones';
import type { SesionAdmin } from '../admin/sesion';
import { MENSAJES_ALTA } from '../admin/mensajes-alta';
import { isBundleKey, type BundleKey } from '../tipos';
import { esObjetoJson, type ClientePanel } from './http';

/** Cada cuánto, como mucho, se releen las marcas de publicación pendiente al volver a la pestaña. */
const RELEER_PENDIENTES_MS = 60_000;

/** Operaciones que cambian algo: si no llega la respuesta, no se sabe si el cambio quedó guardado. */
const ESCRITURA = /^(crear|actualizar|cambiar|guardar|aplicar|eliminar|restaurar|reordenar|publicar|republicar|enviar|registrar)/;

const SIN_CUOTA: EstadoCuota = Object.freeze({ agotada: false, desde: '' });

function leerPendientes(v: unknown): PublicacionPendiente[] | null {
  if (!Array.isArray(v)) return null;
  return (v as unknown[]).flatMap((p) => (esObjetoJson(p) && isBundleKey(p.clave)
    ? [{ clave: p.clave, desde: typeof p.desde === 'string' ? p.desde : '', por: typeof p.por === 'string' ? p.por : '' }]
    : []));
}

/** Argumentos que viajan: sin funciones (avisos de progreso) y sin `undefined` al final. */
function argumentos(args: readonly unknown[]): unknown[] {
  const lista = args.map((a) => (typeof a === 'function' ? undefined : a));
  while (lista.length && lista[lista.length - 1] === undefined) lista.pop();
  return lista;
}

function sinRed(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function crearAdminDataRest(cliente: ClientePanel, sesion: SesionAdmin): { datos: AdminData; lecturas: LecturasPanel } {
  let pendientes: PublicacionPendiente[] = [];
  let leidos = 0;
  /** Número de petición: la respuesta de una más antigua no pisa lo que dijo una más nueva. */
  let ultima = 0;
  let aplicada = 0;
  const oyentes = new Set<(claves: BundleKey[]) => void>();
  const claves = () => pendientes.map((p) => p.clave);

  function fijarPendientes(lista: PublicacionPendiente[]): void {
    if (JSON.stringify(lista) === JSON.stringify(pendientes)) return;
    pendientes = lista;
    for (const o of oyentes) o(claves());
  }

  // Otra cuenta (o ninguna): lo pendiente se vuelve a preguntar con sus permisos.
  let cuenta = '';
  sesion.suscribir((e) => {
    const uid = e.tipo === 'activo' ? e.perfil.uid : '';
    if (uid === cuenta) return;
    cuenta = uid;
    leidos = 0;
    aplicada = ultima;
    fijarPendientes([]);
  });

  async function operar(metodo: OperacionAdmin | OperacionLecturas, args: readonly unknown[]): Promise<unknown> {
    const escribe = ESCRITURA.test(metodo);
    // Sin red no sale nada: se puede asegurar que no se guardó. Con red, una respuesta perdida es ambigua.
    if (sinRed()) throw new ErrorDatos('sin-conexion', MENSAJES.sinConexion);
    const numero = ++ultima;
    const r = await cliente.pedir('POST', `operaciones/${metodo}`, {
      cuerpo: { args: argumentos(args) },
      ...(escribe ? { sinRespuesta: metodo === 'crearUsuario' ? MENSAJES_ALTA.interno : MENSAJES.sinRespuesta } : {})
    });
    if (!esObjetoJson(r) || !('resultado' in r)) throw new ErrorDatos('interno', MENSAJES.interno);
    const lista = leerPendientes(r.pendientes);
    if (lista && numero > aplicada) {
      aplicada = numero;
      leidos = Date.now();
      fijarPendientes(lista);
    }
    return r.resultado;
  }

  /** Un método por cada operación de la lista cerrada; el tipo lo garantiza la propia lista. */
  const metodos = <M extends OperacionAdmin | OperacionLecturas>(lista: readonly M[]) =>
    Object.fromEntries(lista.map((m) => [m, (...args: unknown[]) => operar(m, args)])) as Record<M, (...args: unknown[]) => Promise<unknown>>;

  // Publicar sin claves no escribe nada: la respuesta trae las marcas vigentes.
  const releer = async (): Promise<void> => {
    if (!sesion.perfil()) return;
    leidos = Date.now();
    await operar('publicar', [[]]).catch(() => undefined);
  };
  const alVolver = (): void => { if (Date.now() - leidos >= RELEER_PENDIENTES_MS) void releer(); };

  const remotos = metodos(OPERACIONES_ADMIN) as unknown as Pick<AdminData, OperacionAdmin>;
  const locales: Pick<AdminData, OperacionLocal> = {
    motor: 'rest',
    altaUsuariosDisponible: () => true,
    pendientes: claves,
    publicacionesPendientes: () => pendientes,
    alCambiarPendientes(oyente) {
      oyentes.add(oyente);
      if (oyentes.size === 1) {
        void releer();
        if (typeof window !== 'undefined') window.addEventListener('focus', alVolver);
      }
      return () => {
        oyentes.delete(oyente);
        if (!oyentes.size && typeof window !== 'undefined') window.removeEventListener('focus', alVolver);
      };
    },
    actualizarPendientes: releer,
    estadoCuota: () => SIN_CUOTA,
    alCambiarCuota: () => () => undefined
  };

  const lecturas = metodos(OPERACIONES_LECTURAS) as unknown as LecturasPanel;
  return {
    datos: {
      ...remotos,
      ...locales,
      async actualizarUsuario(uid, cambios, version) {
        const r = await remotos.actualizarUsuario(uid, cambios, version);
        // Cambió su propia cuenta: el menú y el nombre salen del perfil de la sesión.
        if (uid === sesion.perfil()?.uid) await sesion.recargarPerfil().catch(() => undefined);
        return r;
      }
    },
    lecturas: {
      ...lecturas,
      paquetes: (pedidas) => lecturas.paquetes(pedidas).catch(() => ({ datos: {}, conError: [...pedidas] }))
    }
  };
}
