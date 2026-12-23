// Lo que en la versión sobre Firebase hacían cumplir las reglas de la base y aquí hace el servidor: qué se
// puede guardar en cada campo, y que ningún cambio quede sin su entrada de bitácora, firmada por quien lo hizo.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { errorDe, prepararEntorno, type Entorno, type Respuesta, type UsuarioPrueba } from './apoyo';

const CANAL = {
  institucion: 'Institución de prueba', tipo: 'Otras dependencias', correo: 'denuncias@prueba.invalid', telefono: '1500',
  formulario: 'No disponible', tipocom: 'Escrita', otro: '', direccion: '', ubicacion: '', horario: '', protocolo: false
};
const DIRECTORIO = {
  nombre_institucion: 'Institución de prueba', siglas: 'IDP', sector: 'Secretarías', correo: 'uip@prueba.invalid', telefono: '2222-0000',
  direccion: 'Zona 1', horario_atencion: '', sitio_web: 'https://prueba.invalid', enlaces_solicitud: ['https://prueba.invalid/s'], enlaces_oficio: []
};
const TEXTO = { idioma: 'quc', espacio: 'comun', clave: 'menu.abrir', valor: 'Jaqa', estado: 'borrador', esReferencia: '', version: '' };

let e: Entorno;
let administracion: UsuarioPrueba;
let admin = '';
before(async () => {
  e = await prepararEntorno({ semilla: true });
  administracion = await e.usuario({ rol: 'admin' });
  admin = await e.entrar(administracion);
});
after(async () => { await e.cerrar(); });

const operar = (metodo: string, ...args: unknown[]) => e.operar(metodo, args, admin);
function bien<T>(r: Respuesta): T {
  assert.equal(r.estado, 200, r.texto);
  return (r.cuerpo as { resultado: { valor: T } }).resultado.valor;
}
async function rechaza(caso: string, pedido: Promise<Respuesta>): Promise<void> {
  const r = await pedido;
  assert.equal(r.estado, 422, `${caso}: ${r.estado} ${r.texto}`);
  assert.equal(errorDe(r).codigo, 'validacion');
}
/** Todo el contenido y la bitácora, para comprobar que un rechazo no dejó nada. */
const contenido = async (): Promise<unknown> => (await e.bd.query(
  `SELECT (SELECT md5(string_agg(t::text, '|' ORDER BY doc_id)) FROM pia_canales_integridad t) AS canales,
     (SELECT md5(string_agg(t::text, '|' ORDER BY doc_id)) FROM pia_directorio_acceso t) AS directorio,
     (SELECT md5(string_agg(t::text, '|' ORDER BY doc_id)) FROM pia_directorio_enlaces t) AS enlaces,
     (SELECT md5(string_agg(t::text, '|' ORDER BY doc_id)) FROM pia_vehiculos t) AS vehiculos,
     (SELECT md5(string_agg(t::text, '|' ORDER BY doc_id)) FROM pia_riesgo_instituciones t) AS riesgo,
     (SELECT md5(string_agg(t::text, '|' ORDER BY doc_id)) FROM pia_textos_i18n t) AS textos,
     (SELECT md5(string_agg(t::text, '|' ORDER BY doc_id)) FROM pia_users_roles t) AS usuarios,
     (SELECT md5(string_agg(t::text, '|' ORDER BY clave)) FROM (SELECT doc_id AS clave, payload FROM pia_paquetes_publicados) t) AS paquetes,
     (SELECT count(*) FROM pia_audit_logs) AS bitacora`)).rows[0];

