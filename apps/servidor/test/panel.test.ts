// Puerto del panel fuera de la sesión: origen de las solicitudes (CSRF), cuerpos, errores, visitas y
// operaciones que devuelven solo lo que la cuenta puede ver.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { PublicacionPendiente } from '@pia/datos/admin';
import { numeroDia } from '@pia/datos/visitas';
import { VISITAS_POR_PAGINA } from '../src/bd/visitas';
import { MINUTO, ORIGEN, errorDe, prepararEntorno, type Entorno, type OpcionesPedido, type Respuesta } from './apoyo';

let e: Entorno;
let admin = '';
before(async () => {
  e = await prepararEntorno({ semilla: true });
  admin = await e.entrar(await e.usuario({ rol: 'admin' }));
});
after(async () => { await e.cerrar(); });

function rechazada(r: Respuesta, estado: number, codigo: string): void {
  assert.equal(r.estado, estado, r.texto);
  assert.equal(errorDe(r).codigo, codigo);
}
const operador = async (...modulos: string[]) => e.entrar(await e.usuario({ modulos }));

describe('origen de las solicitudes (CSRF)', () => {
  const casos: [string, Record<string, string | undefined>, number, string][] = [
    ['sin el encabezado propio', { 'x-pia-panel': undefined }, 403, 'permiso'],
    ['con otro valor en el encabezado', { 'x-pia-panel': 'true' }, 403, 'permiso'],
    ['sin Origin', { origin: undefined }, 403, 'permiso'],
    ['Origin de otro sitio', { origin: 'https://otro.invalid' }, 403, 'permiso'],
    ['Origin parecido', { origin: `${ORIGEN}.otro.invalid` }, 403, 'permiso'],
    ['Origin null', { origin: 'null' }, 403, 'permiso'],
    ['Origin con otro protocolo', { origin: ORIGEN.replace('https', 'http') }, 403, 'permiso'],
    ['texto plano', { 'content-type': 'text/plain' }, 415, 'validacion'],
    ['formulario', { 'content-type': 'application/x-www-form-urlencoded' }, 415, 'validacion'],
    ['JSON disfrazado', { 'content-type': 'text/plain; x=application/json' }, 415, 'validacion'],
    ['sin tipo', { 'content-type': '' }, 415, 'validacion']
  ];
  const rutas: [string, string, unknown][] = [
    ['POST', 'operaciones/publicar', { args: [['portal']] }], ['DELETE', 'sesion', {}], ['POST', 'visitas/depurar', { antesDe: 11_000 }],
    ['POST', 'contrasena/definir', { token: 'x', nueva: 'x' }], ['POST', 'sesion', { correo: 'x', contrasena: 'x' }]
  ];
  for (const [nombre, encabezados, estado, codigo] of casos) {
    it(`${nombre}: se rechaza aunque la cookie sea válida`, async () => {
      for (const [metodo, ruta, cuerpo] of rutas) rechazada(await e.pedirPanel(`/api/admin/${ruta}`, { metodo, cuerpo, token: admin, encabezados }), estado, codigo);
      assert.equal((await e.operar('resumen', [], admin)).estado, 200);
    });
  }

  it('nunca da permiso de CORS', async () => {
    for (const pedir of [e.pedirPanel, e.pedirPublico]) {
      for (const metodo of ['OPTIONS', 'GET', 'POST']) {
        const r = await pedir('/api/admin/sesion', { metodo, encabezados: { origin: 'https://otro.invalid', 'access-control-request-method': 'POST' } });
        assert.deepEqual([...r.encabezados.keys()].filter((k) => k.startsWith('access-control-')), []);
      }
    }
  });
});

