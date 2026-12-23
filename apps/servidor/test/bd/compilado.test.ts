// dist-servidor/ como la recibe TI: copiada a otra carpeta, sin node_modules, sin el repositorio alrededor.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type pg from 'pg';
import { baseVacia, URL_PRUEBAS } from './base-pruebas';

interface Salida { codigo: number; texto: string }
const correr = (args: string[], opciones: { cwd: string; env?: NodeJS.ProcessEnv }) => new Promise<Salida>((resolver) => {
  execFile(process.execPath, args, opciones, (err, stdout, stderr) => { resolver({ codigo: err ? Number(err.code) : 0, texto: stdout + stderr }); });
});

describe('dist-servidor/ fuera del repositorio', () => {
  let carpeta: string;
  let programas: string;
  let bd: pg.Pool;
  // Entorno mínimo y otra carpeta de trabajo: nada del repositorio ayuda a encontrar los archivos.
  const comando = (nombre: string, ...args: string[]) => correr([join(programas, `${nombre}.mjs`), ...args], {
    cwd: carpeta, env: { PIA_BD_MIGRACIONES_URL: URL_PRUEBAS, PIA_BD_ADMIN_URL: URL_PRUEBAS }
  });
  before(async () => {
    bd = await baseVacia();
    carpeta = await mkdtemp(join(tmpdir(), 'pia-compilado-'));
    programas = join(carpeta, 'copia con espacios');
    await mkdir(programas);
    const r = await correr([fileURLToPath(new URL('../../scripts/compilar.mjs', import.meta.url)), programas], { cwd: carpeta });
    assert.equal(r.codigo, 0, r.texto);
  });
  after(async () => { await bd.end(); await rm(carpeta, { recursive: true }); });

  it('trae un programa por comando, las migraciones, la semilla y roles.sql', async () => {
    const comandos = (await readdir(new URL('../../src/cli', import.meta.url))).map((n) => n.replace('.ts', '.mjs'));
    assert.deepEqual((await readdir(programas)).filter((n) => !n.endsWith('.map')).sort(), [...comandos, 'migraciones', 'roles.sql', 'semilla', 'servidor.mjs'].sort());
    const semilla = await readdir(join(programas, 'semilla'));
    assert.deepEqual([semilla.length, semilla.filter((n) => !n.endsWith('.json') || n.startsWith('chatbot_'))], [15, []]);
  });

  it('migrar, cargar-semilla, cargar-vehiculos, importar-respaldo y depurar funcionan', async () => {
    const bien = async (esperado: RegExp, nombre: string, ...args: string[]) => {
      const r = await comando(nombre, ...args);
      assert.equal(r.codigo, 0, r.texto);
      assert.match(r.texto, esperado);
    };
    await bien(/Migraciones aplicadas: 001_esquema_inicial\.sql/, 'migrar');
    await bien(/ya está al día/, 'migrar');
    await bien(/Contenido inicial cargado/, 'cargar-semilla');
    const flota = join(carpeta, 'flota.json');
    await writeFile(flota, JSON.stringify({
      generado: '2026-12-16', instituciones: [{ sigla: 'MINFIN', nombre: 'Ministerio de Finanzas Públicas' }],
      vehiculos: [{ placa: 'O-001BBB', tipo_placa: 'O', institucion_sigla: 'MINFIN', institucion_nombre: 'Ministerio de Finanzas Públicas' }]
    }));
    await bien(/Quedan en la base: +1 /, 'cargar-vehiculos', flota, '--reemplazar');
    const respaldo = (await readdir(carpeta)).find((n) => n.startsWith('flota-anterior-')) ?? '';
    await bien(/pia_vehiculos +30/, 'importar-respaldo', join(carpeta, respaldo), '--reemplazar');
    await bien(/Vencidos borrados/, 'depurar');
  });

  it('un error de uso o de configuración sale con código 1 y sin traza', async () => {
    for (const [nombre, args, esperado] of [
      ['cargar-semilla', [], /ya tiene contenido/], ['cargar-vehiculos', [], /Uso: cargar-vehiculos/], ['migrar', ['--borrar'], /Uso: migrar/], ['servidor', [], /PIA_BD_PUBLICO_URL/]
    ] as const) {
      const r = await comando(nombre, ...args);
      assert.equal(r.codigo, 1, nombre);
      assert.match(r.texto, esperado);
      assert.doesNotMatch(r.texto, /\n\s+at /);
    }
  });
});
