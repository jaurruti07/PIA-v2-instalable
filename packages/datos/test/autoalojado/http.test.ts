// Peticiones del panel a su servidor: cabeceras, errores del contrato y cierre de la sesión con un 401.
import { describe, expect, it } from 'vitest';
import { MENSAJES } from '../../src/admin/errores';
import { crearClientePanel } from '../../src/autoalojado';
import { error, json, servidorSimulado, vacia } from './servidor-simulado';

const RUTA = '/api/admin/x';

function cliente(rutas: Parameters<typeof servidorSimulado>[0]) {
  const s = servidorSimulado(rutas);
  return { s, c: crearClientePanel({ fetch: s.fetch }) };
}

describe('crearClientePanel', () => {
  it('mismo origen, X-PIA-Panel, JSON y la cookie de la sesión; sin caché ni redirecciones', async () => {
    const { s, c } = cliente({ [`POST ${RUTA}`]: json({ bien: true }), [`GET ${RUTA}`]: vacia() });
    expect(await c.pedir('POST', 'x', { cuerpo: { a: 1 } })).toEqual({ bien: true });
    expect(s.ultimo()).toMatchObject({
      url: RUTA, cuerpo: { a: 1 }, cabeceras: { 'X-PIA-Panel': '1', 'Content-Type': 'application/json' },
      init: { credentials: 'same-origin', cache: 'no-store', redirect: 'error' }
    });
    expect(s.ultimo().cabeceras).not.toHaveProperty('X-PIA-Cuenta');
    expect(await c.pedir('GET', 'x')).toBeNull();
    expect(s.ultimo().init.body).toBeUndefined();
  });

  it('un error del contrato llega como ErrorDatos con su código, mensaje y campos (solo textos)', async () => {
    const { c } = cliente({ [`POST ${RUTA}`]: json({ error: { codigo: 'validacion', mensaje: 'Revise los campos.', campos: { placa: 'No es válida.', x: 3 } } }, 422) });
    await expect(c.pedir('POST', 'x')).rejects.toMatchObject({ name: 'ErrorDatos', codigo: 'validacion', message: 'Revise los campos.', campos: { placa: 'No es válida.' } });
  });

  it.each([
    [401, 'sesion', MENSAJES.sesion], [403, 'permiso', MENSAJES.permiso], [404, 'no-encontrado', MENSAJES.noEncontrado],
    [429, 'limite', MENSAJES.limite], [500, 'interno', MENSAJES.interno], [502, 'sin-conexion', MENSAJES.sinConexion]
  ])('un %i sin el cuerpo del contrato (un intermediario): «%s» con mensaje propio, nunca el texto recibido', async (estado, codigo, mensaje) => {
    const { c } = cliente({ [`GET ${RUTA}`]: new Response('<html>nginx/1.2 /ruta/secreta</html>', { status: estado }) });
    await expect(c.pedir('GET', 'x')).rejects.toMatchObject({ codigo, message: mensaje });
  });

  it('un código desconocido no se muestra', async () => {
    const { c } = cliente({ [`GET ${RUTA}`]: error(500, 'inventado', 'texto raro') });
    await expect(c.pedir('GET', 'x')).rejects.toMatchObject({ codigo: 'interno', message: MENSAJES.interno });
  });

  it('una respuesta correcta que no es JSON es un error', async () => {
    const { c } = cliente({ [`GET ${RUTA}`]: new Response('<html>portal de la red</html>', { status: 200 }) });
    await expect(c.pedir('GET', 'x')).rejects.toMatchObject({ codigo: 'interno' });
  });

  it('sin red: «sin-conexion» con el mensaje de quien llama; una cancelación propia no se disfraza', async () => {
    const { c } = cliente({ [`POST ${RUTA}`]: new TypeError('Failed to fetch') });
    await expect(c.pedir('POST', 'x')).rejects.toMatchObject({ codigo: 'sin-conexion', message: MENSAJES.sinConexion });
    await expect(c.pedir('POST', 'x', { sinRespuesta: MENSAJES.sinRespuesta })).rejects.toMatchObject({ message: MENSAJES.sinRespuesta });
    const corte = new AbortController();
    corte.abort();
    await expect(c.pedir('POST', 'x', { senal: corte.signal })).rejects.not.toMatchObject({ name: 'ErrorDatos' });
  });

  it('manda la cuenta abierta y un 401 cierra esa sesión con el mensaje del servidor', async () => {
    const { s, c } = cliente({ [`GET ${RUTA}`]: error(401, 'sesion', 'Su cuenta fue desactivada.') });
    const cierres: string[] = [];
    c.vincular({ cuenta: () => 'uidAna', perdida: (m) => cierres.push(m) });
    await expect(c.pedir('GET', 'x')).rejects.toMatchObject({ codigo: 'sesion' });
    expect(s.ultimo().cabeceras['X-PIA-Cuenta']).toBe('uidAna');
    expect(cierres).toEqual(['Su cuenta fue desactivada.']);
  });

  it('el 401 de una petición vieja no cierra la sesión que se abrió después, ni cuenta sin sesión', async () => {
    let cuenta = 'uidAna';
    const { c } = cliente({ [`GET ${RUTA}`]: () => { cuenta = 'uidLuis'; return error(401, 'sesion', 'x'); } });
    const cierres: string[] = [];
    c.vincular({ cuenta: () => cuenta, perdida: (m) => cierres.push(m) });
    await expect(c.pedir('GET', 'x')).rejects.toMatchObject({ codigo: 'sesion' });
    cuenta = '';
    const { c: c2 } = cliente({ [`GET ${RUTA}`]: error(401, 'sesion', 'Correo o contraseña incorrectos.') });
    c2.vincular({ cuenta: () => cuenta, perdida: (m) => cierres.push(m) });
    await expect(c2.pedir('GET', 'x')).rejects.toMatchObject({ message: 'Correo o contraseña incorrectos.' });
    expect(cierres).toEqual([]);
  });
});
