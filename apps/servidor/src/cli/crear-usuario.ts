// crear-usuario: alta de un usuario del panel desde el servidor. Es la forma de crear al PRIMER
// administrador y el respaldo si nadie puede entrar al panel (los demás se crean en Usuarios > Nuevo
// usuario). Nadie elige la contraseña: el comando imprime un enlace de un solo uso.
//
//   crear-usuario --correo jefa@cnc.gob.gt --nombre "Administración CNC" --rol admin
//   crear-usuario --correo datos@cnc.gob.gt --nombre "Unidad de Datos" --rol data_operator --modulos vehiculos,audit
//   crear-usuario --correo jefa@cnc.gob.gt --restablecer
//
// Usa PIA_BD_ADMIN_URL y PIA_ORIGEN_PANEL. En la bitácora firma el comando, no una persona; quién lo corrió
// va en el detalle (--responsable).
import { parseArgs } from 'node:util';
import { ErrorDatos, MODULOS_ASIGNABLES, normalizarCorreo } from '@pia/datos/admin';
import type pg from 'pg';
import { crearCuentaConEnlace, crearEnlaceRestablecer } from '../admin/cuentas';
import { decir } from '../bd/comando';
import { crearPool, errorDeBase } from '../bd/conexion';
import { ErrorComando } from '../bd/contenido';
import { ErrorConfig, leerConfigCuentas } from '../config';
import { enlaceNuevo } from '../seguridad/enlaces';

const AYUDA = `Uso: crear-usuario --correo <correo> --nombre <texto> --rol admin|data_operator [opciones]
     crear-usuario --correo <correo> --restablecer

  --correo <correo>         correo con el que la persona entra al panel
  --nombre <texto>          nombre o dependencia (2 a 200 caracteres)
  --rol admin|data_operator
  --modulos a,b | todos     obligatorio para data_operator. Módulos: ${MODULOS_ASIGNABLES.map((m) => m.clave).join(', ')}
  --responsable <correo>    quién corre el comando; queda en la bitácora
  --restablecer             enlace nuevo para una cuenta que ya existe (anula los anteriores)
  --ayuda`;

const AUTOR = Object.freeze({ uid: 'script-crear-usuario', email: 'Script de administración (crear-usuario)', role: 'script' });
const OPCION_DE_CAMPO: Readonly<Record<string, string>> = { email: '--correo', nombre: '--nombre', rol: '--rol', modulos: '--modulos' };

function leerArgumentos() {
  try {
    return parseArgs({
      options: {
        correo: { type: 'string' }, nombre: { type: 'string' }, rol: { type: 'string' }, modulos: { type: 'string' },
        responsable: { type: 'string' }, restablecer: { type: 'boolean' }, ayuda: { type: 'boolean' }
      }
    }).values;
  } catch {
    throw new ErrorComando(`Argumentos no válidos.\n${AYUDA}`);
  }
}
type Argumentos = ReturnType<typeof leerArgumentos>;

function leerModulos({ rol, modulos }: Argumentos): { modulos: string[]; todosLosModulos: boolean } {
  if (rol === 'admin') {
    if (modulos !== undefined) throw new ErrorComando('--modulos no aplica al rol admin: la administración tiene todos.');
    return { modulos: [], todosLosModulos: false };
  }
  if (rol === 'data_operator' && !modulos) {
    throw new ErrorComando('Para data_operator indique --modulos (separados por comas) o --modulos todos.');
  }
  const todos = modulos === 'todos';
  return { modulos: todos ? [] : (modulos ?? '').split(',').map((m) => m.trim()).filter(Boolean), todosLosModulos: todos };
}

async function uidDeCorreo(pool: pg.Pool, correo: string): Promise<string> {
  try {
    const { rows } = await pool.query<{ uid: string }>('SELECT doc_id AS uid FROM pia_users_roles WHERE lower(email) = $1', [correo]);
    if (rows[0]) return rows[0].uid;
  } catch (err) {
    throw errorDeBase(err);
  }
  throw new ErrorComando('Ese correo no es usuario del panel. Para crearlo, use el comando sin --restablecer.');
}

function explicar(err: unknown): string {
  if (err instanceof ErrorDatos) {
    const campos = Object.entries(err.campos).map(([c, m]) => `  ${OPCION_DE_CAMPO[c] ?? c}: ${m}`);
    return [err.message, ...campos].join('\n');
  }
  if (err instanceof ErrorComando || err instanceof ErrorConfig) return err.message;
  return err instanceof Error ? (err.stack ?? err.message) : String(err);
}

async function principal(): Promise<void> {
  const a = leerArgumentos();
  if (a.ayuda) { decir(AYUDA); return; }
  const responsable = a.responsable === undefined ? '' : normalizarCorreo(a.responsable);
  if (a.responsable !== undefined && !responsable) throw new ErrorComando('--responsable no es un correo válido.');
  const detalleExtra = `Responsable: ${responsable || 'no indicado (--responsable)'}.`;
  const config = leerConfigCuentas(process.env);
  const enlace = enlaceNuevo(config.origenPanel);
  const pool = crearPool(config.bdAdminUrl, { max: 1 });
  try {
    if (a.restablecer) {
      const uid = await uidDeCorreo(pool, normalizarCorreo(a.correo));
      const { email } = await crearEnlaceRestablecer(pool, uid, { enlace, ahora: Date.now(), autor: AUTOR, detalleExtra });
      decir(`Enlace nuevo para ${email}. Sirve una vez y vence en 1 hora:`);
    } else {
      const r = await crearCuentaConEnlace({
        pool, enlace, ahora: Date.now, autor: AUTOR, limite: null,
        entrada: { email: a.correo ?? '', nombre: a.nombre ?? '', rol: a.rol ?? '', ...leerModulos(a) },
        detalleExtra
      });
      decir(`Usuario ${r.email} creado con el N.º de operador ${r.indice}.`);
      decir('Entregue este enlace a la persona por un medio seguro. Sirve una vez y vence en 72 horas:');
    }
    decir(`\n${enlace.direccion}\n`);
  } finally {
    await pool.end();
  }
}

try {
  await principal();
} catch (err) {
  process.stderr.write(`ERROR: ${explicar(err)}\n`);
  process.exitCode = 1;
}
