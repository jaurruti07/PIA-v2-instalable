// Entorno de las pruebas del servidor: las dos aplicaciones reales en puertos libres, contra PostgreSQL, con
// los permisos de base del servidor (pia_panel y pia_lectura_publica, no el dueño), un reloj que se adelanta
// y el registro y los correos a la vista. Las contraseñas se generan en cada corrida.
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { Express } from 'express';
import type pg from 'pg';
import { crearAppPanel } from '../src/admin/app';
import { cargarSemilla } from '../src/bd/semilla';
import type { Config } from '../src/config';
import { crearAppPublica } from '../src/publico/app';
import { calcularHash } from '../src/seguridad/contrasenas';
import type { Mensaje } from '../src/seguridad/correo';
import { crearRegistro } from '../src/seguridad/registro';

process.env.PIA_BD_PRUEBAS_URL ??= 'postgres://pia:pia_pruebas_local@127.0.0.1:55432/pia_servidor';
const { baseMigrada, poolDeGrupo } = await import('./bd/base-pruebas');

export const ORIGEN = 'https://panel.pruebas.invalid';
export const COOKIE = '__Host-pia_sesion';
export const MINUTO = 60_000;

/** Contraseña de esta corrida: cumple la política y no está escrita en ningún archivo. */
export const contrasenaNueva = () => `Ñ${randomBytes(12).toString('hex')}7a`;

const SITIO = {
  'index.html': '<!doctype html><title>inicio</title>',
  '404.html': '<!doctype html><title>no está</title>',
  'es/index.html': '<!doctype html><title>es</title>',
  '_next/static/a1b2.js': 'export {};',
  'img/logo.png': 'png',
  'sw.js': '// sw',
  'manifest.webmanifest': '{}',
  'vendor/tesseract/worker.min.js': '// worker',
  '.oculto': 'contenido-oculto',
  '.carpeta/dato.txt': 'contenido-oculto'
};

async function crearSitio(): Promise<string> {
  const raiz = await mkdtemp(join(tmpdir(), 'pia-sitio-'));
  for (const [ruta, contenido] of Object.entries(SITIO)) {
    await mkdir(dirname(join(raiz, ruta)), { recursive: true });
    await writeFile(join(raiz, ruta), contenido);
  }
  return raiz;
}

function escuchar(app: Express): Promise<Server> {
  const s = createServer(app);
  return new Promise((listo) => { s.listen(0, '127.0.0.1', () => { listo(s); }); });
}

export interface Respuesta { estado: number; cuerpo: unknown; texto: string; encabezados: Headers; cookie: string | null }
interface ErrorHttp { codigo: string; mensaje: string; campos: Record<string, string> }

/** `{"error": …}` de una respuesta. */
export function errorDe(r: Respuesta): ErrorHttp {
  const e = (r.cuerpo as { error?: ErrorHttp } | null)?.error;
  if (!e) throw new Error(`Se esperaba un error y llegó ${r.estado}: ${r.texto.slice(0, 200)}`);
  return e;
}

export interface OpcionesPedido {
  metodo?: string; cuerpo?: unknown; crudo?: string; token?: string | undefined; encabezados?: Record<string, string | undefined>;
}

async function pedir(base: string, ruta: string, porOmision: Record<string, string>, o: OpcionesPedido): Promise<Respuesta> {
  const metodo = o.metodo ?? 'GET';
  const encabezados = new Headers(porOmision);
  if (o.token) encabezados.set('cookie', `otra=1; ${COOKIE}=${o.token}`);
  for (const [k, v] of Object.entries(o.encabezados ?? {})) {
    if (v === undefined) encabezados.delete(k);
    else encabezados.set(k, v);
  }
  const r = await fetch(base + ruta, {
    method: metodo, headers: encabezados, redirect: 'manual',
    ...(metodo === 'GET' || metodo === 'HEAD' ? {} : { body: o.crudo ?? JSON.stringify(o.cuerpo ?? {}) })
  });
  const texto = await r.text();
  let cuerpo: unknown = null;
  try { cuerpo = JSON.parse(texto); } catch { /* no es JSON */ }
  const puesta = r.headers.getSetCookie().find((c) => c.startsWith(`${COOKIE}=`));
  return { estado: r.status, cuerpo, texto, encabezados: r.headers, cookie: puesta ?? null };
}

/** Identificador que quedó en la cookie de una respuesta ('' si la borró). */
export function tokenDeCookie(r: Respuesta): string {
  if (!r.cookie) throw new Error(`La respuesta no pone la cookie: ${r.estado} ${r.texto}`);
  return r.cookie.slice(COOKIE.length + 1).split(';')[0] ?? '';
}

