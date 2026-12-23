// El servidor y el comando crear-usuario como procesos de verdad, con el entorno que se les da al instalar.
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Config } from '../src/config';
import { iniciarServidor } from '../src/servidor';
import { contrasenaNueva, prepararEntorno, type Entorno } from './apoyo';

const RAIZ = fileURLToPath(new URL('../../../', import.meta.url));
let e: Entorno;
let env: NodeJS.ProcessEnv = {};
before(async () => {
  e = await prepararEntorno();
  const deGrupo = (grupo: string) => {
    const u = new URL(process.env.PIA_BD_PRUEBAS_URL ?? '');
    u.searchParams.set('options', `-c role=${grupo}`);
    return u.href;
  };
  env = {
    PATH: process.env.PATH, PIA_BD_PUBLICO_URL: deGrupo('pia_lectura_publica'), PIA_BD_ADMIN_URL: deGrupo('pia_panel'),
    PIA_ORIGEN_PANEL: e.config.origenPanel, PIA_CARPETA_PUBLICO: e.config.carpetaPublico, PIA_CARPETA_PANEL: e.config.carpetaPanel
  };
});
after(async () => { await e.cerrar(); });

interface Salida { codigo: number | null; salida: string; errores: string }
function lanzar(programa: string, args: string[], entorno: NodeJS.ProcessEnv): { proceso: ChildProcess; fin: Promise<Salida>; texto: () => string } {
  const p = spawn(process.execPath, ['--import', 'tsx', `apps/servidor/src/${programa}`, ...args], { cwd: RAIZ, env: entorno });
  let [salida, errores] = ['', ''];
  p.stdout.on('data', (d: Buffer) => { salida += d.toString(); });
  p.stderr.on('data', (d: Buffer) => { errores += d.toString(); });
  return { proceso: p, texto: () => salida, fin: new Promise((listo) => { p.on('close', (codigo) => { listo({ codigo, salida, errores }); }); }) };
}
const crearUsuario = (...args: string[]) => lanzar('cli/crear-usuario.ts', args, env).fin;
const TRAZA = /\n\s+at /;

describe('crear-usuario', () => {
  const enlaceDe = (r: Salida) => /#token=([A-Za-z0-9_-]{43})\n/.exec(r.salida)?.[1];
  const definir = (token: string | undefined, nueva: string) => e.pedirPanel('/api/admin/contrasena/definir', { metodo: 'POST', cuerpo: { token, nueva } });

  it('crea al primer administrador, que define su contraseña con el enlace y entra', async () => {
    const correo = 'primera@pruebas.invalid';
    const r = await crearUsuario('--correo', correo, '--nombre', 'Administración', '--rol', 'admin', '--responsable', 'ti@pruebas.invalid');
    assert.equal(r.codigo, 0, r.errores);
    const contrasena = contrasenaNueva();
    assert.equal((await definir(enlaceDe(r), contrasena)).estado, 204);
    assert.ok(await e.entrar({ uid: '', correo, contrasena }));
    const { rows } = await e.bd.query<{ details: string; user_role: string }>("SELECT details, user_role FROM pia_audit_logs WHERE user_oid = 'script-crear-usuario'");
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.user_role, 'script');
    assert.match(rows[0].details, /Responsable: ti@pruebas\.invalid/);

    const repetido = await crearUsuario('--correo', correo.toUpperCase(), '--nombre', 'Otra', '--rol', 'admin');
    assert.equal(repetido.codigo, 1);
    assert.doesNotMatch(repetido.errores, TRAZA);
    assert.equal(enlaceDe(repetido), undefined);

    const otro = await crearUsuario('--correo', correo, '--restablecer');
    assert.equal(otro.codigo, 0, otro.errores);
    assert.equal((await definir(enlaceDe(otro), contrasenaNueva())).estado, 204);
  });

  it('un argumento mal puesto sale con código 1 y dice cuál', async () => {
    const casos: [string[], RegExp][] = [
      [['--correo', 'x@pruebas.invalid', '--nombre', 'Operación', '--rol', 'data_operator'], /--modulos/],
      [['--correo', 'x@pruebas.invalid', '--nombre', 'Operación', '--rol', 'jefe'], /--rol/],
      [['--contrasena', 'x'], /Argumentos no válidos/]
    ];
    for (const [r, mensaje] of await Promise.all(casos.map(async ([args, m]) => [await crearUsuario(...args), m] as const))) {
      assert.equal(r.codigo, 1);
      assert.match(r.errores, mensaje);
      assert.doesNotMatch(r.errores, TRAZA);
    }
    assert.equal((await e.bd.query("SELECT 1 FROM pia_users_roles WHERE email = 'x@pruebas.invalid'")).rowCount, 0);
  });
});

