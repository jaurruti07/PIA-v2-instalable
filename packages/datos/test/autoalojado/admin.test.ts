// AdminData del navegador: qué viaja en cada operación, los avisos de publicación pendiente y los errores.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MENSAJES } from '../../src/admin/errores';
import { MENSAJES_ALTA } from '../../src/admin/mensajes-alta';
import { OPERACIONES_ADMIN, OPERACIONES_LECTURAS } from '../../src/admin/operaciones';
import { crearAdminDataRest, crearClientePanel, crearSesionRest } from '../../src/autoalojado';
import { error, esperar, json, perfil, servidorSimulado, sesionAbierta, vacia, type Respuesta } from './servidor-simulado';

const op = (m: string) => `POST /api/admin/operaciones/${m}`;
const bien = (resultado: unknown, pendientes: unknown = []) => json({ resultado, pendientes });
const marca = (clave: string) => ({ clave, desde: '2026-12-22T10:00:00.000Z', por: 'Luis' });

async function abrir(rutas: Record<string, Respuesta | Respuesta[]>) {
  const s = servidorSimulado({ 'GET /api/admin/sesion': json(sesionAbierta()), 'DELETE /api/admin/sesion': vacia(), [op('publicar')]: bien({}), ...rutas });
  const cliente = crearClientePanel({ fetch: s.fetch });
  const sesion = crearSesionRest(cliente, { almacen: null });
  const panel = crearAdminDataRest(cliente, sesion);
  await esperar(); await esperar();
  return { s, sesion, ...panel };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('operaciones', () => {
  it('hay un método por cada operación de las listas cerradas', async () => {
    const { datos, lecturas } = await abrir({});
    for (const m of OPERACIONES_ADMIN) expect(typeof datos[m], m).toBe('function');
    for (const m of OPERACIONES_LECTURAS) expect(typeof lecturas[m], m).toBe('function');
  });

  it('manda los argumentos en orden, sin funciones ni «undefined» al final, y devuelve el resultado', async () => {
    const { s, datos } = await abrir({ [op('aplicarCambiosTextos')]: bien({ guardados: 2 }), [op('obtenerVehiculo')]: bien(null) });
    const cambios = [{ clave: 'a' }];
    expect(await datos.aplicarCambiosTextos(cambios as never, 'Importación', () => undefined)).toEqual({ guardados: 2 });
    expect(s.ultimo().cuerpo).toEqual({ args: [cambios, 'Importación'] });
    expect(await datos.obtenerVehiculo('veh_O-1')).toBeNull();
  });

  it('una respuesta sin «resultado» es un error, no un dato vacío', async () => {
    const { datos } = await abrir({ [op('resumen')]: json({}) });
    await expect(datos.resumen()).rejects.toMatchObject({ codigo: 'interno' });
  });

  it('respuesta perdida: al leer se dice que no hay conexión; al guardar, que no se sabe si se guardó', async () => {
    const red = new TypeError('Failed to fetch');
    const { datos } = await abrir({ [op('listarTableros')]: red, [op('eliminarVehiculo')]: red, [op('crearUsuario')]: red });
    await expect(datos.listarTableros()).rejects.toMatchObject({ message: MENSAJES.sinConexion });
    await expect(datos.eliminarVehiculo('v', 't')).rejects.toMatchObject({ message: MENSAJES.sinRespuesta });
    await expect(datos.crearUsuario({} as never)).rejects.toMatchObject({ message: MENSAJES_ALTA.interno });
  });

  it('sin red ni siquiera sale la petición: se asegura que no se guardó', async () => {
    const { s, datos } = await abrir({ [op('eliminarVehiculo')]: bien(null) });
    vi.stubGlobal('navigator', { onLine: false });
    const n = s.pedidos.length;
    await expect(datos.eliminarVehiculo('v', 't')).rejects.toMatchObject({ codigo: 'sin-conexion', message: MENSAJES.sinConexion });
    expect(s.pedidos).toHaveLength(n);
  });

  it('un 401 en cualquier operación cierra la sesión', async () => {
    const { sesion, datos } = await abrir({ [op('resumen')]: error(401, 'sesion', MENSAJES.sesion) });
    await expect(datos.resumen()).rejects.toMatchObject({ codigo: 'sesion' });
    expect(sesion.estado()).toEqual({ tipo: 'anonimo', motivo: MENSAJES.sesion });
  });

  it('cambiar la propia cuenta vuelve a leer el perfil de la sesión; otra cuenta, no', async () => {
    const { s, sesion, datos } = await abrir({ [op('actualizarUsuario')]: bien({}) });
    const lecturas = () => s.pedidos.filter((p) => p.metodo === 'GET').length;
    const n = lecturas();
    await datos.actualizarUsuario('otra', {}, 'v');
    expect(lecturas()).toBe(n);
    s.poner('GET /api/admin/sesion', json(sesionAbierta({ perfil: perfil({ nombre: 'Ana María' }) })));
    await datos.actualizarUsuario('uidAna', {}, 'v');
    expect(sesion.perfil()?.nombre).toBe('Ana María');
  });

  it('los paquetes publicados nunca lanzan: los que no llegaron quedan con error', async () => {
    const { lecturas } = await abrir({ [op('paquetes')]: new TypeError('red') });
    expect(await lecturas.paquetes(['portal', 'canales'])).toEqual({ datos: {}, conError: ['portal', 'canales'] });
  });
});

describe('publicaciones pendientes', () => {
  it('llegan con cada respuesta, se avisan solo si cambian y se descartan claves desconocidas', async () => {
    const { datos } = await abrir({ [op('listarTableros')]: [bien([], [marca('tableros'), marca('inventada')]), bien([], [marca('tableros')]), bien([], [])] });
    const avisos: string[][] = [];
    datos.alCambiarPendientes((c) => avisos.push(c));
    await esperar();
    await datos.listarTableros();
    expect(datos.pendientes()).toEqual(['tableros']);
    expect(datos.publicacionesPendientes()).toEqual([marca('tableros')]);
    await datos.listarTableros();
    await datos.listarTableros();
    expect(avisos).toEqual([['tableros'], []]);
  });

  it('actualizarPendientes pregunta sin publicar nada', async () => {
    const { s, datos } = await abrir({ [op('publicar')]: bien({}, [marca('canales')]) });
    await datos.actualizarPendientes();
    expect(s.ultimo().cuerpo).toEqual({ args: [[]] });
    expect(datos.pendientes()).toEqual(['canales']);
  });

  it('una respuesta lenta no pisa el estado más nuevo', async () => {
    let soltar: (r: Response) => void = () => undefined;
    const lenta = new Promise<Response>((r) => { soltar = r; });
    const { datos } = await abrir({ [op('listarTableros')]: () => lenta, [op('listarCanales')]: bien([], []) });
    const primera = datos.listarTableros();
    await datos.listarCanales();
    soltar(bien([], [marca('tableros')]));
    await primera;
    expect(datos.pendientes()).toEqual([]);
  });

  it('al cerrar la sesión se olvidan', async () => {
    const { sesion, datos } = await abrir({ [op('publicar')]: bien({}, [marca('canales')]) });
    await datos.actualizarPendientes();
    await sesion.cerrar();
    expect(datos.pendientes()).toEqual([]);
  });
});
