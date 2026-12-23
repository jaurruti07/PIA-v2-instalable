// Ingreso, sesiones, bloqueo, contraseñas y enlaces (docs/arquitectura-autoalojada.md §5 y §6), por HTTP y
// con el reloj adelantado.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { MENSAJES, MENSAJES_SESION, type SesionServidor } from '@pia/datos/admin';
import { borrarVencidos } from '../src/bd/vencidos';
import { FALLOS_PARA_BLOQUEAR, REAUTENTICACION_MS } from '../src/seguridad/sesiones';
import { huellaToken } from '../src/seguridad/tokens';
import { COOKIE, MINUTO, contrasenaNueva, errorDe, prepararEntorno, tokenDeCookie, type Entorno, type Respuesta, type UsuarioPrueba } from './apoyo';

const HORA = 60 * MINUTO;
const sesionDe = (r: Respuesta) => (r.cuerpo as { sesion: SesionServidor | null }).sesion;

let e: Entorno;
before(async () => { e = await prepararEntorno({ conCorreo: true }); });
after(async () => { await e.cerrar(); });

const ingresar = (correo: string, contrasena: string, token?: string) =>
  e.pedirPanel('/api/admin/sesion', { metodo: 'POST', cuerpo: { correo, contrasena }, token });
/** Varios intentos fallidos a la vez, como los haría un programa. */
const fallar = (u: UsuarioPrueba, veces: number) => Promise.all(Array.from({ length: veces }, () => ingresar(u.correo, contrasenaNueva())));
const consultar = (token?: string, cuenta?: string) => e.pedirPanel('/api/admin/sesion', { token, encabezados: { 'x-pia-cuenta': cuenta } });
const cerrar = (token: string, cuerpo: unknown = {}) => e.pedirPanel('/api/admin/sesion', { metodo: 'DELETE', cuerpo, token });
const publicar = (ruta: string, cuerpo: unknown, token?: string) => e.pedirPanel(`/api/admin/${ruta}`, { metodo: 'POST', cuerpo, token });

function rechazada(r: Respuesta, estado: number, codigo: string, mensaje?: string): void {
  assert.equal(r.estado, estado, r.texto);
  assert.equal(errorDe(r).codigo, codigo);
  if (mensaje !== undefined) assert.equal(errorDe(r).mensaje, mensaje);
}

