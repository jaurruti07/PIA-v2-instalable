import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { ErrorDatos } from '@pia/datos/admin';
import { claveDia, esEventoValido, numeroDia, type EventoNuevo } from '@pia/datos/visitas';
import type pg from 'pg';
import { transaccionConSql } from '../../src/bd/documentos';
import { borrarVencidos } from '../../src/bd/vencidos';
import { depurarVisitas, insertarVisita, leerDepuraciones, leerPaginaVisitas, listarDias, type CursorVisitas } from '../../src/bd/visitas';
import { baseMigrada, poolDeGrupo } from './base-pruebas';

const VISTA: EventoNuevo = { tipo: 'vista', visitante: 'a'.repeat(22), sesion: 'b'.repeat(22), n: 1, ruta: '/es/', idioma: 'es' };
const COMPLETO: EventoNuevo = {
  ...VISTA, tipo: 'busqueda', n: 100_000, ruta: '/quc/vehiculos/', idioma: 'quc', nuevo: false, referente: 'www.google.com', utm_fuente: 'whats_app', utm_medio: 'a+b',
  utm_campana: 'x.1', dispositivo: 'movil', navegador: 'samsung', sistema: 'android', pantalla: '390x844', ventana: '390x700', zona_horaria: 'America/Guatemala',
  lengua: 'es-GT', ms_anterior: 0, placa: 'MO-123ABC', resultado: 'no_encontrada', origen: 'voz', detalle: 'a:b_c.d-1', ms: 86_400_000
};
const leerVisitas = async (pool: pg.Pool, desde: number, hasta: number) => (await leerPaginaVisitas(pool, desde, hasta)).eventos;
const validacion = (err: unknown) => err instanceof ErrorDatos && err.codigo === 'validacion';

