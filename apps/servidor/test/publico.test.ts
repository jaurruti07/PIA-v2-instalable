// Puerto público (docs/arquitectura-autoalojada.md §4): placa exacta, paquetes, visitas y nada del panel.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { OPERACIONES_ADMIN } from '@pia/datos/admin';
import type { EventoNuevo } from '@pia/datos/visitas';
import { errorDe, prepararEntorno, type Entorno, type Respuesta } from './apoyo';

const VISTA: EventoNuevo = { tipo: 'vista', visitante: 'a'.repeat(22), sesion: 'b'.repeat(22), n: 1, ruta: '/es/', idioma: 'es' };

let e: Entorno;
before(async () => {
  e = await prepararEntorno({ semilla: true });
  const { rows: [i] } = await e.bd.query<{ doc_id: string }>('SELECT doc_id FROM pia_vehiculos_instituciones ORDER BY doc_id LIMIT 1');
  for (const [placa, institucion] of [['O-648BCB', i?.doc_id], ['P-765XYZ', ''], ['MO-100AAA', ''], ['M-200BBB', ''], ['M-300CCC', ''], ['MO-300CCC', '']]) {
    await e.bd.query(
      `INSERT INTO pia_vehiculos (doc_id, fk_institucion_doc_id, plate, plate_type, department, tipo_inst, brand, model, color, year, authorized_use, last_update, updated_at)
       VALUES ('veh_' || $1, $2, $1, 'Oficial', 'Institución de prueba', 'Ministerio', 'TOYOTA', 'HILUX', 'BLANCO', 2020, '', '2026-12-16', now())`, [placa, institucion]);
  }
});
after(async () => { await e.cerrar(); });

const buscar = (placa: string) => e.pedirPublico(`/api/publico/vehiculos/${encodeURIComponent(placa)}`);
const visitar = (evento: unknown, encabezados: Record<string, string> = {}) =>
  e.pedirPublico('/api/publico/visitas', { metodo: 'POST', crudo: typeof evento === 'string' ? evento : JSON.stringify(evento), encabezados });
const noEncontrado = (r: Respuesta) => {
  assert.equal(r.estado, 404, r.texto);
  assert.equal(errorDe(r).codigo, 'no-encontrado');
};

describe('consulta por placa', () => {
  it('encuentra la placa como la escriba la persona y como la escribe la SAT', async () => {
    for (const forma of ['O-648BCB', 'o648bcb', ' o 648 bcb ', 'O0-648BCB', 'o0648bcb']) {
      const r = await buscar(forma);
      assert.equal(r.estado, 200, forma);
      assert.equal((r.cuerpo as { plate: string }).plate, 'O-648BCB');
    }
    assert.equal(((await buscar('P0-765XYZ')).cuerpo as { plate: string }).plate, 'P-765XYZ');
  });

  it('M y MO se encuentran entre sí, y gana la exacta si están las dos', async () => {
    const placa = async (v: string) => ((await buscar(v)).cuerpo as { plate: string }).plate;
    assert.equal(await placa('M-100AAA'), 'MO-100AAA');
    assert.equal(await placa('M0-100AAA'), 'MO-100AAA');
    assert.equal(await placa('MO-200BBB'), 'M-200BBB');
    assert.equal(await placa('M-300CCC'), 'M-300CCC');
    assert.equal(await placa('MO-300CCC'), 'MO-300CCC');
  });

  it('solo devuelve los campos públicos, con el sector del catálogo de instituciones', async () => {
    const r = await buscar('O-648BCB');
    const v = r.cuerpo as Record<string, unknown>;
    assert.deepEqual(Object.keys(v).sort(), ['authorizedUse', 'brand', 'color', 'department', 'id', 'lastUpdate', 'model', 'plate', 'plateType',
      'sector', 'tipoInst', 'unidadEjecutora', 'vehicleType', 'year']);
    const { rows: [i] } = await e.bd.query<{ sector: string }>('SELECT sector FROM pia_vehiculos_instituciones ORDER BY doc_id LIMIT 1');
    assert.equal(v.sector, i?.sector);
    assert.equal(r.encabezados.get('cache-control'), 'no-store');
  });

  it('lo que no es una placa registrada da 404, sin comodines ni inyección', async () => {
    for (const v of ['O-999ZZZ', 'O-648BC', '%', 'O-%', '_', '*', "O-648BCB' OR '1'='1", 'veh_O-648BCB', '../paquetes/portal', 'x'.repeat(2000)]) {
      noEncontrado(await buscar(v));
    }
    assert.equal((await e.pedirPublico('/api/publico/vehiculos/%E0%A4%A')).estado, 400);
  });

  it('no hay forma de listar la flota', async () => {
    for (const ruta of ['vehiculos', 'vehiculos/', 'vehiculos?limit=500', 'vehiculos?placa=O-648BCB', 'vehiculos/O-648BCB/todos', 'flota', 'paquetes', 'paquetes/', 'paquetes/vehiculos', 'visitas', 'visitas/eventos', '']) {
      noEncontrado(await e.pedirPublico(`/api/publico/${ruta}`));
    }
    // Ningún paquete publicado trae una placa de la flota.
    const { rows } = await e.bd.query<{ doc_id: string }>('SELECT doc_id FROM pia_paquetes_publicados');
    assert.ok(rows.length > 10);
    for (const { doc_id } of rows) assert.ok(!(await e.pedirPublico(`/api/publico/paquetes/${doc_id}`)).texto.includes('O-648BCB'), doc_id);
  });
});