describe('ingreso', () => {
  it('abre la sesión: cookie __Host-, solo la huella en la base y la entrada en la bitácora', async () => {
    const u = await e.usuario({ modulos: ['vehiculos'] });
    const r = await ingresar(`  ${u.correo.toUpperCase()} `, u.contrasena);
    assert.equal(r.estado, 200, r.texto);
    const token = tokenDeCookie(r);
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(r.cookie, `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict`);
    assert.ok(!r.texto.includes(token));

    const s = sesionDe(r);
    assert.equal(s?.perfil.uid, u.uid);
    assert.equal(s.correo, u.correo);
    assert.deepEqual(s.perfil.modulos, ['vehiculos']);
    assert.equal(s.inicio, s.autenticada);

    const { rows } = await e.bd.query<{ token_hash: Buffer; horas: number }>(
      'SELECT token_hash, extract(epoch FROM vence - creada) / 3600 AS horas FROM pia_sesiones WHERE uid = $1', [u.uid]);
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0]?.token_hash, huellaToken(token));
    assert.equal(Number(rows[0]?.horas), 12);

    const [anotada] = (await e.bitacora('INICIO DE SESIÓN')).filter((b) => b.record_id === u.uid);
    assert.equal(anotada?.user_oid, u.uid);
    assert.equal(anotada?.module, 'sesion');
    assert.equal(anotada?.details, 'Ingreso al panel con correo y contraseña (operador).');
  });

  it('responde lo mismo si el correo no existe, la contraseña no es, la cuenta está inactiva, bloqueada o sin contraseña', async () => {
    const normal = await e.usuario();
    const inactiva = await e.usuario({ estado: 'inactive' });
    const bloqueada = await e.usuario();
    const sinContrasena = await e.usuario({ sinContrasena: true });
    await e.bd.query('UPDATE pia_cuentas SET bloqueada_hasta = $2 WHERE uid = $1', [bloqueada.uid, new Date(e.reloj.ahora() + HORA)]);
    const casos: [string, string][] = [
      ['nadie@pruebas.invalid', normal.contrasena], ['no es un correo', normal.contrasena], ['', ''],
      [normal.correo, contrasenaNueva()], [inactiva.correo, inactiva.contrasena], [bloqueada.correo, bloqueada.contrasena],
      [sinContrasena.correo, ''], [sinContrasena.correo, contrasenaNueva()]
    ];
    const respuestas = new Set<string>();
    for (const r of await Promise.all(casos.map(([correo, contrasena]) => ingresar(correo, contrasena)))) {
      rechazada(r, 401, 'sesion', MENSAJES_SESION.credenciales);
      assert.equal(r.cookie, null);
      respuestas.add(r.texto);
    }
    assert.equal(respuestas.size, 1);
  });

  it('tarda parecido exista o no la cuenta', async () => {
    const u = await e.usuario();
    const medir = async (correo: string): Promise<number> => {
      const tiempos: number[] = [];
      for (let i = 0; i < 3; i += 1) {
        const inicio = performance.now();
        await ingresar(correo, contrasenaNueva());
        tiempos.push(performance.now() - inicio);
      }
      return tiempos.sort((a, b) => a - b)[1] ?? 0;
    };
    const [existe, noExiste] = [await medir(u.correo), await medir('nadie@pruebas.invalid')];
    // Sin el cálculo de relleno, la cuenta que no existe respondería en una fracción del tiempo.
    assert.ok(noExiste > existe * 0.5 && noExiste < existe * 2, `existe ${existe} ms, no existe ${noExiste} ms`);
  });

  it('cinco fallos seguidos bloquean 15 minutos, aun con la contraseña correcta, y quedan en la bitácora', async () => {
    const u = await e.usuario();
    for (const r of await fallar(u, FALLOS_PARA_BLOQUEAR)) rechazada(r, 401, 'sesion');
    rechazada(await ingresar(u.correo, u.contrasena), 401, 'sesion', MENSAJES_SESION.credenciales);
    const deLaCuenta = async () => (await e.bitacora('INGRESO FALLIDO')).filter((b) => b.record_id === u.uid);
    const anotados = await deLaCuenta();
    assert.equal(anotados.length, FALLOS_PARA_BLOQUEAR);
    assert.match(String(anotados.at(-1)?.details), /bloqueada 15 minutos/);
    // Con la cuenta bloqueada ya no se llena la bitácora: queda en el registro del servidor.
    await fallar(u, 3);
    assert.equal((await deLaCuenta()).length, FALLOS_PARA_BLOQUEAR);
    assert.equal(e.registro.findLast((l) => l.evento === 'ingreso-fallido')?.resultado, 'ya-bloqueada');

    e.reloj.avanzar(15 * MINUTO + 1000);
    assert.equal((await ingresar(u.correo, u.contrasena)).estado, 200);
  });

  it('un ingreso correcto reinicia la cuenta de fallos', async () => {
    const u = await e.usuario();
    for (let ronda = 0; ronda < 2; ronda += 1) {
      await fallar(u, FALLOS_PARA_BLOQUEAR - 1);
      assert.equal((await ingresar(u.correo, u.contrasena)).estado, 200);
    }
  });

  it('volver a ingresar cambia el identificador y anula el anterior; uno inventado no sirve', async () => {
    const u = await e.usuario();
    const primero = await e.entrar(u);
    const segundo = tokenDeCookie(await ingresar(u.correo, u.contrasena, primero));
    assert.notEqual(segundo, primero);
    assert.equal(sesionDe(await consultar(primero)), null);
    assert.equal(sesionDe(await consultar(segundo))?.perfil.uid, u.uid);
    // Fijación de sesión: el identificador que ya traía el navegador nunca se adopta.
    const plantado = 'A'.repeat(43);
    const r = await ingresar(u.correo, u.contrasena, plantado);
    assert.notEqual(tokenDeCookie(r), plantado);
    assert.equal(sesionDe(await consultar(plantado)), null);
  });

  it('el límite por dirección corta los intentos con el mensaje de demasiados intentos', async () => {
    const otro = await prepararEntornoConLimite(3);
    try {
      const estados: number[] = [];
      let ultima: Respuesta | null = null;
      for (let i = 0; i < 5; i += 1) {
        ultima = await otro.pedirPanel('/api/admin/sesion', { metodo: 'POST', cuerpo: { correo: 'nadie@pruebas.invalid', contrasena: 'x' } });
        estados.push(ultima.estado);
      }
      assert.deepEqual(estados, [401, 401, 401, 429, 429]);
      if (ultima) rechazada(ultima, 429, 'limite', MENSAJES_SESION.intentos);
      assert.ok(Number(ultima?.encabezados.get('retry-after')) > 0);
      assert.equal(otro.registro.filter((l) => l.evento === 'limite').length, 1);
    } finally {
      await otro.cerrar();
      // Las dos comparten base: se vuelve a preparar la de este archivo.
      await e.cerrar();
      e = await prepararEntorno({ conCorreo: true });
    }
  });
});

