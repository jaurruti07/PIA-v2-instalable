// Lo que pasa cuando varias cosas ocurren a la vez sobre las cuentas (retirar el acceso con una solicitud a
// medias, dos administradores que se desactivan, muchas altas juntas) y que nadie se lleve datos sin quedar
// anotado.
import assert from 'node:assert/strict';
import { request, type IncomingMessage } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { setTimeout as esperar } from 'node:timers/promises';
import { MENSAJES_SESION } from '@pia/datos/admin';
import { MAX_ALTAS_POR_HORA } from '@pia/datos/admin/servidor';
import { numeroDia } from '@pia/datos/visitas';
import { COOKIE, MINUTO, ORIGEN, contrasenaNueva, errorDe, prepararEntorno, type Entorno, type Respuesta, type UsuarioPrueba } from './apoyo';

let e: Entorno;
let jefatura: UsuarioPrueba;
let admin = '';
before(async () => {
  e = await prepararEntorno({ semilla: true });
  jefatura = await e.usuario({ rol: 'admin' });
  admin = await e.entrar(jefatura);
});
after(async () => { await e.cerrar(); });

function rechazada(r: Respuesta, estado: number, codigo: string): void {
  assert.equal(r.estado, estado, r.texto);
  assert.equal(errorDe(r).codigo, codigo);
}
const nueva = (correo: string) => ({ email: correo, nombre: 'Persona nueva', rol: 'admin', modulos: [], todosLosModulos: false });
const existe = async (correo: string) => (await e.bd.query('SELECT 1 FROM pia_users_roles WHERE email = $1', [correo])).rows.length > 0;

interface Ficha { uid: string; rol: string; modulos: string[]; estado: string; version: string }
async function ficha(uid: string): Promise<Ficha> {
  const f = ((await e.operar('listarUsuarios', [], admin)).cuerpo as { resultado: Ficha[] }).resultado.find((x) => x.uid === uid);
  assert.ok(f);
  return f;
}

