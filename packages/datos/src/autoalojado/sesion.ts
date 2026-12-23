// Sesión del panel contra su servidor (`/api/admin/sesion` y `/api/admin/contrasena`). La cookie la pone
// y la borra el servidor; aquí solo se recuerda quién entró y desde cuándo.
import { ErrorDatos, MENSAJES } from '../admin/errores';
import type { PerfilOperador } from '../admin/permisos';
import { MENSAJES_SESION, type EstadoSesion, type SesionAdmin, type SesionServidor } from '../admin/sesion';
import { normalizarCorreo, problemaContrasena } from '../admin/validacion';
import { esObjetoJson, type ClientePanel } from './http';

/**
 * Marca (localStorage) de que la persona cerró la sesión sin conexión con el servidor: la cookie sigue
 * puesta y ningún script puede borrarla, así que el cierre se repite antes de volver a abrir el panel.
 */
const CLAVE_CIERRE_PENDIENTE = 'pia_admin_cierre_pendiente';

type Almacen = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** La sesión abierta y la diferencia entre el reloj del servidor y el de este equipo. */
interface Abierta { datos: SesionServidor; desfase: number }

function esPerfil(v: unknown): v is PerfilOperador {
  return esObjetoJson(v) && typeof v.uid === 'string' && v.uid !== '' && typeof v.email === 'string' && typeof v.nombre === 'string'
    && (v.rol === 'admin' || v.rol === 'data_operator') && (v.estado === 'active' || v.estado === 'inactive') && Array.isArray(v.modulos);
}

/** La sesión de una respuesta `{"sesion": …}`; null si el servidor dice que no hay. */
function leerSesion(respuesta: unknown): Abierta | null {
  const s = esObjetoJson(respuesta) ? respuesta.sesion : undefined;
  if (s === null) return null;
  if (!esObjetoJson(s) || !esPerfil(s.perfil) || typeof s.correo !== 'string') throw new ErrorDatos('interno', MENSAJES_SESION.perfil);
  const datos = s as unknown as SesionServidor;
  const desfase = Date.parse(datos.ahora) - Date.now();
  if ([desfase, Date.parse(datos.inicio), Date.parse(datos.autenticada)].some(Number.isNaN)) {
    throw new ErrorDatos('interno', MENSAJES_SESION.perfil);
  }
  return { datos, desfase };
}