const prepararEntornoConLimite = (ingresos: number) =>
  prepararEntorno({ config: { limites: { placas: 1000, visitas: 1000, general: 1000, ingresos } } });

describe('vigencia de la sesión', () => {
  it('se cierra a los 30 minutos sin actividad, y cada solicitud los renueva', async () => {
    const t = await e.entrar(await e.usuario());
    for (let i = 0; i < 3; i += 1) {
      e.reloj.avanzar(29 * MINUTO);
      assert.equal((await publicar('sesion/actividad', {}, t)).estado, 204);
    }
    e.reloj.avanzar(29 * MINUTO);
    assert.ok(sesionDe(await consultar(t)));
    // Consultar la sesión no es actividad: el panel la consulta solo.
    e.reloj.avanzar(2 * MINUTO);
    assert.equal(sesionDe(await consultar(t)), null);
    rechazada(await publicar('sesion/actividad', {}, t), 401, 'sesion', MENSAJES.sesion);
    rechazada(await e.operar('resumen', [], t), 401, 'sesion', MENSAJES.sesion);
  });

  it('se cierra a las 12 horas aunque haya actividad', async () => {
    const t = await e.entrar(await e.usuario());
    for (let i = 0; i < 28; i += 1) {
      e.reloj.avanzar(25 * MINUTO);
      assert.equal((await publicar('sesion/actividad', {}, t)).estado, 204);
    }
    e.reloj.avanzar(21 * MINUTO); // 12 h 1 min
    rechazada(await publicar('sesion/actividad', {}, t), 401, 'sesion', MENSAJES.sesion);
  });

  it('cerrar borra la sesión y anota la causa, también si ya había vencido', async () => {
    const u = await e.usuario();
    const casos = [
      { causa: 'manual', accion: 'CIERRE DE SESIÓN', avance: 0 },
      { causa: 'inactividad', accion: 'CIERRE POR INACTIVIDAD', avance: 31 * MINUTO },
      { causa: 'duracion', accion: 'CIERRE POR 12 HORAS', avance: 12 * HORA + MINUTO }
    ];
    for (const { causa, accion, avance } of casos) {
      const t = await e.entrar(u);
      e.reloj.avanzar(avance);
      await borrarVencidos(e.bd);
      // El texto que mande el navegador no llega a la bitácora.
      const r = await cerrar(t, { causa, motivo: 'texto-del-navegador' });
      assert.equal(r.estado, 204);
      assert.equal(tokenDeCookie(r), '');
      assert.match(r.cookie ?? '', /Expires=Thu, 01 Jan 1970/);
      const suyas = (await e.bitacora(accion)).filter((b) => b.record_id === u.uid);
      assert.equal(suyas.length, 1, accion);
      assert.ok(!String(suyas[0]?.details).includes('texto-del-navegador'));
      assert.equal(sesionDe(await consultar(t)), null);
      assert.equal((await cerrar(t, { causa })).estado, 204);
      assert.equal((await e.bitacora(accion)).filter((b) => b.record_id === u.uid).length, 1);
    }
    rechazada(await cerrar(await e.entrar(u), { causa: 'constructor' }), 422, 'validacion');
  });

  it('desactivar o eliminar la cuenta corta el acceso en la solicitud siguiente', async () => {
    const admin = await e.entrar(await e.usuario({ rol: 'admin' }));
    const usuarios = async () => (await e.operar('listarUsuarios', [], admin)).cuerpo as { resultado: { uid: string; nombre: string; version: string }[] };
    for (const accion of ['desactivar', 'eliminar'] as const) {
      const u = await e.usuario({ modulos: ['vehiculos'] });
      const t = await e.entrar(u);
      assert.equal((await e.operar('listarInstituciones', [], t)).estado, 200);
      const ficha = (await usuarios()).resultado.find((x) => x.uid === u.uid);
      assert.ok(ficha);
      const r = accion === 'eliminar'
        ? await e.operar('eliminarUsuario', [u.uid, ficha.version], admin)
        : await e.operar('actualizarUsuario', [u.uid, { nombre: ficha.nombre, rol: 'data_operator', modulos: ['vehiculos'], estado: 'inactive' }, ficha.version], admin);
      assert.equal(r.estado, 200, r.texto);
      const cortada = await e.pedirPanel('/api/admin/operaciones/listarInstituciones', { metodo: 'POST', cuerpo: { args: [] }, token: t, encabezados: { 'x-pia-cuenta': u.uid } });
      rechazada(cortada, 401, 'sesion', MENSAJES_SESION.accesoRetirado);
      rechazada(await ingresar(u.correo, u.contrasena), 401, 'sesion', MENSAJES_SESION.credenciales);
      const quedan = await e.bd.query('SELECT 1 FROM pia_sesiones WHERE uid = $1', [u.uid]);
      assert.equal(quedan.rowCount, 0);
      const cuentas = await e.bd.query('SELECT 1 FROM pia_cuentas WHERE uid = $1', [u.uid]);
      assert.equal(cuentas.rowCount, accion === 'eliminar' ? 0 : 1);
    }
  });

  it('cambiar los módulos surte efecto en la solicitud siguiente, sin volver a ingresar', async () => {
    const u = await e.usuario({ modulos: ['vehiculos'] });
    const t = await e.entrar(u);
    assert.equal((await e.operar('listarInstituciones', [], t)).estado, 200);
    await e.bd.query(`UPDATE pia_users_roles SET modules = '["riesgo"]' WHERE doc_id = $1`, [u.uid]);
    rechazada(await e.operar('listarInstituciones', [], t), 403, 'permiso');
  });

  it('una pestaña que muestra otra cuenta no actúa con la cookie de esta', async () => {
    const [a, b] = [await e.usuario(), await e.usuario()];
    const t = await e.entrar(b);
    rechazada(await consultar(t, a.uid), 401, 'sesion', MENSAJES.sesion);
    assert.equal(sesionDe(await consultar(t, b.uid))?.perfil.uid, b.uid);
  });
});