describe('cuerpos y errores', () => {
  it('una operación que no está en la lista no existe, tampoco los nombres heredados de Object', async () => {
    for (const m of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'publicacionesPendientes', 'actualizarPendientes', 'leerDoc', 'x', '%00', 'resumen%20']) {
      rechazada(await e.operar(m, [], admin), 404, 'no-encontrado');
    }
    rechazada(await e.operar('resumen/otra', [], admin), 404, 'no-encontrado');
    rechazada(await e.pedirPanel('/api/admin/operaciones/resumen', { token: admin }), 404, 'no-encontrado');
  });

  it('los argumentos deben ser una lista de la clase que pide la operación', async () => {
    for (const cuerpo of [{}, { args: null }, { args: {} }, { args: 'x' }, { args: { length: 1, 0: 'x' } }, [], null, 'x', 7]) {
      rechazada(await e.pedirPanel('/api/admin/operaciones/obtenerVehiculo', { metodo: 'POST', crudo: JSON.stringify(cuerpo), token: admin }),
        cuerpo === null || typeof cuerpo !== 'object' ? 400 : 422, 'validacion');
    }
    for (const args of [[], [1], [{}], [['O-1']], [null], ['O-1', 'sobra']]) rechazada(await e.operar('obtenerVehiculo', args, admin), 422, 'validacion');
  });

  it('JSON roto 400, cuerpo de más de 10 MB 413 y de más de 16 kB en las demás rutas 413', async () => {
    const enviar = (ruta: string, crudo: string, o: OpcionesPedido = {}) => e.pedirPanel(`/api/admin/${ruta}`, { metodo: 'POST', crudo, token: admin, ...o });
    rechazada(await enviar('operaciones/obtenerVehiculo', '{"args":['), 400, 'validacion');
    rechazada(await enviar('operaciones/obtenerVehiculo', JSON.stringify({ args: ['x'.repeat(10 * 1024 * 1024)] })), 413, 'validacion');
    // 5 MB sí se leen: es lo que pesa una importación de textos.
    rechazada(await enviar('operaciones/obtenerVehiculo', JSON.stringify({ args: [1, 'x'.repeat(5 * 1024 * 1024)] })), 422, 'validacion');
    rechazada(await enviar('sesion', JSON.stringify({ correo: 'x'.repeat(17 * 1024) }), { token: undefined }), 413, 'validacion');
  });

  it('sin permiso no se lee el cuerpo', async () => {
    const crudo = JSON.stringify({ args: ['x'.repeat(11 * 1024 * 1024)] });
    rechazada(await e.pedirPanel('/api/admin/operaciones/crearUsuario', { metodo: 'POST', crudo, token: await operador('vehiculos') }), 403, 'permiso');
  });

  it('un error inesperado solo muestra un número; el detalle queda en el registro sin los datos', async () => {
    await e.bd.query('ALTER TABLE pia_vehiculos RENAME TO pia_vehiculos_guardada');
    let r: Respuesta;
    try {
      r = await e.operar('obtenerVehiculo', ['O-648BCB'], admin);
    } finally {
      await e.bd.query('ALTER TABLE pia_vehiculos_guardada RENAME TO pia_vehiculos');
    }
    rechazada(r, 500, 'interno');
    assert.doesNotMatch(r.texto, /pia_|relation|select|node_modules|\.ts/i);
    const linea = e.registro.findLast((l) => l.evento === 'error-interno');
    assert.ok(r.texto.includes(String(linea?.id)));
    assert.equal(linea?.codigo, '42P01');
    assert.ok(!JSON.stringify(e.registro).includes('648BCB'));
  });

  it('las respuestas de la API no se guardan ni se interpretan como página', async () => {
    for (const r of [await e.pedirPanel('/api/admin/sesion', { token: admin }), await e.operar('resumen', [], admin), await e.pedirPanel('/api/no-existe')]) {
      assert.equal(r.encabezados.get('cache-control'), 'no-store');
      assert.equal(r.encabezados.get('x-content-type-options'), 'nosniff');
      assert.match(r.encabezados.get('content-type') ?? '', /^application\/json/);
      assert.equal(r.encabezados.get('x-powered-by'), null);
    }
  });
});

