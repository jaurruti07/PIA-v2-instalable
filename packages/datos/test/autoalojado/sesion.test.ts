// Sesión del panel contra el servidor: carga, ingreso, cierre (también sin red), confirmación de la
// contraseña, reloj del servidor y enlaces de contraseña.
import { describe, expect, it } from 'vitest';
import { MENSAJES } from '../../src/admin/errores';
import { MENSAJES_SESION } from '../../src/admin/sesion';
import { crearClientePanel, crearSesionRest } from '../../src/autoalojado';
import { error, esperar, json, perfil, servidorSimulado, sesionAbierta, vacia, type Respuesta } from './servidor-simulado';

const SESION = '/api/admin/sesion';
const SIN_SESION = { sesion: null, correoDisponible: true };

function memoria(inicial: Record<string, string> = {}) {
  const m = new Map(Object.entries(inicial));
  return { m, almacen: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } } };
}

async function abrir(rutas: Record<string, Respuesta | Respuesta[]>, guardado: Record<string, string> = {}) {
  const s = servidorSimulado(rutas);
  const local = memoria(guardado);
  const cliente = crearClientePanel({ fetch: s.fetch });
  const sesion = crearSesionRest(cliente, { almacen: local.almacen });
  const inicial = sesion.estado().tipo;
  await esperar(); await esperar();
  return { s, sesion, cliente, inicial, guardado: local.m };
}

describe('al abrir el panel', () => {
  it('pregunta quién está: sin sesión, pantalla de ingreso sin motivo', async () => {
    const { sesion, inicial } = await abrir({ [`GET ${SESION}`]: json(SIN_SESION) });
    expect(inicial).toBe('cargando');
    expect(sesion.estado()).toEqual({ tipo: 'anonimo', motivo: null });
    expect(sesion.correoDisponible()).toBe(true);
    expect(sesion.autenticadoHace()).toBeNull();
    expect(sesion.abiertaHace()).toBeNull();
  });

  it('con la cookie de una sesión abierta entra directo', async () => {
    const { sesion } = await abrir({ [`GET ${SESION}`]: json(sesionAbierta()) });
    expect(sesion.estado()).toEqual({ tipo: 'activo', perfil: perfil() });
    expect(sesion.correoCuenta()).toBe('ana@cnc.test');
    expect(sesion.correoDisponible()).toBe(false);
  });

  it('sin red o con una respuesta sin la forma, lo dice', async () => {
    const { sesion } = await abrir({ [`GET ${SESION}`]: new TypeError('red') });
    expect(sesion.estado()).toEqual({ tipo: 'anonimo', motivo: MENSAJES_SESION.red });
    expect(sesion.correoDisponible()).toBeNull();
    expect((await abrir({ [`GET ${SESION}`]: json({ sesion: { perfil: {} } }) })).sesion.estado()).toEqual({ tipo: 'anonimo', motivo: MENSAJES_SESION.perfil });
  });

  it('mide el tiempo con el reloj del servidor, no con el del equipo', async () => {
    const { sesion } = await abrir({ [`GET ${SESION}`]: json(sesionAbierta({ inicioMs: 3_600_000, autenticadaMs: 60_000, desfase: -5 * 86_400_000 })) });
    expect(sesion.abiertaHace()).toBeGreaterThanOrEqual(3_600_000);
    expect(sesion.abiertaHace()).toBeLessThan(3_605_000);
    expect(sesion.autenticadoHace()).toBeGreaterThanOrEqual(60_000);
    expect(sesion.autenticadoHace()).toBeLessThan(65_000);
  });
});