function almacenDelNavegador(): Almacen | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function crearSesionRest(cliente: ClientePanel, opciones: { almacen?: Almacen | null } = {}): SesionAdmin {
  const almacen = opciones.almacen === undefined ? almacenDelNavegador() : opciones.almacen;
  let estado: EstadoSesion = { tipo: 'cargando' };
  let abierta: Abierta | null = null;
  let correoDisponible: boolean | null = null;
  const oyentes = new Set<(e: EstadoSesion) => void>();

  const pedir = (metodo: 'GET' | 'POST' | 'DELETE', ruta: string, cuerpo?: unknown) =>
    cliente.pedir(metodo, ruta, { cuerpo, sinRespuesta: MENSAJES_SESION.red });

  function fijar(e: EstadoSesion): void {
    estado = e;
    for (const o of oyentes) o(e);
  }
  function abrir(a: Abierta): void {
    abierta = a;
    fijar({ tipo: 'activo', perfil: a.datos.perfil });
  }
  function anonimo(motivo: string | null): void {
    abierta = null;
    fijar({ tipo: 'anonimo', motivo });
  }

  function marcarCierre(pendiente: boolean): void {
    try {
      if (pendiente) almacen?.setItem(CLAVE_CIERRE_PENDIENTE, '1');
      else almacen?.removeItem(CLAVE_CIERRE_PENDIENTE);
    } catch { /* sin almacenamiento: la sesión vence sola a los 30 minutos sin uso */ }
  }
  function cierrePendiente(): boolean {
    try {
      return almacen?.getItem(CLAVE_CIERRE_PENDIENTE) === '1';
    } catch {
      return false;
    }
  }

  /** Vuelve a preguntar quién tiene la sesión de este navegador. */
  async function recargar(): Promise<void> {
    const habia = abierta !== null;
    const r = await pedir('GET', 'sesion');
    correoDisponible = esObjetoJson(r) && r.correoDisponible === true;
    const s = leerSesion(r);
    if (s) abrir(s);
    else anonimo(habia ? MENSAJES.sesion : null);
  }

  cliente.vincular({
    cuenta: () => abierta?.datos.perfil.uid ?? '',
    perdida: anonimo
  });

  void (async () => {
    try {
      if (cierrePendiente()) {
        await pedir('DELETE', 'sesion', { causa: 'manual' });
        marcarCierre(false);
      }
      await recargar();
    } catch (err) {
      // Si entre tanto la persona ya ingresó, esa sesión manda.
      if (!abierta) anonimo(err instanceof ErrorDatos ? err.message : MENSAJES_SESION.perfil);
    }
  })();

  /** Lo que devuelve una petición que renueva la sesión abierta. */
  async function renovar(ruta: string, cuerpo: unknown): Promise<void> {
    const s = leerSesion(await pedir('POST', ruta, cuerpo));
    if (!s) throw new ErrorDatos('sesion', MENSAJES.sesion);
    abrir(s);
  }

  const milisDesde = (fecha: string, desfase: number) => Math.max(0, Date.now() + desfase - Date.parse(fecha));

  return {
    estado: () => estado,
    suscribir(oyente) {
      oyentes.add(oyente);
      return () => { oyentes.delete(oyente); };
    },
    async iniciar(correo, contrasena) {
      const limpio = normalizarCorreo(correo);
      if (!limpio || !contrasena) throw new ErrorDatos('sesion', MENSAJES_SESION.credenciales);
      await renovar('sesion', { correo: limpio, contrasena });
      marcarCierre(false);
    },
    async cerrar(motivo, causa = 'manual') {
      if (!abierta) return;
      let aviso = motivo ?? null;
      try {
        await pedir('DELETE', 'sesion', { causa, ...(motivo ? { motivo } : {}) });
      } catch (err) {
        // Un 401 dice que el servidor ya no la tenía; con cualquier otro error la cookie sigue puesta.
        if (!(err instanceof ErrorDatos && err.codigo === 'sesion')) {
          marcarCierre(true);
          aviso = MENSAJES_SESION.cierreSinConfirmar;
        }
      }
      anonimo(aviso);
    },
    async registrarActividad() {
      // Sin conexión no pasa nada: se repite en la siguiente ocasión. Un 401 ya cerró la sesión aquí.
      await pedir('POST', 'sesion/actividad').catch(() => undefined);
    },
    async reautenticar(contrasena) {
      if (!contrasena) throw new ErrorDatos('validacion', 'Escriba su contraseña.', { contrasena: 'Escriba su contraseña.' });
      await renovar('sesion/reautenticar', { contrasena });
    },
    autenticadoHace: () => (abierta ? milisDesde(abierta.datos.autenticada, abierta.desfase) : null),
    abiertaHace: () => (abierta ? milisDesde(abierta.datos.inicio, abierta.desfase) : null),
    correoDisponible: () => correoDisponible,
    async restablecer(correo) {
      const limpio = normalizarCorreo(correo);
      if (!limpio) throw new ErrorDatos('validacion', 'Escriba un correo válido.', { email: 'Escriba un correo válido.' });
      await pedir('POST', 'contrasena/restablecer', { correo: limpio });
    },
    async cambiarContrasena(actual, nueva) {
      const problema = problemaContrasena(nueva, { correo: abierta?.datos.correo ?? '' });
      if (problema) throw new ErrorDatos('validacion', problema, { nueva: problema });
      if (nueva === actual) throw new ErrorDatos('validacion', 'La nueva contraseña debe ser distinta de la actual.', { nueva: 'Debe ser distinta de la actual.' });
      await renovar('contrasena', { actual, nueva });
    },
    async definirContrasena(token, nueva) {
      const problema = problemaContrasena(nueva);
      if (problema) throw new ErrorDatos('validacion', problema, { nueva: problema });
      await pedir('POST', 'contrasena/definir', { token, nueva });
    },
    recargarPerfil: recargar,
    perfil: () => abierta?.datos.perfil ?? null,
    correoCuenta: () => abierta?.datos.correo ?? ''
  };
}