describe('contraseña reciente para cambiar cuentas', () => {
  const nuevo = { email: 'otra@pruebas.invalid', nombre: 'Otra persona', rol: 'data_operator', modulos: ['vehiculos'], todosLosModulos: false };
  const operaciones: [string, unknown[]][] = [
    ['crearUsuario', [nuevo]], ['actualizarUsuario', ['x', {}, '']], ['eliminarUsuario', ['x', '']], ['enviarRestablecimiento', ['x']]
  ];

  it('pasados 5 minutos la pide; confirmarla cambia el identificador y permite seguir', async () => {
    const u = await e.usuario({ rol: 'admin' });
    const t = await e.entrar(u);
    e.reloj.avanzar(REAUTENTICACION_MS + 1000);
    for (const [metodo, args] of operaciones) rechazada(await e.operar(metodo, args, t), 403, 'reautenticar');
    assert.equal((await e.operar('listarUsuarios', [], t)).estado, 200);

    const mala = await publicar('sesion/reautenticar', { contrasena: contrasenaNueva() }, t);
    rechazada(mala, 422, 'validacion');
    assert.ok(errorDe(mala).campos.contrasena);
    rechazada(await e.operar('eliminarUsuario', ['x', ''], t), 403, 'reautenticar');

    const buena = await publicar('sesion/reautenticar', { contrasena: u.contrasena }, t);
    assert.equal(buena.estado, 200, buena.texto);
    const renovado = tokenDeCookie(buena);
    assert.notEqual(renovado, t);
    assert.ok((sesionDe(buena)?.autenticada ?? '') > (sesionDe(buena)?.inicio ?? ''));
    assert.equal(sesionDe(await consultar(t)), null);
    rechazada(await e.operar('eliminarUsuario', ['no-existe', ''], renovado), 404, 'no-encontrado');
  });

  it('los fallos al confirmar también bloquean', async () => {
    const u = await e.usuario({ rol: 'admin' });
    const t = await e.entrar(u);
    const fallos = await Promise.all(Array.from({ length: FALLOS_PARA_BLOQUEAR }, () => publicar('sesion/reautenticar', { contrasena: 'x' }, t)));
    for (const r of fallos) rechazada(r, 422, 'validacion');
    rechazada(await publicar('sesion/reautenticar', { contrasena: u.contrasena }, t), 429, 'limite', MENSAJES_SESION.intentos);
  });

  it('quien no administra recibe «sin permiso», no una petición de contraseña', async () => {
    const t = await e.entrar(await e.usuario());
    e.reloj.avanzar(REAUTENTICACION_MS + 1000);
    for (const [metodo, args] of operaciones) rechazada(await e.operar(metodo, args, t), 403, 'permiso');
  });
});