describe('qué se puede guardar en cada campo', () => {
  it('ni caracteres invisibles, ni letras de otro alfabeto en direcciones, ni textos más largos que el formulario', async () => {
    const antes = await contenido();
    const canales: Record<string, unknown>[] = [
      ...['Zona\u200B1', 'Zona \u202Eabc', 'Zona\uFEFF 1', 'Zona\u0007 1', 'Zona \u2066x\u2069', 'd'.repeat(251)].map((direccion) => ({ direccion })),
      { horario: '8\u200D a 16' }, { horario: 'h'.repeat(121) }, { otro: 'Buz\u00ADón' }, { institucion: 'MAGA\u200E' }, { institucion: '' }, { institucion: 'x'.repeat(301) },
      { formulario: 'https://www.minfin.g\u043Eb.gt/denuncias' }, { formulario: 'javascript:alert(1)' }, { correo: 'd\u0435nuncias@minfin.gob.gt' }, { telefono: '2374\u200B-3000' },
      { tipo: 'Otro tipo' }
    ];
    for (const c of canales) await rechaza(JSON.stringify(c), operar('crearCanal', { ...CANAL, ...c }));
    const directorio: Record<string, unknown>[] = [
      { sitio_web: 'https://prueba.g\u043Eb.gt' }, { enlaces_solicitud: ['https://prueba.invalid/s\u200Bolicitud'] }, { enlaces_oficio: ['javascript:alert(1)'] },
      { nombre_institucion: 'x'.repeat(301) }, { sector: 'Otro' }
    ];
    for (const c of directorio) await rechaza(JSON.stringify(c), operar('crearRegistroDirectorio', { ...DIRECTORIO, ...c }));
    assert.deepEqual(await contenido(), antes);
  });

  it('lo que usan los registros reales sí: espacio estrecho, raya, tildes, saltos de línea y el largo exacto', async () => {
    const reales = {
      direccion: '8ª Avenida 10‑43, Zona\u202F1,\n3er. nivel', horario: 'Lunes a viernes,\t08:00\u202F-\u202F16:00', telefono: '2321 – 4800 Extensión 1202',
      formulario: 'https://www.minfin.gob.gt/denuncias'
    };
    for (const c of [reales, { direccion: 'd'.repeat(250), horario: 'h'.repeat(120) }]) {
      const r = bien<{ id: number; version: string }>(await operar('crearCanal', { ...CANAL, ...c }));
      assert.equal((await operar('eliminarCanal', r.id, r.version)).estado, 200);
    }
    const enlaces = (que: string) => [1, 2, 3, 4, 5].map((i) => `https://ejemplo.gob.gt/${que}/${i}/${'a'.repeat(600)}`);
    const r = bien<{ id: number; version: string; enlaces_oficio: string[] }>(await operar('crearRegistroDirectorio', {
      ...DIRECTORIO, nombre_institucion: 'N'.repeat(300), direccion: 'd'.repeat(250), enlaces_solicitud: enlaces('solicitud'), enlaces_oficio: enlaces('oficio')
    }));
    assert.equal(r.enlaces_oficio.length, 5);
    assert.equal((await operar('eliminarRegistroDirectorio', r.id, r.version)).estado, 200);
  });

  it('un vehículo: placa y año válidos; chasis, motor o el nombre de una persona no se guardan', async () => {
    const { rows: [institucion] } = await e.bd.query<{ nombre: string }>('SELECT nombre FROM pia_vehiculos_instituciones ORDER BY doc_id LIMIT 1');
    const vehiculo = { plate: 'O-987ZZZ', department: institucion?.nombre, brand: 'PRUEBA', year: 2020 };
    const antes = await contenido();
    for (const c of [{ plate: 'O-12' }, { plate: "O-987ZZZ' OR 1=1" }, { year: 1800 }, { year: 3000 }, { brand: 'x\u200Bx' }]) {
      await rechaza(JSON.stringify(c), operar('crearVehiculo', { ...vehiculo, ...c }));
    }
    assert.deepEqual(await contenido(), antes);

    const deMas = { chasis: 'CHASIS-1', motor: 'MOTOR-1', responsable: 'Nombre Apellido', multas: 3 };
    const r = await operar('crearVehiculo', { ...vehiculo, ...deMas });
    const creado = bien<{ version: string }>(r);
    const { rows } = await e.bd.query<{ fila: string }>("SELECT t::text AS fila FROM pia_vehiculos t WHERE doc_id = 'veh_O-987ZZZ'");
    const entrada = await e.bitacora('CREACIÓN');
    for (const texto of [r.texto, String(rows[0]?.fila), JSON.stringify(entrada)]) assert.doesNotMatch(texto, /CHASIS-1|MOTOR-1|Nombre Apellido|multas/);
    assert.equal((await operar('eliminarVehiculo', 'O-987ZZZ', creado.version)).estado, 200);
  });

  it('una institución de riesgo: al menos 3 caracteres sin contar los espacios', async () => {
    const { rows: [ciclo] } = await e.bd.query<{ anio: string }>('SELECT anio FROM pia_riesgo_ciclos ORDER BY anio DESC LIMIT 1');
    const antes = await contenido();
    for (const nombre of ['x', 'ab', '   ab   ', '  ']) await rechaza(nombre, operar('crearInstitucionRiesgo', { anio: ciclo?.anio, nombre, sector: 'Ministerios', estado: 'cumple' }));
    assert.deepEqual(await contenido(), antes);
  });

  it('un texto traducido: idioma y sección de la lista, clave bien formada, sin HTML ajeno ni caracteres invisibles', async () => {
    const antes = await contenido();
    const malos: Record<string, unknown>[] = [
      ...['x'.repeat(4001), '<img src=x onerror=alert(1)>', 'a <script>b</script>', '<b onclick="x">a</b>', 'a\u0000b', 'a\u0007b', 'a\u200Bb'].map((valor) => ({ valor })),
      { idioma: 'xx' }, { espacio: 'admin' }, { clave: '__proto__' }, { clave: 'a.__proto__.b' }, { clave: 'constructor' }, { clave: 'a..b' }, { clave: 'a.<b>' },
      { estado: 'publicado' }
    ];
    for (const c of malos) {
      const r = await operar('guardarTexto', { ...TEXTO, ...c });
      assert.equal(r.estado, 422, `${JSON.stringify(c)}: ${r.texto.slice(0, 200)}`);
    }
    assert.deepEqual(await contenido(), antes);
  });

  it('un paquete publicado no pasa de 900,000 caracteres', async () => {
    const guardar = (n: number) => e.bd.query("UPDATE pia_paquetes_publicados SET payload = $1 WHERE doc_id = 'canales'", [`"${'x'.repeat(n - 2)}"`]);
    const { rows: [original] } = await e.bd.query<{ payload: string }>("SELECT payload FROM pia_paquetes_publicados WHERE doc_id = 'canales'");
    await assert.rejects(guardar(900_001), { code: '23514' });
    assert.equal((await guardar(900_000)).rowCount, 1);
    await e.bd.query("UPDATE pia_paquetes_publicados SET payload = $1 WHERE doc_id = 'canales'", [original?.payload]);
  });
});