describe('lo que devuelve cada operación según la cuenta', () => {
  it('la flota completa solo la descarga la administración, y queda en la bitácora', async () => {
    rechazada(await e.operar('exportarFlota', [], await operador('vehiculos')), 403, 'permiso');
    const antes = (await e.bitacora('EXPORTACIÓN')).length;
    const r = await e.operar('exportarFlota', [], admin);
    assert.equal(r.estado, 200, r.texto);
    assert.ok(r.texto.includes('"plate"'));
    assert.equal((await e.bitacora('EXPORTACIÓN')).length, antes + 1);
  });

  it('el respaldo de un operador solo trae sus módulos: ni cuentas, ni bitácora, ni flota', async () => {
    const claves = async (token: string) => {
      const r = await e.operar('exportarTodo', [], token);
      assert.equal(r.estado, 200, r.texto);
      return Object.keys((r.cuerpo as { resultado: object }).resultado);
    };
    const [todo, delDirectorio] = [await claves(admin), await claves(await operador('directorio'))];
    assert.ok(delDirectorio.length > 0 && delDirectorio.length < todo.length, `${delDirectorio.join()} de ${todo.join()}`);
    const texto = (await e.operar('exportarTodo', [], await operador('directorio'))).texto;
    assert.ok(!texto.includes('pruebas.invalid": {') && !texto.includes('operator_index') && !texto.includes('"plate"'));
  });

  it('publicar solo toca los paquetes de los módulos propios', async () => {
    const fechas = async () => new Map((await e.bd.query<{ doc_id: string; t: string }>('SELECT doc_id, updated_at::text AS t FROM pia_paquetes_publicados')).rows.map((f) => [f.doc_id, f.t]));
    const antes = await fechas();
    const r = await e.operar('publicar', [['directorio', 'canales', 'riesgo']], await operador('directorio'));
    assert.equal(r.estado, 200, r.texto);
    const despues = await fechas();
    assert.notEqual(despues.get('directorio'), antes.get('directorio'));
    for (const clave of ['canales', 'riesgo']) assert.equal(despues.get(clave), antes.get(clave), clave);
  });

  it('`pendientes` trae solo las publicaciones pendientes que la cuenta puede hacer', async () => {
    await e.bd.query("INSERT INTO pia_publicacion_pendiente (doc_id, marcado_por, updated_at) VALUES ('directorio', 'x', now()), ('canales', 'x', now())");
    const pendientes = async (token: string) => ((await e.operar('visibilidadPublicada', [], token)).cuerpo as { pendientes: PublicacionPendiente[] }).pendientes.map((p) => p.clave).sort();
    assert.deepEqual(await pendientes(admin), ['canales', 'directorio']);
    assert.deepEqual(await pendientes(await operador('directorio')), ['directorio']);
    assert.deepEqual(await pendientes(await operador('visits')), []);
  });

  it('nadie cambia su propio rol, módulos ni estado, ni elimina su cuenta', async () => {
    const u = await e.usuario({ rol: 'admin' });
    const t = await e.entrar(u);
    const yo = async () => ((await e.operar('listarUsuarios', [], t)).cuerpo as { resultado: { uid: string; nombre: string; version: string }[] }).resultado.find((x) => x.uid === u.uid);
    const ficha = await yo();
    assert.ok(ficha);
    for (const cambio of [{ rol: 'data_operator', modulos: ['riesgo'], estado: 'active' }, { rol: 'admin', modulos: [], estado: 'inactive' }]) {
      const r = await e.operar('actualizarUsuario', [u.uid, { nombre: ficha.nombre, ...cambio }, ficha.version], t);
      assert.ok(r.estado === 422 || r.estado === 403, r.texto);
    }
    const r = await e.operar('eliminarUsuario', [u.uid, ficha.version], t);
    assert.ok(r.estado === 422 || r.estado === 403, r.texto);
    assert.deepEqual(await yo(), ficha);
  });
});