describe('paquetes publicados', () => {
  it('sirve el contenido con ETag; 304 si no cambió y la versión nueva en cuanto se publica', async () => {
    const r = await e.pedirPublico('/api/publico/paquetes/directorio');
    assert.equal(r.estado, 200);
    assert.match(r.encabezados.get('content-type') ?? '', /^application\/json/);
    assert.equal(r.encabezados.get('cache-control'), 'no-cache');
    const etag = r.encabezados.get('etag') ?? '';
    assert.match(etag, /^"[A-Za-z0-9_-]{27}"$/);
    // Como lo pide un navegador que revalida (fetch de Node agregaría «no-cache», que obliga a mandarlo todo).
    const siCambio = { 'if-none-match': etag, 'cache-control': 'max-age=0' };
    const igual = await e.pedirPublico('/api/publico/paquetes/directorio', { encabezados: siCambio });
    assert.equal(igual.estado, 304);
    assert.equal(igual.texto, '');

    await e.bd.query(`UPDATE pia_paquetes_publicados SET payload = '[]', updated_at = now() + interval '1 second' WHERE doc_id = 'directorio'`);
    const nueva = await e.pedirPublico('/api/publico/paquetes/directorio', { encabezados: siCambio });
    assert.equal(nueva.estado, 200);
    assert.deepEqual(nueva.cuerpo, []);
    assert.notEqual(nueva.encabezados.get('etag'), etag);
  });

  it('una clave fuera de la lista da 404; una sin publicar, null', async () => {
    for (const clave of ['bitacora', 'usuarios', 'constructor', '__proto__', 'Directorio', 'pia_audit_logs']) noEncontrado(await e.pedirPublico(`/api/publico/paquetes/${clave}`));
    await e.bd.query(`DELETE FROM pia_paquetes_publicados WHERE doc_id = 'i18n_quc'`);
    const r = await e.pedirPublico('/api/publico/paquetes/i18n_quc');
    assert.deepEqual([r.estado, r.texto, r.encabezados.get('cache-control')], [200, 'null', 'no-cache']);
    assert.ok(r.encabezados.get('etag'));
  });
});