describe('cuentas', () => {
  it('ni el número de operador, ni el correo, ni campos o roles inventados se cambian desde el panel', async () => {
    const u = await e.usuario({ modulos: ['riesgo'], indice: 321 });
    const ficha = async () => (await e.bd.query<Record<string, unknown>>('SELECT * FROM pia_users_roles WHERE doc_id = $1', [u.uid])).rows[0];
    const version = async () => ((await operar('listarUsuarios')).cuerpo as { resultado: { uid: string; version: string }[] }).resultado.find((x) => x.uid === u.uid)?.version;
    const antes = await ficha();
    for (const c of [{ rol: 'owner' }, { modulos: 'todos' }, { modulos: ['no-existe'] }, { estado: 'suspendido' }]) {
      await rechaza(JSON.stringify(c), operar('actualizarUsuario', u.uid, c, await version()));
    }
    assert.deepEqual(await ficha(), antes);
    const r = await operar('actualizarUsuario', u.uid,
      { nombre: 'Nombre nuevo', indiceOperador: 1, operator_index: 1, email: 'otra@pruebas.invalid', uid: administracion.uid, superusuario: true }, await version());
    assert.equal(r.estado, 200, r.texto);
    const despues = await ficha();
    assert.deepEqual([despues?.operator_index, despues?.email, despues?.role, despues?.modules], [321, u.correo, 'data_operator', ['riesgo']]);
    assert.equal(despues?.display_name, 'Nombre nuevo');
  });
});