/** Solicitud que anuncia su cuerpo y manda solo el comienzo; `terminar` manda el resto y espera la respuesta. */
async function solicitudLenta(ruta: string, datos: unknown, token: string) {
  const cuerpo = Buffer.from(JSON.stringify(datos));
  const req = request(`${e.panel}/api/admin/${ruta}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'content-length': cuerpo.length, 'x-pia-panel': '1', origin: ORIGEN, cookie: `${COOKIE}=${token}` }
  });
  const respuesta = new Promise<{ estado: number | undefined; codigo: string }>((listo, falla) => {
    req.once('error', falla).once('response', (res: IncomingMessage) => {
      let texto = '';
      res.setEncoding('utf8').on('data', (t: string) => { texto += t; }).once('end', () => {
        const { error } = (texto ? JSON.parse(texto) : {}) as { error?: { codigo: string } };
        listo({ estado: res.statusCode, codigo: error?.codigo ?? '' });
      });
    });
  });
  req.write(cuerpo.subarray(0, 5));
  await esperar(150); // el servidor ya comprobó la sesión y espera el resto
  return { terminar() { req.end(cuerpo.subarray(5)); return respuesta; } };
}

describe('una solicitud a medias no conserva un acceso ya retirado', () => {
  it('cuenta desactivada mientras manda el cuerpo: 401 y nada escrito', async () => {
    const hoy = numeroDia(Date.now());
    await e.bd.query(
      `INSERT INTO pia_visitas (dia, id, ts, tipo, visitante, sesion, n, ruta, idioma) VALUES ($1, $2, now(), 'vista', $3, $3, 1, '/es/', 'es')`,
      [hoy - 60, 'visita_'.padEnd(20, 'x'), 'v'.repeat(22)]);
    const u = await e.usuario({ rol: 'admin' });
    const token = await e.entrar(u);
    const lentas = await Promise.all([
      solicitudLenta('operaciones/crearUsuario', { args: [nueva('puerta.trasera@pruebas.invalid')] }, token),
      solicitudLenta('operaciones/cambiarVisibilidad', { args: ['riesgo', false] }, token),
      solicitudLenta('visitas/depurar', { antesDe: hoy - 40 }, token),
      solicitudLenta('contrasena', { actual: u.contrasena, nueva: contrasenaNueva() }, token),
      solicitudLenta('sesion/reautenticar', { contrasena: u.contrasena }, token)
    ]);
    assert.equal((await e.operar('actualizarUsuario', [u.uid, { estado: 'inactive' }, (await ficha(u.uid)).version], admin)).estado, 200);
    for (const l of lentas) assert.deepEqual(await l.terminar(), { estado: 401, codigo: 'sesion' });
    assert.equal(await existe('puerta.trasera@pruebas.invalid'), false);
    assert.equal((await e.bitacora('PÁGINA OCULTADA')).length, 0);
    assert.equal((await e.bd.query('SELECT 1 FROM pia_visitas WHERE dia = $1', [hoy - 60])).rows.length, 1);
  });

  it('módulo quitado o contraseña ya no reciente mientras manda el cuerpo: se niega', async () => {
    const op = await e.usuario({ modulos: ['page-visibility'] });
    const lenta = await solicitudLenta('operaciones/cambiarVisibilidad', { args: ['riesgo', false] }, await e.entrar(op));
    await e.bd.query(`UPDATE pia_users_roles SET modules = '["riesgo"]' WHERE doc_id = $1`, [op.uid]);
    assert.deepEqual(await lenta.terminar(), { estado: 403, codigo: 'permiso' });

    const alta = await solicitudLenta('operaciones/crearUsuario', { args: [nueva('tarde@pruebas.invalid')] }, await e.entrar(await e.usuario({ rol: 'admin' })));
    e.reloj.avanzar(6 * MINUTO);
    assert.equal((await alta.terminar()).codigo, 'reautenticar');
    assert.equal(await existe('tarde@pruebas.invalid'), false);
    admin = await e.entrar(jefatura);
  });
});

describe('quitar el rol de administrador', () => {
  it('hay que decir los módulos: sin ellos no queda con acceso a todo', async () => {
    const u = await e.usuario({ rol: 'admin' });
    const cambiar = async (cambios: object) => e.operar('actualizarUsuario', [u.uid, cambios, (await ficha(u.uid)).version], admin);
    for (const cambios of [{ rol: 'data_operator' }, { rol: 'data_operator', modulos: [] }, { rol: 'data_operator', todosLosModulos: false }]) {
      const r = await cambiar(cambios);
      rechazada(r, 422, 'validacion');
      assert.ok(errorDe(r).campos.modulos);
    }
    assert.equal((await ficha(u.uid)).rol, 'admin');

    assert.equal((await cambiar({ rol: 'data_operator', modulos: ['riesgo'] })).estado, 200);
    assert.deepEqual((await ficha(u.uid)).modulos, ['riesgo']);
    assert.equal((await cambiar({ rol: 'data_operator', todosLosModulos: true })).estado, 200);
    assert.deepEqual((await ficha(u.uid)).modulos, []);
  });
});

describe('siempre queda una administración activa', () => {
  const casos: [string, (f: Ficha) => [string, unknown[]]][] = [
    ['desactivan', (f) => ['actualizarUsuario', [f.uid, { estado: 'inactive' }, f.version]]],
    ['quitan el rol', (f) => ['actualizarUsuario', [f.uid, { rol: 'data_operator', modulos: ['riesgo'] }, f.version]]],
    ['eliminan', (f) => ['eliminarUsuario', [f.uid, f.version]]]
  ];
  for (const [que, operacion] of casos) {
    it(`dos administradores que se ${que} a la vez: solo uno lo logra`, async () => {
      for (let vez = 0; vez < 2; vez += 1) {
        const [a, b] = [await e.usuario({ rol: 'admin' }), await e.usuario({ rol: 'admin' })];
        const [ta, tb] = await Promise.all([e.entrar(a), e.entrar(b)]);
        const [fa, fb] = [await ficha(a.uid), await ficha(b.uid)];
        const r = await Promise.all([e.operar(...operacion(fb), ta), e.operar(...operacion(fa), tb)]);
        assert.deepEqual(r.map((x) => x.estado === 200).sort(), [false, true], r.map((x) => x.texto).join('\n'));
        const { rows } = await e.bd.query("SELECT 1 FROM pia_users_roles WHERE doc_id = ANY($1) AND role = 'admin' AND status = 'active'", [[a.uid, b.uid]]);
        assert.equal(rows.length, 1);
      }
    });
  }
});

describe('altas simultáneas', () => {
  it('no pasan del límite por hora ni repiten número, y las que no caben no dejan nada', async () => {
    const token = await e.entrar(await e.usuario({ rol: 'admin' }));
    const r = await Promise.all(Array.from({ length: MAX_ALTAS_POR_HORA + 5 }, (_, k) => e.operar('crearUsuario', [nueva(`par${k}@pruebas.invalid`)], token)));
    const bien = r.filter((x) => x.estado === 200).map((x) => (x.cuerpo as { resultado: { indice: number } }).resultado.indice);
    assert.equal(bien.length, MAX_ALTAS_POR_HORA);
    assert.equal(new Set(bien).size, bien.length);
    for (const x of r) if (x.estado !== 200) rechazada(x, 429, 'limite');
    const { rows } = await e.bd.query<{ roles: number; cuentas: number }>(
      `SELECT (SELECT count(*)::int FROM pia_users_roles WHERE email LIKE 'par%') AS roles, (SELECT count(*)::int FROM pia_cuentas WHERE correo LIKE 'par%') AS cuentas`);
    assert.deepEqual(rows, [{ roles: bien.length, cuentas: bien.length }]);
  });

  it('el mismo correo tres veces a la vez: una sola cuenta', async () => {
    const token = await e.entrar(await e.usuario({ rol: 'admin' }));
    const r = await Promise.all([0, 1, 2].map(() => e.operar('crearUsuario', [nueva('mismo@pruebas.invalid')], token)));
    assert.deepEqual(r.map((x) => x.estado).sort(), [200, 409, 409]);
  });
});

describe('nadie se lleva datos sin que quede anotado', () => {
  it('exportar la bitácora: formato de la lista, filtro corto y, si no se pudo anotar, sin datos', async () => {
    const exportar = (filtro: unknown, formato: string) => e.operar('exportarBitacora', [filtro, formato], admin);
    for (const formato of ['', 'xml', 'CSV', 'csv\u200b', 'csv\u0000', 'x'.repeat(5000)]) rechazada(await exportar({}, formato), 422, 'validacion');
    for (const filtro of [{ usuario: 'x'.repeat(5000) }, { usuario: 5 }, { modulos: 'riesgo' }, { acciones: Array(11).fill('x') }, { desde: '2026-12-01T00:00' }]) {
      rechazada(await exportar(filtro, 'csv'), 422, 'validacion');
    }
    const antes = (await e.bitacora('EXPORTACIÓN')).length;
    // Un carácter invisible: la base no acepta la entrada de bitácora.
    const sinAnotar = await exportar({ usuario: 'a\u200b@pruebas.invalid' }, 'csv');
    rechazada(sinAnotar, 500, 'interno');
    assert.ok(!sinAnotar.texto.includes('entradas'));
    assert.equal((await e.bitacora('EXPORTACIÓN')).length, antes);

    assert.equal((await exportar({ usuario: jefatura.correo }, 'csv')).estado, 200);
    const anotada = (await e.bitacora('EXPORTACIÓN')).at(-1);
    assert.equal(anotada?.user_email, jefatura.correo);
    assert.match(String(anotada?.details), /^Bitácora exportada en CSV: \d+ entradas; filtro: usuario .+ Por .+\.$/);
  });

  it('importar textos: la descripción no puede dejar fuera de la entrada el conteo ni la firma', async () => {
    for (const descripcion of ['x'.repeat(201), 'Importación\u200b']) rechazada(await e.operar('aplicarCambiosTextos', [[], descripcion], admin), 422, 'validacion');
  });
});

it('el mensaje de una cuenta desactivada dice que le retiraron el acceso', async () => {
  const u = await e.usuario();
  const token = await e.entrar(u);
  assert.equal((await e.operar('actualizarUsuario', [u.uid, { estado: 'inactive' }, (await ficha(u.uid)).version], admin)).estado, 200);
  const r = await e.pedirPanel('/api/admin/operaciones/resumen', { metodo: 'POST', cuerpo: { args: [] }, token, encabezados: { 'x-pia-cuenta': u.uid } });
  assert.equal(errorDe(r).mensaje, MENSAJES_SESION.accesoRetirado);
});