export interface UsuarioPrueba { uid: string; correo: string; contrasena: string }
export interface OpcionesUsuario {
  rol?: 'admin' | 'data_operator'; modulos?: string[]; estado?: string; nombre?: string; indice?: number; sinContrasena?: boolean;
}
export interface Entorno {
  /** Conexión del dueño de la base: para preparar y comprobar. */
  bd: pg.Pool;
  publico: string;
  panel: string;
  config: Config;
  reloj: { avanzar: (ms: number) => void; ahora: () => number };
  registro: Record<string, unknown>[];
  correos: Mensaje[];
  /** Hace que el siguiente correo falle. */
  fallarCorreo: () => void;
  terminarTareas: () => Promise<void>;
  pedirPublico: (ruta: string, o?: OpcionesPedido) => Promise<Respuesta>;
  pedirPanel: (ruta: string, o?: OpcionesPedido) => Promise<Respuesta>;
  operar: (metodo: string, args: unknown[], token: string | undefined) => Promise<Respuesta>;
  usuario: (o?: OpcionesUsuario) => Promise<UsuarioPrueba>;
  /** Ingresa por la ruta del panel; devuelve el identificador de la cookie. */
  entrar: (u: UsuarioPrueba) => Promise<string>;
  /** Entradas de bitácora de una acción, de la más antigua a la más nueva. */
  bitacora: (accion: string) => Promise<Record<string, unknown>[]>;
  cerrar: () => Promise<void>;
}

let numero = 0;

export async function prepararEntorno({ semilla = false, conCorreo = false, config: cambios = {} }: {
  semilla?: boolean; conCorreo?: boolean; config?: Partial<Config>;
} = {}): Promise<Entorno> {
  const bd = await baseMigrada();
  if (semilla) await cargarSemilla(bd);
  const poolPanel = poolDeGrupo('pia_panel');
  const poolPublico = poolDeGrupo('pia_lectura_publica');
  const carpeta = await crearSitio();
  const config: Config = {
    bdPublicoUrl: '', bdAdminUrl: '', puertoPublico: 0, puertoPanel: 0, escuchar: '127.0.0.1', proxies: 0,
    origenPanel: ORIGEN, smtpUrl: null, correoRemitente: null, guardarIp: false, sinTls: false,
    carpetaPublico: carpeta, carpetaPanel: carpeta,
    limites: { placas: 100_000, visitas: 100_000, general: 100_000, ingresos: 100_000 }, ...cambios
  };
  const registro: Record<string, unknown>[] = [];
  const anotar = crearRegistro((l) => { registro.push(JSON.parse(l) as Record<string, unknown>); });
  const correos: Mensaje[] = [];
  let falla = false;
  let desfase = 0;
  const ahora = () => Date.now() + desfase;
  const { app, terminarTareas } = crearAppPanel({
    pool: poolPanel, config, registro: anotar, ahora,
    enviarCorreo: conCorreo ? (m) => {
      if (falla) { falla = false; return Promise.reject(new Error('el SMTP no responde')); }
      correos.push(m);
      return Promise.resolve();
    } : null
  });
  const servidores = [await escuchar(crearAppPublica({ pool: poolPublico, config, registro: anotar })), await escuchar(app)];
  const [publico = '', panel = ''] = servidores.map((s) => `http://127.0.0.1:${(s.address() as AddressInfo).port}`);
  const contrasena = contrasenaNueva();
  let hash: string | null = null;

  const pedirPanel = (ruta: string, o: OpcionesPedido = {}) =>
    pedir(panel, ruta, { 'content-type': 'application/json', 'x-pia-panel': '1', origin: ORIGEN }, o);
  return {
    bd, publico, panel, config, registro, correos, terminarTareas, pedirPanel,
    reloj: { avanzar(ms) { desfase += ms; }, ahora },
    fallarCorreo() { falla = true; },
    pedirPublico: (ruta, o = {}) => pedir(publico, ruta, { 'content-type': 'text/plain' }, o),
    operar: (metodo, args, token) => pedirPanel(`/api/admin/operaciones/${metodo}`, { metodo: 'POST', cuerpo: { args }, token }),
    async usuario({ rol = 'data_operator', modulos = [], estado = 'active', nombre, indice, sinContrasena = false } = {}) {
      numero += 1;
      const n = numero;
      const uid = `prueba-${n}`;
      const correo = `persona${n}@pruebas.invalid`;
      if (!sinContrasena) hash ??= await calcularHash(contrasena);
      await bd.query(
        `INSERT INTO pia_users_roles (doc_id, email, display_name, role, modules, status, operator_index, updated_at_iso, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, '', now())`, [uid, correo, nombre ?? `Prueba ${n}`, rol, JSON.stringify(modulos), estado, indice ?? 500 + n]);
      await bd.query('INSERT INTO pia_cuentas (uid, correo, hash) VALUES ($1, $2, $3)', [uid, correo, sinContrasena ? null : hash]);
      return { uid, correo, contrasena };
    },
    async entrar({ correo, contrasena: clave }) {
      const r = await pedirPanel('/api/admin/sesion', { metodo: 'POST', cuerpo: { correo, contrasena: clave } });
      if (r.estado !== 200) throw new Error(`No se pudo entrar: ${r.estado} ${r.texto}`);
      return tokenDeCookie(r);
    },
    async bitacora(accion) {
      return (await bd.query<Record<string, unknown>>('SELECT * FROM pia_audit_logs WHERE action = $1 ORDER BY updated_at, doc_id', [accion])).rows;
    },
    async cerrar() {
      await terminarTareas();
      for (const s of servidores) {
        s.closeAllConnections();
        await new Promise((listo) => { s.close(listo); });
      }
      await Promise.all([poolPanel.end(), poolPublico.end(), bd.end()]);
      await rm(carpeta, { recursive: true, force: true });
    }
  };
}