describe('registro de visitas', () => {
  const guardadas = async () => (await e.bd.query<Record<string, unknown>>('SELECT * FROM pia_visitas ORDER BY ts, id')).rows;

  it('guarda el evento con la hora del servidor y sin la IP', async () => {
    const r = await visitar({ ...VISTA, tipo: 'busqueda', placa: 'O-648BCB', resultado: 'encontrada', origen: 'texto' }, { 'x-forwarded-for': '203.0.113.7' });
    assert.equal(r.estado, 204, r.texto);
    const [f] = await guardadas();
    assert.equal(f?.placa, 'O-648BCB');
    assert.equal(f.ip, null);
    assert.ok(Math.abs((f.ts as Date).getTime() - Date.now()) < 60_000);
    for (const detalle of ['automatico', 'abierto', 'terminado']) assert.equal((await visitar({ ...VISTA, tipo: 'recorrido', detalle })).estado, 204, detalle);
    assert.equal((await guardadas()).filter((v) => v.tipo === 'recorrido').length, 3);
  });

  it('rechaza lo que no es un evento, y no guarda nada', async () => {
    const antes = (await guardadas()).length;
    const malos: unknown[] = [
      '', 'no es json', '[]', 'null', {}, { ...VISTA, ts: 1 }, { ...VISTA, extra: 1 }, { ...VISTA, tipo: 'otra' }, { ...VISTA, dia: 'd20000' }, { ...VISTA, ip: '1.2.3.4' },
      { ...VISTA, ruta: 'https://otro.invalid/' }, { ...VISTA, visitante: 'corto' }, { ...VISTA, tipo: 'busqueda' }, { ...VISTA, tipo: 'denuncia', placa: 'O-648BCB' },
      { ...VISTA, referente: 'x'.repeat(101) }
    ];
    for (const m of malos) {
      const r = await visitar(m);
      assert.ok(r.estado === 422 || r.estado === 415, `${JSON.stringify(m)}: ${r.estado}`);
    }
    assert.equal((await visitar(JSON.stringify(VISTA), { 'sec-fetch-site': 'cross-site' })).estado, 403);
    assert.equal((await visitar(VISTA, { 'content-type': 'multipart/form-data' })).estado, 415);
    const grande = await visitar({ ...VISTA, detalle: 'x'.repeat(9000) });
    assert.equal(grande.estado, 413);
    assert.equal(errorDe(grande).codigo, 'validacion');
    for (const metodo of ['GET', 'PUT', 'PATCH', 'DELETE']) noEncontrado(await e.pedirPublico('/api/publico/visitas', { metodo, crudo: '{}' }));
    assert.equal((await guardadas()).length, antes);
  });
});

describe('lo que no está en este puerto', () => {
  it('ninguna ruta del panel, aunque la solicitud venga completa', async () => {
    const encabezados = { 'content-type': 'application/json', 'x-pia-panel': '1', origin: e.config.origenPanel };
    const u = await e.usuario({ rol: 'admin' });
    const token = await e.entrar(u);
    const rutas: [string, string][] = [
      ['GET', 'sesion'], ['POST', 'sesion'], ['DELETE', 'sesion'], ['POST', 'sesion/actividad'], ['POST', 'sesion/reautenticar'],
      ['POST', 'contrasena'], ['POST', 'contrasena/restablecer'], ['POST', 'contrasena/definir'],
      ['GET', 'visitas/eventos?desde=20000&hasta=20001'], ['GET', 'visitas/dias'], ['GET', 'visitas/depuraciones'], ['POST', 'visitas/depurar'],
      ...OPERACIONES_ADMIN.map((m): [string, string] => ['POST', `operaciones/${m}`])
    ];
    for (const [metodo, ruta] of rutas) {
      const r = await e.pedirPublico(`/api/admin/${ruta}`, { metodo, token, encabezados, cuerpo: { args: [], correo: u.correo, contrasena: u.contrasena } });
      noEncontrado(r);
      assert.equal(r.cookie, null);
    }
  });

  it('y el panel no sirve la API pública', async () => {
    for (const ruta of ['paquetes/directorio', 'vehiculos/O-648BCB']) noEncontrado(await e.pedirPanel(`/api/publico/${ruta}`));
  });
});

describe('disponibilidad, límites y registro', () => {
  it('salud responde en los dos puertos sin decir nada más', async () => {
    for (const pedir of [e.pedirPublico, e.pedirPanel]) {
      const r = await pedir('/api/salud');
      assert.equal(r.estado, 200);
      assert.deepEqual(r.cuerpo, { estado: 'ok' });
    }
  });

  it('el registro lleva el patrón de la ruta, nunca la placa consultada', () => {
    const lineas = e.registro.filter((l) => l.evento === 'peticion');
    assert.ok(lineas.some((l) => l.ruta === '/api/publico/vehiculos/:placa' && l.estado === 200));
    assert.ok(!JSON.stringify(e.registro).includes('648BCB'));
    assert.ok(!JSON.stringify(e.registro).includes('a'.repeat(22)));
  });
});