describe('servidor', () => {
  it('sin configuración, o sin los sitios compilados, no arranca y dice por qué', async () => {
    const [vacio, sinSitio] = await Promise.all([
      lanzar('index.ts', [], { PATH: env.PATH }).fin, lanzar('index.ts', [], { ...env, PIA_CARPETA_PANEL: '/no/existe' }).fin
    ]);
    assert.equal(vacio.codigo, 1);
    assert.match(vacio.errores, /PIA_BD_PUBLICO_URL: falta/);
    assert.equal(sinSitio.codigo, 1);
    assert.match(sinSitio.salida, /PIA_CARPETA_PANEL/);
  });

  it('con una cuenta de base que puede más de lo que le toca no arranca, aunque las dos direcciones sean distintas', async () => {
    const duena = process.env.PIA_BD_PRUEBAS_URL ?? '';
    const r = await lanzar('index.ts', [], { ...env, NODE_ENV: 'production', PIA_BD_ADMIN_URL: duena, PIA_BD_PUBLICO_URL: `${duena}?application_name=x` }).fin;
    assert.equal(r.codigo, 1);
    for (const variable of ['PIA_BD_PUBLICO_URL', 'PIA_BD_ADMIN_URL']) assert.match(r.errores, new RegExp(`${variable}: esa cuenta de la base tiene permisos de más`));
    assert.ok(!(r.errores + r.salida).includes(new URL(duena).password));
    assert.doesNotMatch(r.salida, /servidor-listo/);
  });

  it('en pruebas locales solo avisa; y si la base aún no responde, arranca y lo deja anotado', async () => {
    const duena = process.env.PIA_BD_PRUEBAS_URL ?? '';
    const eventos = async (cambios: Partial<Config>): Promise<string[]> => {
      const lista: string[] = [];
      const s = await iniciarServidor({ ...e.config, ...cambios }, (_nivel, evento) => { lista.push(evento); });
      await s.detener();
      return lista;
    };
    assert.ok((await eventos({ bdPublicoUrl: duena, bdAdminUrl: duena, sinTls: true })).includes('cuentas-con-permisos-de-mas'));
    const apagada = 'postgres://nadie@127.0.0.1:1/nada';
    assert.ok((await eventos({ bdPublicoUrl: apagada, bdAdminUrl: apagada })).includes('permisos-sin-comprobar'));
  });

  it('atiende los dos puertos y con SIGTERM termina la solicitud en curso y sale con código 0', async () => {
    const [publico, panel] = [18_480, 18_481];
    const s = lanzar('index.ts', [], { ...env, PIA_PUERTO_PUBLICO: String(publico), PIA_PUERTO_PANEL: String(panel) });
    try {
      while (!s.texto().includes('servidor-listo')) {
        assert.equal(s.proceso.exitCode, null, s.texto());
        await new Promise((listo) => { setTimeout(listo, 50); });
      }
      for (const puerto of [publico, panel]) assert.equal((await fetch(`http://127.0.0.1:${puerto}/api/salud`)).status, 200);
      // El ingreso tarda lo que el cálculo de la contraseña: la señal llega a la mitad.
      const enCurso = fetch(`http://127.0.0.1:${panel}/api/admin/sesion`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-pia-panel': '1', origin: e.config.origenPanel },
        body: JSON.stringify({ correo: 'nadie@pruebas.invalid', contrasena: contrasenaNueva() })
      });
      await new Promise((listo) => { setTimeout(listo, 60); });
      const senal = Date.now();
      s.proceso.kill('SIGTERM');
      assert.equal((await enCurso).status, 401);
      const { codigo, salida, errores } = await s.fin;
      assert.ok(Date.now() - senal < 5_000, 'no espera a las conexiones que ya no piden nada');
      assert.equal(codigo, 0, errores);
      assert.match(salida, /"evento":"detenido"/);
      for (const linea of salida.trim().split('\n')) assert.doesNotThrow(() => JSON.parse(linea) as unknown);
      await assert.rejects(fetch(`http://127.0.0.1:${panel}/api/salud`));
    } finally {
      s.proceso.kill('SIGKILL');
    }
  });
});