describe('visitas', () => {
  let bd: pg.Pool;
  let publico: pg.Pool;
  let panel: pg.Pool;
  const hoy = () => numeroDia(Date.now());
  /** Mueve lo guardado hoy a otro día (la aplicación no puede: no tiene permiso para actualizar). */
  const envejecer = (dias: number) => bd.query('UPDATE pia_visitas SET dia = dia - $1 WHERE dia = $2', [dias, hoy()]);
  before(async () => {
    bd = await baseMigrada();
    publico = poolDeGrupo('pia_lectura_publica');
    panel = poolDeGrupo('pia_panel');
  });
  beforeEach(() => bd.query('TRUNCATE pia_visitas, pia_visitas_depuraciones'));
  after(async () => { await Promise.all([publico.end(), panel.end()]); await bd.end(); });

  it('el sitio agrega y el panel lee el mismo evento, con hora, día y clave del servidor', async () => {
    assert.ok(esEventoValido(COMPLETO, { sinTs: true }));
    await insertarVisita(publico, VISTA, { ip: null });
    await insertarVisita(publico, COMPLETO, { ip: '2001:db8::1' });
    const leidos = await leerVisitas(panel, hoy(), hoy());
    const sinServidor = leidos.map(({ id, dia, ts, ...e }) => {
      assert.match(id, /^[A-Za-z0-9_-]{20}$/);
      assert.equal(dia, claveDia(ts));
      assert.ok(Math.abs(Date.now() - ts) < 5000 && Number.isInteger(ts));
      return e;
    }).sort((a, b) => a.n - b.n);
    // Los campos que el evento no trae no aparecen como null.
    assert.deepStrictEqual(sinServidor, [VISTA, { ...COMPLETO, ip: '2001:db8::1' }]);
    assert.ok(leidos.every((e) => esEventoValido((({ id: _i, dia: _d, ip: _p, ...x }) => x)(e))));
    assert.deepEqual(await listarDias(panel), [claveDia(Date.now())]);
  });

  it('la tabla repite la validación del servidor', async () => {
    const malos: Partial<Record<keyof EventoNuevo, unknown>>[] = [
      { tipo: 'otro' }, { visitante: 'corto' }, { n: 0 }, { n: 100_001 }, { ruta: '/es/?correo=a' }, { idioma: 'fr' }, { placa: 'o-123abc' }, { ms: -1 },
      { ms: 86_400_001 }, { pantalla: '1x' }, { referente: 'https://x' }, { detalle: 'Á' }, { tipo: 'busqueda' }, { tipo: 'denuncia', placa: 'O-123ABC' }
    ];
    for (const m of malos) {
      const e = { ...VISTA, ...m } as EventoNuevo;
      assert.equal(esEventoValido(e, { sinTs: true }), false, JSON.stringify(m));
      await assert.rejects(insertarVisita(publico, e, { ip: null }), validacion, JSON.stringify(m));
    }
    await assert.rejects(insertarVisita(publico, VISTA, { ip: 'no-es-ip' }), validacion);
  });

  it('el panel no puede escribir visitas ni el sitio leerlas', async () => {
    await assert.rejects(insertarVisita(panel, VISTA, { ip: null }), { code: '42501' });
    await assert.rejects(leerVisitas(publico, 0, 99_999), { code: '42501' });
  });

  it('lee solo los días pedidos, en orden', async () => {
    for (const dias of [40, 35, 1, 0]) { await insertarVisita(publico, VISTA, { ip: null }); await envejecer(dias); }
    const claves = async (desde: number, hasta: number) => (await leerVisitas(panel, hoy() - desde, hoy() - hasta)).map((e) => Number(e.dia.slice(1)) - hoy());
    assert.deepEqual(await claves(40, 1), [-40, -35, -1]);
    assert.deepEqual(await claves(39, 35), [-35]);
  });

  it('por páginas trae cada evento una sola vez, aunque el corte caiga a mitad de un día', async () => {
    for (const dias of [2, 1, 1, 1, 0, 0]) { await insertarVisita(publico, VISTA, { ip: null }); await envejecer(dias); }
    const ids: string[] = [];
    const tamanos: number[] = [];
    let tras: CursorVisitas | null = null;
    do {
      const p = await leerPaginaVisitas(panel, hoy() - 2, hoy(), { tras, limite: 2 });
      ids.push(...p.eventos.map((e) => e.id));
      tamanos.push(p.eventos.length);
      tras = p.siguiente;
    } while (tras);
    assert.deepEqual(tamanos, [2, 2, 2]);
    assert.deepEqual([...ids].sort(), (await leerVisitas(panel, hoy() - 2, hoy())).map((e) => e.id).sort());
    // El cursor no abre días fuera del rango pedido.
    const fuera = await leerPaginaVisitas(panel, hoy(), hoy(), { tras: { dia: hoy() - 2, id: '' } });
    assert.equal(fuera.eventos.length, 2);
    assert.equal(fuera.siguiente, null);
  });

  it('depura los días anteriores y deja la marca en la misma transacción', async () => {
    for (const dias of [40, 40, 35, 31, 30, 0]) { await insertarVisita(publico, VISTA, { ip: null }); await envejecer(dias); }
    const clave = (dias: number) => `d${hoy() - dias}`;
    // Si lo que sigue en la transacción falla, no se borra ni se marca nada.
    await assert.rejects(transaccionConSql(panel, async (_t, sql) => { await depurarVisitas(sql, hoy() - 30, 'u1'); throw new Error('x'); }), /^Error: x$/);
    assert.equal((await listarDias(panel)).length, 5);
    assert.deepEqual(await transaccionConSql(panel, (_t, sql) => depurarVisitas(sql, hoy() - 34, 'u1')), [clave(40), clave(35)]);
    assert.deepEqual(await transaccionConSql(panel, (_t, sql) => depurarVisitas(sql, hoy() - 30, 'u2')), [clave(31)]);
    assert.deepEqual(await listarDias(panel), [clave(30), clave(0)]);
    assert.deepEqual((await leerDepuraciones(panel)).map(({ ts, ...m }) => { assert.ok(ts > 0); return m; }), [
      { dia: clave(31), por: 'u2' }, { dia: clave(35), por: 'u1' }, { dia: clave(40), por: 'u1' }
    ]);
    assert.deepEqual(await transaccionConSql(panel, (_t, sql) => depurarVisitas(sql, hoy() - 30, 'u3')), []);
  });

  it('nunca depura los últimos 30 días', async () => {
    for (const antesDe of [hoy() - 29, hoy(), 99_999, Number.NaN, 1.5]) {
      await assert.rejects(transaccionConSql(panel, (_t, sql) => depurarVisitas(sql, antesDe, 'u1')), validacion);
    }
  });
});

it('borrarVencidos quita enlaces vencidos y sesiones con más de una hora de vencidas', async () => {
  const bd = await baseMigrada();
  const panel = poolDeGrupo('pia_panel');
  try {
    await bd.query(`BEGIN;
      INSERT INTO pia_cuentas (uid, correo) VALUES ('u1', 'a@pia.test');
      INSERT INTO pia_users_roles (doc_id, email, display_name, role, modules, status, operator_index, updated_at_iso, updated_at)
        VALUES ('u1', 'a@pia.test', 'A', 'admin', '[]', 'active', 1, '', now());
      INSERT INTO pia_sesiones (token_hash, uid, vence) SELECT sha256(v::text::bytea), 'u1', now() + v FROM unnest(ARRAY['-2 hours', '-61 minutes', '-59 minutes', '1 hour']::interval[]) AS v;
      INSERT INTO pia_enlaces_contrasena (token_hash, uid, vence) SELECT sha256(v::text::bytea), 'u1', now() + v FROM unnest(ARRAY['-1 minute', '1 hour']::interval[]) AS v;
      COMMIT`);
    assert.deepEqual(await borrarVencidos(panel), { sesiones: 2, enlaces: 1 });
    assert.deepEqual(await borrarVencidos(panel), { sesiones: 0, enlaces: 0 });
  } finally {
    await panel.end();
    await bd.end();
  }
});
