// Peticiones del panel a su propio servidor (`/api/admin/…`, docs/arquitectura-autoalojada.md §5).
//
// - Mismo origen: no hay dirección que configurar. La sesión va en una cookie HttpOnly.
// - Toda petición lleva `X-PIA-Panel: 1` y JSON (protección contra peticiones de otros sitios), y con
//   sesión abierta `X-PIA-Cuenta` = la cuenta que muestra esta pestaña: la cookie es del navegador, así
//   que si en otra pestaña entró otra cuenta el servidor responde 401 en vez de actuar con ella.
// - Un 401 cierra la sesión en la interfaz con el mensaje del servidor.
// - Todo error sale como ErrorDatos con un mensaje listo para mostrar.
import { CODIGOS_ERROR, ErrorDatos, MENSAJES, type CodigoError } from '../admin/errores';

export type Buscar = (url: string, init: RequestInit) => Promise<Response>;

const TIEMPO_MAXIMO_MS = 120_000;

/** Lo que la sesión aporta a cada petición (crearSesionRest lo conecta). */
interface VinculoSesion {
  /** uid de la cuenta abierta en esta pestaña ('' sin sesión). */
  cuenta(): string;
  /** El servidor dijo que esa sesión ya no vale. */
  perdida(mensaje: string): void;
}

interface OpcionesPeticion {
  cuerpo?: unknown;
  senal?: AbortSignal | undefined;
  /** Mensaje si no hay respuesta (por omisión, MENSAJES.sinConexion). */
  sinRespuesta?: string;
}

export interface ClientePanel {
  /** Petición a `/api/admin/{ruta}`; devuelve el JSON de la respuesta (null si no trae cuerpo). */
  pedir(metodo: 'GET' | 'POST' | 'DELETE', ruta: string, opciones?: OpcionesPeticion): Promise<unknown>;
  vincular(v: VinculoSesion): void;
}

export function esObjetoJson(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Código para una respuesta de error sin el cuerpo del contrato (un intermediario, un servidor caído). */
function codigoDeEstado(estado: number): CodigoError {
  if (estado === 401) return 'sesion';
  if (estado === 403) return 'permiso';
  if (estado === 404) return 'no-encontrado';
  if (estado === 429) return 'limite';
  if (estado === 502 || estado === 503 || estado === 504) return 'sin-conexion';
  return 'interno';
}

const MENSAJE_DE_CODIGO: Readonly<Partial<Record<CodigoError, string>>> = Object.freeze({
  sesion: MENSAJES.sesion,
  permiso: MENSAJES.permiso,
  'no-encontrado': MENSAJES.noEncontrado,
  limite: MENSAJES.limite
});

/** ErrorDatos de una respuesta con estado de error. */
function errorDeRespuesta(estado: number, datos: unknown, sinRespuesta: string): ErrorDatos {
  const e = esObjetoJson(datos) && esObjetoJson(datos.error) ? datos.error : null;
  if (e && (CODIGOS_ERROR as readonly unknown[]).includes(e.codigo) && typeof e.mensaje === 'string' && e.mensaje) {
    const campos = esObjetoJson(e.campos)
      ? Object.fromEntries(Object.entries(e.campos).filter((c): c is [string, string] => typeof c[1] === 'string'))
      : {};
    return new ErrorDatos(e.codigo as CodigoError, e.mensaje, campos);
  }
  const codigo = codigoDeEstado(estado);
  return new ErrorDatos(codigo, codigo === 'sin-conexion' ? sinRespuesta : (MENSAJE_DE_CODIGO[codigo] ?? MENSAJES.interno));
}

/** Une la señal de quien llama con el tiempo máximo. */
function senalDe(senal: AbortSignal | undefined): AbortSignal {
  const limite = AbortSignal.timeout(TIEMPO_MAXIMO_MS);
  return senal ? AbortSignal.any([senal, limite]) : limite;
}

export function crearClientePanel(opciones: { fetch?: Buscar } = {}): ClientePanel {
  const buscar: Buscar = opciones.fetch ?? ((url, init) => fetch(url, init));
  let vinculo: VinculoSesion | null = null;

  return {
    vincular(v) { vinculo = v; },

    async pedir(metodo, ruta, { cuerpo, senal, sinRespuesta = MENSAJES.sinConexion } = {}) {
      const cuenta = vinculo?.cuenta() ?? '';
      let estado: number;
      let bien: boolean;
      let texto: string;
      try {
        const r = await buscar(`/api/admin/${ruta}`, {
          method: metodo,
          headers: { 'Content-Type': 'application/json', 'X-PIA-Panel': '1', ...(cuenta ? { 'X-PIA-Cuenta': cuenta } : {}) },
          ...(metodo === 'GET' ? {} : { body: JSON.stringify(cuerpo ?? {}) }),
          credentials: 'same-origin',
          cache: 'no-store',
          redirect: 'error',
          signal: senalDe(senal)
        });
        estado = r.status;
        bien = r.ok;
        texto = await r.text();
      } catch (err) {
        if (senal?.aborted) throw err;
        throw new ErrorDatos('sin-conexion', sinRespuesta);
      }

      let datos: unknown = null;
      if (texto) {
        try {
          datos = JSON.parse(texto) as unknown;
        } catch {
          // Una respuesta correcta que no es JSON no viene del servidor del panel (p. ej. un portal de red).
          if (bien) throw new ErrorDatos('interno', MENSAJES.interno);
        }
      }
      if (bien) return datos;

      const error = errorDeRespuesta(estado, datos, sinRespuesta);
      // Solo cierra la sesión con la que salió la petición: si entre tanto se volvió a ingresar, no.
      if (estado === 401 && cuenta && vinculo?.cuenta() === cuenta) vinculo.perdida(error.message);
      throw error;
    }
  };
}