describe('cambio de la contraseña propia', () => {
  it('exige la actual y la política; cierra las demás sesiones y anula los enlaces', async () => {
    const u = await e.usuario();
    const [aqui, alla] = [await e.entrar(u), await e.entrar(u)];
    await enlacePara(u);
    const nueva = contrasenaNueva();

    const mala = await publicar('contrasena', { actual: 'x', nueva }, aqui);
    rechazada(mala, 422, 'validacion');
    assert.ok(errorDe(mala).campos.actual);
    for (const debil of ['corta1', u.correo, u.contrasena]) {
      const r = await publicar('contrasena', { actual: u.contrasena, nueva: debil }, aqui);
      rechazada(r, 422, 'validacion');
      assert.ok(errorDe(r).campos.nueva, debil);
    }

    const r = await publicar('contrasena', { actual: u.contrasena, nueva }, aqui);
    assert.equal(r.estado, 200, r.texto);
    assert.equal(sesionDe(await consultar(tokenDeCookie(r)))?.perfil.uid, u.uid);
    for (const vieja of [aqui, alla]) assert.equal(sesionDe(await consultar(vieja)), null);
    rechazada(await ingresar(u.correo, u.contrasena), 401, 'sesion');
    assert.equal((await ingresar(u.correo, nueva)).estado, 200);
    assert.equal((await e.bd.query('SELECT 1 FROM pia_enlaces_contrasena WHERE uid = $1', [u.uid])).rowCount, 0);
    assert.equal((await e.bitacora('CAMBIO DE CONTRASEÑA')).filter((b) => b.record_id === u.uid).length, 1);
  });
});

