// Servidor simulado para probar los clientes REST: responde lo que se le programe y guarda lo pedido.
import type { PerfilOperador } from '../../src/admin/permisos';

export interface Pedido {
  url: string;
  metodo: string;
  cabeceras: Record<string, string>;
  cuerpo: unknown;
  init: RequestInit;
}

export type Respuesta = Response | Error | ((p: Pedido) => Response | Promise<Response>);

export const json = (datos: unknown, estado = 200): Response => new Response(JSON.stringify(datos), { status: estado });
export const vacia = (): Response => new Response(null, { status: 204 });
export const error = (estado: number, codigo: string, mensaje: string, campos?: Record<string, string>): Response =>
  json({ error: { codigo, mensaje, ...(campos ? { campos } : {}) } }, estado);

/** `rutas`: «MÉTODO /ruta» → respuesta (o lista, en orden; la última se repite). */
export function servidorSimulado(rutas: Record<string, Respuesta | Respuesta[]>) {
  const pedidos: Pedido[] = [];
  const colas = new Map(Object.entries(rutas).map(([k, r]) => [k, Array.isArray(r) ? [...r] : [r]]));
  const buscar = async (url: string, init: RequestInit): Promise<Response> => {
    const p: Pedido = {
      url, metodo: init.method ?? 'GET', cabeceras: { ...(init.headers as Record<string, string> | undefined) },
      cuerpo: typeof init.body === 'string' ? JSON.parse(init.body) as unknown : undefined, init
    };
    pedidos.push(p);
    const cola = colas.get(`${p.metodo} ${url}`);
    if (!cola?.length) throw new Error(`Petición no prevista: ${p.metodo} ${url}`);
    const r = cola.length > 1 ? cola.shift() as Respuesta : cola[0] as Respuesta;
    if (r instanceof Error) throw r;
    return typeof r === 'function' ? r(p) : r.clone();
  };
  return {
    fetch: buscar,
    pedidos,
    poner(clave: string, r: Respuesta | Respuesta[]) { colas.set(clave, Array.isArray(r) ? [...r] : [r]); },
    ultimo: () => pedidos.at(-1) as Pedido
  };
}

export const perfil = (cambios: Partial<PerfilOperador> = {}): PerfilOperador => ({
  uid: 'uidAna', email: 'ana@cnc.test', nombre: 'Ana', rol: 'admin', estado: 'active', modulos: [], indiceOperador: 1, ...cambios
});

/** Respuesta de `/sesion`: abierta hace `inicioMs` y autenticada hace `autenticadaMs`, con el reloj del servidor. */
export function sesionAbierta(o: { perfil?: PerfilOperador; inicioMs?: number; autenticadaMs?: number; desfase?: number; correo?: boolean } = {}) {
  const ahora = Date.now() + (o.desfase ?? 0);
  const p = o.perfil ?? perfil();
  return {
    sesion: {
      perfil: p, correo: p.email, ahora: new Date(ahora).toISOString(),
      inicio: new Date(ahora - (o.inicioMs ?? 0)).toISOString(), autenticada: new Date(ahora - (o.autenticadaMs ?? 0)).toISOString()
    },
    correoDisponible: o.correo ?? false
  };
}

export const esperar = () => new Promise((r) => setTimeout(r, 0));