describe('visitas', () => {
  const hoy = numeroDia(Date.now());
  const leer = (ruta: string, token?: string) => e.pedirPanel(`/api/admin/visitas/${ruta}`, { token });
  const depurar = (antesDe: unknown, token?: string) => e.pedirPanel('/api/admin/visitas/depurar', { metodo: 'POST', cuerpo: { antesDe }, token });
  let lector = '';
  before(async () => {
    lector = await operador('visits');
    for (const dia of [hoy - 60, hoy - 45, hoy - 29, hoy]) {
      await e.bd.query(
        `INSERT INTO pia_visitas (dia, id, ts, tipo, visitante, sesion, n, ruta, idioma) VALUES ($1, $2, now(), 'vista', $3, $3, 1, '/es/', 'es')`,
        [dia, `visita_${dia}_`.padEnd(20, 'x'), 'v'.repeat(22)]);
    }
  });

  it('leen la administración y quien tiene el módulo; «todos los módulos» no lo incluye', async () => {
    const rutas = ['dias', `eventos?desde=${hoy - 1}&hasta=${hoy}`];
    const todos = await operador();
    for (const ruta of rutas) {
      rechazada(await leer(ruta), 401, 'sesion');
      for (const t of [todos, await operador('vehiculos', 'audit')]) rechazada(await leer(ruta, t), 403, 'permiso');
      for (const t of [admin, lector]) assert.equal((await leer(ruta, t)).estado, 200);
    }
    assert.deepEqual((await leer('dias', lector)).cuerpo, { dias: [hoy - 60, hoy - 45, hoy - 29, hoy].map((d) => `d${d}`) });
    const { eventos } = (await leer(`eventos?desde=${hoy}&hasta=${hoy}`, lector)).cuerpo as { eventos: Record<string, unknown>[] };
    assert.equal(eventos.length, 1);
    assert.ok(!('ip' in (eventos[0] ?? {})));
  });

  it('el rango debe ser de días válidos y acotado', async () => {
    for (const q of ['', '?desde=1&hasta=2', `?desde=${hoy}&hasta=${hoy - 1}`, `?desde=10000&hasta=${hoy}`, `?desde=${hoy}`, "?desde=20000'--&hasta=20001", `?desde=${hoy}&desde=${hoy}&hasta=${hoy}`]) {
      rechazada(await leer(`eventos${q}`, admin), 422, 'validacion');
    }
  });

  it('trae hasta 20,000 eventos por respuesta y dice dónde seguir', async () => {
    const dia = hoy - 10;
    await e.bd.query(
      `INSERT INTO pia_visitas (dia, id, ts, tipo, visitante, sesion, n, ruta, idioma)
       SELECT $1, lpad(v::text, 20, '0'), now(), 'vista', $2, $2, 1, '/es/', 'es' FROM generate_series(1, $3::integer) AS v`, [dia, 'v'.repeat(22), VISITAS_POR_PAGINA + 3]);
    const pagina = async (tras = '') => {
      const r = await leer(`eventos?desde=${dia}&hasta=${dia}${tras}`, lector);
      assert.equal(r.estado, 200, r.texto.slice(0, 200));
      return r.cuerpo as { eventos: { id: string }[]; siguiente: string | null };
    };
    const una = await pagina();
    assert.equal(una.eventos.length, VISITAS_POR_PAGINA);
    assert.equal(una.siguiente, `${dia}.${una.eventos.at(-1)?.id}`);
    const dos = await pagina(`&tras=${una.siguiente}`);
    assert.equal(dos.siguiente, null);
    assert.equal(new Set([...una.eventos, ...dos.eventos].map((v) => v.id)).size, VISITAS_POR_PAGINA + 3);
    for (const tras of ['', 'x', `${dia}`, `${dia}.corto`, `${dia}.${"'".repeat(20)}`, `1.${'a'.repeat(20)}`, `${una.siguiente}&tras=${una.siguiente}`]) {
      rechazada(await leer(`eventos?desde=${dia}&hasta=${dia}&tras=${tras}`, lector), 422, 'validacion');
    }
    await e.bd.query('DELETE FROM pia_visitas WHERE dia = $1', [dia]);
  });

  it('depura solo la administración, nunca los últimos 30 días, y lo anota', async () => {
    rechazada(await depurar(hoy - 50), 401, 'sesion');
    for (const t of [lector, await operador()]) {
      rechazada(await depurar(hoy - 50, t), 403, 'permiso');
      rechazada(await leer('depuraciones', t), 403, 'permiso');
    }
    for (const malo of [hoy, hoy - 29, '20000', null, 1.5, undefined, [20_000]]) rechazada(await depurar(malo, admin), 422, 'validacion');
    assert.equal((await e.bitacora('DEPURACIÓN DE VISITAS')).length, 0);

    const r = await depurar(hoy - 30, admin);
    assert.equal(r.estado, 200, r.texto);
    assert.deepEqual(r.cuerpo, { dias: [`d${hoy - 60}`, `d${hoy - 45}`] });
    assert.deepEqual((await leer('dias', admin)).cuerpo, { dias: [`d${hoy - 29}`, `d${hoy}`] });
    const [anotada, ...mas] = await e.bitacora('DEPURACIÓN DE VISITAS');
    assert.equal(mas.length, 0);
    assert.equal(anotada?.module, 'visitas');
    assert.match(String(anotada?.details), /^Visitas depuradas: 2 días anteriores/);
    const { depuraciones } = (await leer('depuraciones', admin)).cuerpo as { depuraciones: { dia: string; por: string }[] };
    assert.deepEqual(depuraciones.map((d) => d.dia), [`d${hoy - 45}`, `d${hoy - 60}`]);
    // Sin nada que borrar no se anota.
    assert.deepEqual((await depurar(hoy - 30, admin)).cuerpo, { dias: [] });
    assert.equal((await e.bitacora('DEPURACIÓN DE VISITAS')).length, 1);
  });

  it('quitar el módulo corta la lectura en la solicitud siguiente', async () => {
    const u = await e.usuario({ modulos: ['visits'] });
    const t = await e.entrar(u);
    assert.equal((await leer('dias', t)).estado, 200);
    await e.bd.query(`UPDATE pia_users_roles SET modules = '["riesgo"]' WHERE doc_id = $1`, [u.uid]);
    rechazada(await leer('dias', t), 403, 'permiso');
  });
});

it('la sesión también vence en las visitas', async () => {
  const t = await operador('visits');
  e.reloj.avanzar(31 * MINUTO);
  rechazada(await e.pedirPanel('/api/admin/visitas/dias', { token: t }), 401, 'sesion');
});
