// Prepara las bases de las pruebas e2e y arranca un servidor del PIA por lote (tests/e2e/lotes.ts), con los
// programas compilados que se entregan (dist-servidor/). Lo arranca y lo detiene Playwright (webServer).
//
// 1. Vacía la base modelo y la prepara como en una instalación: roles.sql, migrar, cargar-semilla y
//    cargar-vehiculos.
// 2. Copia el modelo a la base de cada lote.
// 3. Arranca los servidores. El último empieza cuando los demás ya responden: si responde él, están todos.
//
// Cada servidor entra a su base con los permisos de los grupos `pia_lectura_publica` y `pia_panel`, no con
// los del dueño: una operación que el instalado no podría hacer tampoco funciona aquí.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { BASE_MODELO, LOTES, REMITENTE, origenPanel, origenPublico, urlBase, type Lote } from './lotes';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SERVIDOR = path.join(RAIZ, 'dist-servidor');
/** Ocho vehículos por letra: las búsquedas por inicio de placa pasan de una página, como con la flota real. */
const VEHICULOS_POR_LETRA = 8;
const ESPERA_ARRANQUE_MS = 20_000;
/** Las pruebas entran y consultan mucho más rápido que una persona, todas desde la misma dirección. */
const SIN_LIMITE = '1000000';

const lotes = Object.values(LOTES);

function entorno(propias: Record<string, string>): Record<string, string> {
  return { PATH: process.env.PATH ?? '', ...propias };
}

/** Corre un comando de dist-servidor/ y espera a que termine; su salida solo se muestra si falla. */
async function correr(comando: string, args: readonly string[]): Promise<void> {
  const p = spawn(process.execPath, [path.join(SERVIDOR, `${comando}.mjs`), ...args], {
    cwd: RAIZ, env: entorno({ PIA_BD_MIGRACIONES_URL: urlBase(BASE_MODELO) }), stdio: ['ignore', 'pipe', 'pipe']
  });
  let salida = '';
  for (const s of [p.stdout, p.stderr]) s.on('data', (d: Buffer) => { salida += d.toString(); });
  const codigo = await new Promise((listo) => { p.on('close', listo); });
  if (codigo !== 0) throw new Error(`${comando} terminó con código ${String(codigo)}:\n${salida}`);
}