/** Pide el restablecimiento desde la pantalla de ingreso y devuelve el token que llegó por correo. */
async function enlacePara(u: UsuarioPrueba): Promise<string> {
  const antes = e.correos.length;
  assert.equal((await publicar('contrasena/restablecer', { correo: u.correo })).estado, 204);
  await e.terminarTareas();
  assert.equal(e.correos.length, antes + 1);
  const m = e.correos.at(-1);
  assert.equal(m?.para, u.correo);
  const token = /#token=([A-Za-z0-9_-]{43})\s/.exec(m.texto)?.[1];
  assert.ok(token);
  return token;
}

describe('enlaces de un solo uso', () => {
  it('sirve una vez, cierra las sesiones y desbloquea; una contraseña débil no lo gasta', async () => {
    const u = await e.usuario();
    const abierta = await e.entrar(u);
    const token = await enlacePara(u);
    const { rows } = await e.bd.query<{ token_hash: Buffer }>('SELECT token_hash FROM pia_enlaces_contrasena WHERE uid = $1', [u.uid]);
    assert.deepEqual(rows.map((f) => f.token_hash), [huellaToken(token)]);

    const debil = await publicar('contrasena/definir', { token, nueva: 'corta1' });
    rechazada(debil, 422, 'validacion');
    assert.ok(errorDe(debil).campos.nueva);

    const nueva = contrasenaNueva();
    const [a, b] = await Promise.all([publicar('contrasena/definir', { token, nueva }), publicar('contrasena/definir', { token, nueva })]);
    assert.deepEqual([a.estado, b.estado].sort(), [204, 404], 'dos usos a la vez: solo uno pasa');
    rechazada(await publicar('contrasena/definir', { token, nueva: contrasenaNueva() }), 404, 'no-encontrado', MENSAJES_SESION.enlace);
    assert.equal(sesionDe(await consultar(abierta)), null);
    rechazada(await ingresar(u.correo, u.contrasena), 401, 'sesion');
    assert.equal((await ingresar(u.correo, nueva)).estado, 200);
  });

  it('vence en una hora, el nuevo anula al anterior y no sirve con la cuenta inactiva', async () => {
    const u = await e.usuario();
    const viejo = await enlacePara(u);
    e.reloj.avanzar(6 * MINUTO);
    const vigente = await enlacePara(u);
    rechazada(await publicar('contrasena/definir', { token: viejo, nueva: contrasenaNueva() }), 404, 'no-encontrado', MENSAJES_SESION.enlace);
    await e.bd.query("UPDATE pia_users_roles SET status = 'inactive' WHERE doc_id = $1", [u.uid]);
    rechazada(await publicar('contrasena/definir', { token: vigente, nueva: contrasenaNueva() }), 404, 'no-encontrado');
    await e.bd.query("UPDATE pia_users_roles SET status = 'active' WHERE doc_id = $1", [u.uid]);
    e.reloj.avanzar(HORA + 1000);
    rechazada(await publicar('contrasena/definir', { token: vigente, nueva: contrasenaNueva() }), 404, 'no-encontrado', MENSAJES_SESION.enlace);
    for (const token of [undefined, null, 7, {}, '', 'x', 'A'.repeat(43)]) {
      rechazada(await publicar('contrasena/definir', { token, nueva: contrasenaNueva() }), 404, 'no-encontrado', MENSAJES_SESION.enlace);
    }
  });

  it('pedirlo desde el ingreso no dice si la cuenta existe ni manda correos seguidos', async () => {
    const [u, inactiva] = [await e.usuario(), await e.usuario({ estado: 'inactive' })];
    await enlacePara(u);
    const antes = e.correos.length;
    for (const correo of [u.correo, 'nadie@pruebas.invalid', inactiva.correo, 'no es un correo', '']) {
      const r = await publicar('contrasena/restablecer', { correo });
      assert.equal(r.estado, 204);
      assert.equal(r.texto, '');
    }
    await e.terminarTareas();
    assert.equal(e.correos.length, antes);
  });
});