describe('ningún cambio sin su entrada de bitácora', () => {
  type Cambio = [nombre: string, hacer: () => Promise<Respuesta>];
  const primero = async (metodo: string, ...args: unknown[]) => {
    const lista = ((await operar(metodo, ...args)).cuerpo as { resultado: Record<string, unknown>[] }).resultado;
    assert.ok(lista[0]);
    return lista[0];
  };
  /** Un cambio que la base acepta, por pantalla. */
  const cambios = async (): Promise<Cambio[]> => {
    const canal = await primero('listarCanales');
    const u = await e.usuario({ modulos: ['riesgo'] });
    const usuario = ((await operar('listarUsuarios')).cuerpo as { resultado: { uid: string; version: string }[] }).resultado.find((x) => x.uid === u.uid);
    return [
      ['crearCanal', () => operar('crearCanal', CANAL)],
      ['eliminarCanal', () => operar('eliminarCanal', canal.id, canal.version)],
      ['crearRegistroDirectorio', () => operar('crearRegistroDirectorio', DIRECTORIO)],
      ['cambiarVisibilidad', () => operar('cambiarVisibilidad', 'riesgo', false)],
      ['guardarTexto', () => operar('guardarTexto', TEXTO)],
      ['actualizarUsuario', () => operar('actualizarUsuario', u.uid, { estado: 'inactive' }, usuario?.version)],
      ['eliminarUsuario', () => operar('eliminarUsuario', u.uid, usuario?.version)],
      ['crearUsuario', () => operar('crearUsuario', { email: 'sin.bitacora@pruebas.invalid', nombre: 'Persona', rol: 'admin', modulos: [], todosLosModulos: false })]
    ];
  };

  it('si la bitácora no acepta la entrada, el cambio tampoco se guarda', async () => {
    const lista = await cambios();
    await e.bd.query("ALTER TABLE pia_audit_logs ADD CONSTRAINT prueba_cerrada CHECK (action = '') NOT VALID");
    try {
      const antes = await contenido();
      for (const [nombre, hacer] of lista) {
        const r = await hacer();
        assert.notEqual(r.estado, 200, `${nombre}: ${r.texto}`);
        assert.deepEqual(await contenido(), antes, nombre);
      }
      assert.equal((await e.bd.query("SELECT 1 FROM pia_cuentas WHERE correo = 'sin.bitacora@pruebas.invalid'")).rows.length, 0);
    } finally {
      await e.bd.query('ALTER TABLE pia_audit_logs DROP CONSTRAINT prueba_cerrada');
    }
  });

  it('las descargas que avisa el navegador: solo de una pantalla que la cuenta abre, y siempre con la firma', async () => {
    const op = await e.usuario({ modulos: ['directorio'], nombre: 'Operación de directorio' });
    const t = await e.entrar(op);
    const avisar = (pantalla: string, detalle: unknown) => e.operar('registrarExportacion', [pantalla, detalle], t);
    for (const pantalla of ['bitacora', 'usuarios', 'visitas', 'canales', 'sesion', 'inventada', '__proto__']) assert.equal((await avisar(pantalla, 'Lista')).estado, 403, pantalla);
    for (const detalle of ['', '  ', 'x'.repeat(1501)]) await rechaza(detalle.slice(0, 5), avisar('directorio', detalle));
    assert.equal((await avisar('directorio', 'x'.repeat(1500))).estado, 200);
    const suyas = (await e.bitacora('EXPORTACIÓN')).filter((b) => b.user_oid === op.uid);
    assert.equal(suyas.length, 1);
    assert.match(String(suyas[0]?.details), / Por Operación de directorio .*\.$/);
  });

  it('la firma, la hora y el rol salen de la sesión y del reloj del servidor, no de la solicitud', async () => {
    const op = await e.usuario({ modulos: ['canales'], indice: 654 });
    const falso = { user_email: administracion.correo, user_oid: administracion.uid, user_role: 'admin', timestamp_iso: '2020-01-01T00:00:00.000Z', updated_by: administracion.correo };
    const inicio = Date.now();
    const r = await e.operar('crearCanal', [{ ...CANAL, institucion: 'Firmada', ...falso }], await e.entrar(op));
    assert.equal(r.estado, 200, r.texto);
    const entrada = (await e.bitacora('CREACIÓN')).filter((b) => String(b.target).includes('Firmada'));
    assert.equal(entrada.length, 1);
    assert.deepEqual([entrada[0]?.user_email, entrada[0]?.user_oid, entrada[0]?.user_role, entrada[0]?.module], [op.correo, op.uid, 'data_operator_654', 'canales']);
    assert.ok(Math.abs(Date.parse(String(entrada[0]?.timestamp_iso)) - inicio) < 60_000);

    // Un texto traducido guarda además quién y cuándo.
    const guia = await e.usuario({ modulos: ['multilingual-guide'] });
    const t = await e.operar('guardarTexto', [{ ...TEXTO, ...falso, updated_at_iso: '2020-01-01T00:00:00.000Z' }], await e.entrar(guia));
    assert.equal(t.estado, 200, t.texto.slice(0, 200));
    const { rows: [texto] } = await e.bd.query<{ updated_by: string; updated_at_iso: string }>(
      "SELECT updated_by, updated_at_iso FROM pia_textos_i18n WHERE doc_id = 'quc.comun.menu.abrir'");
    assert.equal(texto?.updated_by, guia.correo);
    assert.ok(Math.abs(Date.parse(texto.updated_at_iso) - inicio) < 60_000);
  });

  it('una institución con criterios y documentos, y un vehículo que la usa: todo o nada, con una sola entrada', async () => {
    const cuantas = async () => (await e.bd.query<{ i: number; c: number; d: number }>(
      `SELECT (SELECT count(*)::int FROM pia_vehiculos_instituciones) AS i, (SELECT count(*)::int FROM pia_vehiculos_institucion_criterios) AS c,
         (SELECT count(*)::int FROM pia_vehiculos_institucion_documentos) AS d`)).rows[0] ?? { i: 0, c: 0, d: 0 };
    const documento = (url: string) => ({ tipo: 'Informe', titulo: 'Inventario', url });
    const nombre = 'Institución con documentos';
    const crear = (url: string) => operar('crearInstitucion', { nombre, siglas: 'ICD', sector: 'Ministerios', criterios: {}, documentosPublicos: [documento('https://prueba.invalid/a.pdf'), documento(url)] });
    const antes = await cuantas();
    await rechaza('un documento con otro alfabeto', crear('https://prueba.g\u043Eb.gt/b.pdf'));
    assert.deepEqual(await cuantas(), antes);

    const r = await crear('https://prueba.invalid/b.pdf');
    assert.equal(r.estado, 200, r.texto);
    const despues = await cuantas();
    assert.deepEqual([despues.i - antes.i, despues.d - antes.d], [1, 2]);
    assert.ok(despues.c > antes.c);
    assert.equal((await e.bitacora('CREACIÓN')).filter((b) => String(b.target).includes(nombre)).length, 1);
    const v = await operar('crearVehiculo', { plate: 'O-986ZZZ', department: nombre, brand: 'PRUEBA', year: 2020 });
    assert.equal(v.estado, 200, v.texto);
    const { rows: [enlazado] } = await e.bd.query<{ nombre: string }>(
      "SELECT i.nombre FROM pia_vehiculos v JOIN pia_vehiculos_instituciones i ON i.doc_id = v.fk_institucion_doc_id WHERE v.doc_id = 'veh_O-986ZZZ'");
    assert.equal(enlazado?.nombre, nombre);
  });
});