describe('con otra configuración', () => {
  it('guarda la IP de la visita solo si se pidió, y cree en X-Forwarded-For solo con proxies declarados', async () => {
    await e.cerrar();
    e = await prepararEntorno({ config: { guardarIp: true, proxies: 1 } });
    assert.equal((await visitar(VISTA, { 'x-forwarded-for': '198.51.100.9, 203.0.113.7' })).estado, 204);
    const ip = async () => (await e.bd.query<{ ip: string }>('SELECT host(ip) AS ip FROM pia_visitas')).rows.map((f) => f.ip);
    assert.deepEqual(await ip(), ['203.0.113.7']);
    // La ve quien lee las visitas en el panel.
    const lector = await e.entrar(await e.usuario({ modulos: ['visits'] }));
    const { dias: [d] } = (await e.pedirPanel('/api/admin/visitas/dias', { token: lector })).cuerpo as { dias: string[] };
    const dia = d?.slice(1);
    const leidas = (await e.pedirPanel(`/api/admin/visitas/eventos?desde=${dia}&hasta=${dia}`, { token: lector })).cuerpo as { eventos: { ip?: string }[] };
    assert.deepEqual(leidas.eventos.map((v) => v.ip), ['203.0.113.7']);

    await e.cerrar();
    e = await prepararEntorno({ config: { guardarIp: true, proxies: 0 } });
    assert.equal((await visitar(VISTA, { 'x-forwarded-for': '203.0.113.7' })).estado, 204);
    assert.deepEqual(await ip(), ['127.0.0.1']);
    const avisos = e.registro.filter((l) => l.evento === 'limite-mal-configurado');
    assert.deepEqual(avisos.map((l) => l.revisar), ['PIA_PROXIES']);
  });

  it('limita por dirección cada cosa por separado, con 429 y Retry-After', async () => {
    await e.cerrar();
    e = await prepararEntorno({ config: { limites: { placas: 3, visitas: 2, general: 4, ingresos: 10 }, proxies: 1 } });
    const desde = (ip: string) => ({ 'x-forwarded-for': ip });
    const estados = async (veces: number, pedir: () => Promise<Respuesta>) => {
      const lista: number[] = [];
      for (let i = 0; i < veces; i += 1) lista.push((await pedir()).estado);
      return lista;
    };
    const placa = (ip: string) => () => e.pedirPublico('/api/publico/vehiculos/O-1', { encabezados: desde(ip) });
    assert.deepEqual(await estados(4, placa('203.0.113.1')), [404, 404, 404, 429]);
    assert.deepEqual(await estados(1, placa('203.0.113.2')), [404]);
    assert.deepEqual(await estados(3, () => visitar(VISTA, desde('203.0.113.1'))), [204, 204, 429]);
    assert.deepEqual(await estados(5, () => e.pedirPublico('/api/publico/paquetes/portal', { encabezados: desde('203.0.113.1') })), [200, 200, 200, 200, 429]);
    const r = await placa('203.0.113.1')();
    assert.equal(errorDe(r).codigo, 'limite');
    assert.ok(Number(r.encabezados.get('retry-after')) > 0);

    // Un proxy que agrega el puerto (IIS) o manda algo que no es una IP no deja a nadie sin límite.
    const una = async (ip: string) => (await placa(ip)()).estado;
    assert.deepEqual([await una('198.51.100.7:40000'), await una('198.51.100.7:40001'), await una('198.51.100.7'), await una('198.51.100.7:40002')], [404, 404, 404, 429]);
    assert.deepEqual([await una('[2001:db8::1]:5000'), await una('[2001:db8::2]:5001'), await una('2001:db8::3'), await una('[2001:db8::4]')], [404, 404, 404, 429]);
    assert.deepEqual([await una('basura'), await una('otra'), await una('unknown'), await una('x:1')], [404, 404, 404, 429]);
    const avisos = e.registro.filter((l) => l.evento === 'limite-mal-configurado');
    assert.deepEqual(avisos.map((l) => l.limite), ['placas']);
  });
});