describe('alta y restablecimiento por la administración', () => {
  let admin = '';
  before(async () => { admin = await e.entrar(await e.usuario({ rol: 'admin' })); });
  const entrada = (correo: string) => ({ email: correo, nombre: 'Persona nueva', rol: 'data_operator', modulos: ['vehiculos'], todosLosModulos: false });
  interface Alta { resultado: { uid: string; email: string; indice: number; enlace: string; correoEnviado: boolean } }

  it('crea la cuenta sin contraseña, con número propio, y entrega el enlace una sola vez', async () => {
    const r = await e.operar('crearUsuario', [entrada('Nueva.Persona@pruebas.invalid')], admin);
    assert.equal(r.estado, 200, r.texto);
    const { resultado } = r.cuerpo as Alta;
    assert.equal(resultado.email, 'nueva.persona@pruebas.invalid');
    assert.equal(resultado.correoEnviado, true);
    assert.ok(resultado.enlace.startsWith(`${e.config.origenPanel}/definir-contrasena/#token=`));
    assert.ok(e.correos.at(-1)?.texto.includes(resultado.enlace));
    const { rows } = await e.bd.query<{ hash: string | null; operator_index: number }>(
      'SELECT c.hash, r.operator_index FROM pia_cuentas c JOIN pia_users_roles r ON r.doc_id = c.uid WHERE c.uid = $1', [resultado.uid]);
    assert.deepEqual(rows, [{ hash: null, operator_index: resultado.indice }]);

    const nueva = contrasenaNueva();
    e.reloj.avanzar(2 * MINUTO);
    assert.equal((await publicar('contrasena/definir', { token: resultado.enlace.split('#token=')[1], nueva })).estado, 204);
    const s = sesionDe(await ingresar(resultado.email, nueva));
    assert.equal(s?.perfil.indiceOperador, resultado.indice);
    rechazada(await e.operar('crearUsuario', [entrada('NUEVA.persona@pruebas.invalid')], admin), 409, 'duplicado');
  });

  it('si el correo no sale, la cuenta queda creada y quien administra recibe el enlace', async () => {
    e.fallarCorreo();
    const alta = (await e.operar('crearUsuario', [entrada('sin.correo@pruebas.invalid')], admin)).cuerpo as Alta;
    assert.equal(alta.resultado.correoEnviado, false);
    assert.ok(alta.resultado.enlace);

    type Restablecer = { resultado: { valor: { enlace: string | null; correoEnviado: boolean } } };
    const conCorreo = (await e.operar('enviarRestablecimiento', [alta.resultado.uid], admin)).cuerpo as Restablecer;
    assert.deepEqual(conCorreo.resultado.valor, { enlace: null, correoEnviado: true });
    e.fallarCorreo();
    const sinCorreo = (await e.operar('enviarRestablecimiento', [alta.resultado.uid], admin)).cuerpo as Restablecer;
    assert.equal(sinCorreo.resultado.valor.correoEnviado, false);
    assert.ok(sinCorreo.resultado.valor.enlace?.includes('#token='));
    assert.equal(e.registro.filter((l) => l.evento === 'correo-no-enviado').length, 2);
  });
});

it('el registro del servidor no lleva contraseñas, identificadores ni correos', async () => {
  const u = await e.usuario();
  const token = await e.entrar(u);
  const enlace = await enlacePara(u);
  await publicar('sesion/reautenticar', { contrasena: u.contrasena }, token);
  await ingresar(u.correo, `mala-${u.contrasena}`);
  const todo = JSON.stringify(e.registro);
  for (const secreto of [u.contrasena, token, enlace, u.correo, huellaToken(token).toString('hex')]) assert.ok(!todo.includes(secreto));
  const bitacora = JSON.stringify((await e.bd.query('SELECT * FROM pia_audit_logs')).rows);
  for (const secreto of [u.contrasena, token, enlace]) assert.ok(!bitacora.includes(secreto));
});
