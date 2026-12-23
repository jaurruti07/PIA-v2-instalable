import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import type pg from 'pg';
import { aplicarMigraciones, ErrorMigracion } from '../../src/bd/migrar';
import { carpetaRecurso } from '../../src/bd/recursos';
import { baseVacia } from './base-pruebas';

describe('migraciones', () => {
  let bd: pg.Pool;
  let carpeta: string;
  const INICIAL = '001_esquema_inicial.sql';
  const escribir = (nombre: string, sql: string) => writeFile(join(carpeta, nombre), sql);
  const tablas = async () => (await bd.query<{ t: string }>("SELECT tablename AS t FROM pg_tables WHERE schemaname = 'public'")).rows.map((r) => r.t);
  const falla = (mensaje: RegExp) => assert.rejects(aplicarMigraciones(bd, carpeta), (err) => err instanceof ErrorMigracion && mensaje.test(err.message));

  before(async () => { carpeta = await mkdtemp(join(tmpdir(), 'pia-migraciones-')); });
  beforeEach(async () => {
    await (bd as pg.Pool | undefined)?.end();
    bd = await baseVacia();
    await rm(carpeta, { recursive: true });
    await cp(carpetaRecurso('migraciones'), carpeta, { recursive: true });
  });
  after(async () => { await bd.end(); await rm(carpeta, { recursive: true }); });

  it('crea el esquema una sola vez; repetir no hace nada', async () => {
    assert.deepEqual(await aplicarMigraciones(bd, carpeta), [INICIAL]);
    const primera = (await bd.query('SELECT * FROM pia_migraciones')).rows;
    assert.deepEqual(await aplicarMigraciones(bd, carpeta), []);
    assert.deepEqual((await bd.query('SELECT * FROM pia_migraciones')).rows, primera);
  });

  it('dos a la vez: una aplica y la otra espera y no encuentra nada pendiente', async () => {
    const r = await Promise.all([aplicarMigraciones(bd, carpeta), aplicarMigraciones(bd, carpeta)]);
    assert.deepEqual(r.map((x) => x.length).sort(), [0, 1]);
  });

  it('aplica solo las nuevas, en orden', async () => {
    await aplicarMigraciones(bd, carpeta);
    await escribir('003_c.sql', 'INSERT INTO b VALUES (1);');
    await escribir('002_b.sql', 'CREATE TABLE b (x integer);');
    assert.deepEqual(await aplicarMigraciones(bd, carpeta), ['002_b.sql', '003_c.sql']);
  });

  it('detecta una migración aplicada que cambió, y no toca nada', async () => {
    await aplicarMigraciones(bd, carpeta);
    await escribir(INICIAL, `${await readFile(join(carpeta, INICIAL), 'utf8')}\n-- un cambio`);
    await escribir('002_b.sql', 'CREATE TABLE b (x integer);');
    await falla(/ya está aplicada y su contenido cambió/);
    assert.ok(!(await tablas()).includes('b'));
  });

  it('los saltos de línea de Windows no cuentan como cambio', async () => {
    await aplicarMigraciones(bd, carpeta);
    await escribir(INICIAL, (await readFile(join(carpeta, INICIAL), 'utf8')).replaceAll('\n', '\r\n'));
    assert.deepEqual(await aplicarMigraciones(bd, carpeta), []);
  });

  it('detecta una aplicada que ya no está y una nueva intercalada', async () => {
    await escribir('005_e.sql', 'CREATE TABLE e (x integer);');
    await aplicarMigraciones(bd, carpeta);
    await escribir('004_d.sql', 'CREATE TABLE d (x integer);');
    await falla(/migración nueva antes de 005_e\.sql/);
    await rm(join(carpeta, '004_d.sql'));
    await rm(join(carpeta, '005_e.sql'));
    await falla(/005_e\.sql, que este programa no trae/);
  });

  it('una que falla se deshace completa; las anteriores quedan y se puede reintentar', async () => {
    await escribir('002_b.sql', 'CREATE TABLE b (x integer);');
    await escribir('003_c.sql', 'CREATE TABLE c (x integer); SELECT 1/0;');
    await falla(/^No se aplicó 003_c\.sql: division by zero/);
    const hay = await tablas();
    assert.ok(hay.includes('b') && !hay.includes('c'));
    await escribir('003_c.sql', 'CREATE TABLE c (x integer);');
    assert.deepEqual(await aplicarMigraciones(bd, carpeta), ['003_c.sql']);
  });

  it('avisa si faltan los grupos de permisos', async () => {
    await escribir('002_b.sql', 'GRANT SELECT ON pia_vehiculos TO grupo_que_no_existe;');
    await falla(/debe correr antes bd\/roles\.sql/);
  });

  it('rechaza una carpeta vacía o un nombre fuera de formato', async () => {
    await escribir('2_b.sql', '');
    await falla(/Nombre de migración no válido: 2_b\.sql/);
    await rm(join(carpeta, '2_b.sql'));
    await rm(join(carpeta, INICIAL));
    await falla(/No hay migraciones/);
  });
});