describe('ingresar y salir', () => {
  it('ingresa con el correo normalizado y avisa a las pantallas', async () => {
    const { s, sesion } = await abrir({ [`GET ${SESION}`]: json(SIN_SESION), [`POST ${SESION}`]: json(sesionAbierta()) });
    const vistos: string[] = [];
    sesion.suscribir((e) => vistos.push(e.tipo));
    await sesion.iniciar('  Ana@CNC.test ', 'clave');
    expect(s.ultimo().cuerpo).toEqual({ correo: 'ana@cnc.test', contrasena: 'clave' });
    expect(vistos).toEqual(['activo']);
  });

  it('credenciales incorrectas: el mensaje del servidor, sin tocar el estado', async () => {
    const { sesion } = await abrir({ [`GET ${SESION}`]: json(SIN_SESION), [`POST ${SESION}`]: error(401, 'sesion', MENSAJES_SESION.credenciales) });
    await expect(sesion.iniciar('ana@cnc.test', 'x')).rejects.toMatchObject({ message: MENSAJES_SESION.credenciales });
    expect(sesion.estado()).toEqual({ tipo: 'anonimo', motivo: null });
    await expect(sesion.iniciar('no es correo', 'x')).rejects.toMatchObject({ message: MENSAJES_SESION.credenciales });
  });

  it('cierra con la causa y el motivo', async () => {
    const { s, sesion, guardado } = await abrir({ [`GET ${SESION}`]: json(sesionAbierta()), [`DELETE ${SESION}`]: vacia() });
    await sesion.cerrar('Por inactividad.', 'inactividad');
    expect(s.ultimo()).toMatchObject({ metodo: 'DELETE', cuerpo: { causa: 'inactividad', motivo: 'Por inactividad.' } });
    expect(sesion.estado()).toEqual({ tipo: 'anonimo', motivo: 'Por inactividad.' });
    expect(guardado.size).toBe(0);
  });

  it('sin red al cerrar: sale de la pantalla, lo dice, y repite el cierre antes de volver a abrir', async () => {
    const a = await abrir({ [`GET ${SESION}`]: json(sesionAbierta()), [`DELETE ${SESION}`]: new TypeError('red') });
    await a.sesion.cerrar();
    expect(a.sesion.estado()).toEqual({ tipo: 'anonimo', motivo: MENSAJES_SESION.cierreSinConfirmar });
    const b = await abrir({ [`DELETE ${SESION}`]: vacia(), [`GET ${SESION}`]: json(SIN_SESION) }, Object.fromEntries(a.guardado));
    expect(b.s.pedidos.map((p) => p.metodo)).toEqual(['DELETE', 'GET']);
    expect(b.guardado.size).toBe(0);
    // Si tampoco ahora hay red, no se entra con la cookie que quedó.
    const c = await abrir({ [`DELETE ${SESION}`]: new TypeError('red'), [`GET ${SESION}`]: json(sesionAbierta()) }, Object.fromEntries(a.guardado));
    expect(c.sesion.estado()).toEqual({ tipo: 'anonimo', motivo: MENSAJES_SESION.red });
    expect(c.guardado.size).toBe(1);
  });

  it('cerrada en otra pestaña: la siguiente petición lo nota y muestra el mensaje del servidor', async () => {
    const { s, sesion, cliente } = await abrir({ [`GET ${SESION}`]: json(sesionAbierta()) });
    s.poner('POST /api/admin/operaciones/resumen', error(401, 'sesion', MENSAJES.sesion));
    await expect(cliente.pedir('POST', 'operaciones/resumen')).rejects.toMatchObject({ codigo: 'sesion' });
    expect(sesion.estado()).toEqual({ tipo: 'anonimo', motivo: MENSAJES.sesion });
    expect(sesion.perfil()).toBeNull();
  });

  it('el aviso de actividad no molesta sin red', async () => {
    const { s, sesion } = await abrir({ [`GET ${SESION}`]: json(sesionAbierta()), [`POST ${SESION}/actividad`]: [vacia(), new TypeError('red')] });
    await sesion.registrarActividad();
    await sesion.registrarActividad();
    expect(s.pedidos.filter((p) => p.url.endsWith('/actividad'))).toHaveLength(2);
    expect(sesion.estado().tipo).toBe('activo');
  });
});

describe('contraseñas', () => {
  it('confirmar la contraseña renueva la hora; si es incorrecta la sesión sigue abierta', async () => {
    const { sesion } = await abrir({
      [`GET ${SESION}`]: json(sesionAbierta({ autenticadaMs: 600_000 })),
      [`POST ${SESION}/reautenticar`]: [error(422, 'validacion', MENSAJES_SESION.confirmacionIncorrecta, { contrasena: 'x' }), json(sesionAbierta())]
    });
    await expect(sesion.reautenticar('mal')).rejects.toMatchObject({ codigo: 'validacion', message: MENSAJES_SESION.confirmacionIncorrecta });
    expect(sesion.estado().tipo).toBe('activo');
    expect(sesion.autenticadoHace()).toBeGreaterThanOrEqual(600_000);
    await sesion.reautenticar('bien');
    expect(sesion.autenticadoHace()).toBeLessThan(5000);
  });

  it('cambiar la propia: comprueba la política antes de pedir', async () => {
    const { s, sesion } = await abrir({ [`GET ${SESION}`]: json(sesionAbierta()), 'POST /api/admin/contrasena': json(sesionAbierta()) });
    const n = s.pedidos.length;
    await expect(sesion.cambiarContrasena('a', 'corta')).rejects.toMatchObject({ codigo: 'validacion' });
    await expect(sesion.cambiarContrasena('Caballo-Verde-73!', 'Caballo-Verde-73!')).rejects.toMatchObject({ campos: { nueva: 'Debe ser distinta de la actual.' } });
    expect(s.pedidos).toHaveLength(n);
    await sesion.cambiarContrasena('anterior', 'Caballo-Verde-73!');
    expect(s.ultimo().cuerpo).toEqual({ actual: 'anterior', nueva: 'Caballo-Verde-73!' });
  });

  it('definirla con el enlace y pedir el restablecimiento, sin sesión', async () => {
    const { s, sesion } = await abrir({
      [`GET ${SESION}`]: json(SIN_SESION), 'POST /api/admin/contrasena/restablecer': vacia(),
      'POST /api/admin/contrasena/definir': [error(404, 'no-encontrado', MENSAJES_SESION.enlace), vacia()]
    });
    await sesion.restablecer(' Ana@cnc.test');
    expect(s.ultimo().cuerpo).toEqual({ correo: 'ana@cnc.test' });
    await expect(sesion.definirContrasena('t', 'corta')).rejects.toMatchObject({ codigo: 'validacion' });
    await expect(sesion.definirContrasena('t', 'Caballo-Verde-73!')).rejects.toMatchObject({ codigo: 'no-encontrado', message: MENSAJES_SESION.enlace });
    await sesion.definirContrasena('t', 'Caballo-Verde-73!');
    expect(s.ultimo().cuerpo).toEqual({ token: 't', nueva: 'Caballo-Verde-73!' });
    expect(sesion.estado().tipo).toBe('anonimo');
  });
});