async function conBase<T>(base: string, fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const c = new pg.Client({ connectionString: urlBase(base) });
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

/** La flota de prueba versionada (4 vehículos que las pruebas buscan) y otros inventados, para tener volumen. */
async function flota(): Promise<string> {
  const base = JSON.parse(await readFile(path.join(RAIZ, 'tests', 'fixtures', 'vehiculos-publicos.fixture.json'), 'utf8')) as {
    vehiculos: Record<string, unknown>[];
  };
  const [modelo] = base.vehiculos;
  const letras = [...'BCDFGHJKLMNPQRSTVWXYZ'];
  const inventados = letras.flatMap((letra) => Array.from({ length: VEHICULOS_POR_LETRA }, (_, i) => {
    const numero = `${900 + i}${letra}QX`;
    return { ...modelo, placa: `O-${numero}`, tipo_placa: 'O', numero_placa: numero, linea: 'DE PRUEBA' };
  }));
  return JSON.stringify({ ...base, vehiculos: [...base.vehiculos, ...inventados] });
}

async function prepararModelo(): Promise<void> {
  await conBase('postgres', async (c) => {
    const { rowCount } = await c.query('SELECT 1 FROM pg_database WHERE datname = $1', [BASE_MODELO]);
    if (!rowCount) await c.query(`CREATE DATABASE ${BASE_MODELO}`);
  });
  await conBase(BASE_MODELO, async (c) => {
    await c.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
    await c.query(await readFile(path.join(SERVIDOR, 'roles.sql'), 'utf8'));
  });
  await correr('migrar', []);
  await correr('cargar-semilla', []);
  const carpeta = await mkdtemp(path.join(tmpdir(), 'pia-e2e-'));
  try {
    const archivo = path.join(carpeta, 'vehiculos_publicos.json');
    await writeFile(archivo, await flota());
    await correr('cargar-vehiculos', [archivo, '--reemplazar']);
  } finally {
    await rm(carpeta, { recursive: true, force: true });
  }
}

async function copiarModelo(): Promise<void> {
  await conBase('postgres', async (c) => {
    for (const { base } of lotes) {
      await c.query(`DROP DATABASE IF EXISTS ${base} WITH (FORCE)`);
      await c.query(`CREATE DATABASE ${base} TEMPLATE ${BASE_MODELO}`);
    }
  });
}

/** La base del lote con los permisos de un grupo (`options=-c role=…`). */
function urlGrupo(base: string, grupo: string): string {
  const u = new URL(urlBase(base));
  u.searchParams.set('options', `-c role=${grupo}`);
  return u.href;
}

function arrancar(l: Lote): ChildProcess {
  return spawn(process.execPath, [path.join(SERVIDOR, 'servidor.mjs')], {
    cwd: RAIZ,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: entorno({
      PIA_BD_PUBLICO_URL: urlGrupo(l.base, 'pia_lectura_publica'),
      PIA_BD_ADMIN_URL: urlGrupo(l.base, 'pia_panel'),
      PIA_PUERTO_PUBLICO: String(l.puertoPublico),
      PIA_PUERTO_PANEL: String(l.puertoPanel),
      PIA_ORIGEN_PANEL: origenPanel(l),
      PIA_COOKIE_INSEGURA: '1',
      PIA_CARPETA_PUBLICO: l.carpetaPublico,
      ...(l.puertoCorreo ? { PIA_SMTP_URL: `smtp://127.0.0.1:${l.puertoCorreo}`, PIA_CORREO_REMITENTE: REMITENTE } : {}),
      PIA_LIMITE_PLACAS: SIN_LIMITE, PIA_LIMITE_VISITAS: SIN_LIMITE, PIA_LIMITE_GENERAL: SIN_LIMITE, PIA_LIMITE_INGRESOS: SIN_LIMITE
    })
  });
}

async function esperar(l: Lote): Promise<void> {
  const limite = Date.now() + ESPERA_ARRANQUE_MS;
  while (Date.now() < limite) {
    const responde = await fetch(`${origenPublico(l)}/api/salud`).then((r) => r.ok, () => false);
    if (responde) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`El servidor del lote ${l.nombre} no respondió en ${ESPERA_ARRANQUE_MS / 1000} s.`);
}

const procesos: ChildProcess[] = [];
let deteniendo = false;

async function detener(codigo: number): Promise<void> {
  if (deteniendo) return;
  deteniendo = true;
  await Promise.all(procesos.map((p) => new Promise<void>((listo) => {
    if (p.exitCode !== null || p.signalCode !== null) { listo(); return; }
    p.on('exit', () => { listo(); });
    p.kill('SIGTERM');
  })));
  process.exit(codigo);
}

process.on('SIGTERM', () => { void detener(0); });
process.on('SIGINT', () => { void detener(0); });

function agregar(l: Lote): void {
  const p = arrancar(l);
  procesos.push(p);
  p.on('exit', (codigo) => {
    if (deteniendo) return;
    console.error(`[e2e] El servidor del lote ${l.nombre} se detuvo (código ${String(codigo)}).`);
    void detener(1);
  });
}

try {
  const faltan = ['dist-servidor/servidor.mjs', 'dist-admin/index.html', ...new Set(lotes.map((l) => `${l.carpetaPublico}/index.html`))]
    .filter((f) => !existsSync(path.join(RAIZ, f)));
  if (faltan.length) throw new Error(`Falta compilar (npm run test:e2e:compilar): ${faltan.join(', ')}.`);
  await prepararModelo();
  await copiarModelo();
  const ultimo = lotes.at(-1);
  if (!ultimo) throw new Error('No hay lotes.');
  const primeros = lotes.slice(0, -1);
  primeros.forEach(agregar);
  await Promise.all(primeros.map(esperar));
  agregar(ultimo);
} catch (err) {
  console.error(`[e2e] ${err instanceof Error ? err.message : String(err)}`);
  await detener(1);
}
