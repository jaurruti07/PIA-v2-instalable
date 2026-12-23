// Aplicación del puerto del panel (docs/arquitectura-autoalojada.md §5 y §6): sesión, operaciones y visitas.
//
// Cada ruta decide en este orden: origen de la solicitud (CSRF), sesión vigente, permiso y, solo entonces,
// lee el cuerpo. Como el cuerpo puede tardar en llegar, después de leerlo se vuelven a leer la sesión y la
// cuenta, y el permiso sale de esa segunda lectura; de lo que manda el navegador no se cree nada. Lo que hace cada operación, con sus permisos por módulo, está en el motor
// (@pia/datos/admin/motor).
import express, { type Express, type Request, type RequestHandler, type Response } from 'express';
import { ErrorDatos, MENSAJES, MENSAJES_SESION, OPERACIONES_ADMIN, OPERACIONES_LECTURAS, esAdmin, type OperacionAdmin } from '@pia/datos/admin';
import { crearLecturasMotor, crearMotorAdmin } from '@pia/datos/admin/motor';
import { MENSAJES_ALTA } from '@pia/datos/admin/servidor';
import type pg from 'pg';
import { crearBaseDocumentos } from '../bd/documentos';
import type { Config } from '../config';
import type { EnviarCorreo } from '../seguridad/correo';
import { encabezados, encabezadosApi } from '../seguridad/encabezados';
import { ErrorPeticion, manejadorErrores, rutaDesconocida } from '../seguridad/errores';
import { estaticos } from '../seguridad/estaticos';
import { crearFila } from '../seguridad/fila';
import { ipDe, limitePorMinuto } from '../seguridad/limites';
import { crearExpress, leerCuerpo, registroPeticiones, salud } from '../seguridad/peticiones';
import { describirError, type Registro } from '../seguridad/registro';
import { crearSesiones, esCausaCierre, type SesionAbierta, type SesionNueva } from '../seguridad/sesiones';
import { comprobarArgumentos, type Operacion } from './argumentos';
import { crearCuentas } from './cuentas';
import { crearVisitasPanel } from './visitas';

type Metodo = (...args: unknown[]) => Promise<unknown>;

/** Lista cerrada: lo que no esté aquí no existe (tampoco `constructor` ni otro nombre heredado). */
const OPERACIONES: ReadonlySet<string> = new Set([...OPERACIONES_ADMIN, ...OPERACIONES_LECTURAS]);
const esOperacion = (v: string): v is Operacion => OPERACIONES.has(v);
/** Cambian quién entra al panel: solo administración y con la contraseña escrita hace poco. */
const SOBRE_CUENTAS: ReadonlySet<string> = new Set<OperacionAdmin>(['crearUsuario', 'actualizarUsuario', 'eliminarUsuario', 'enviarRestablecimiento']);

const lectorJson = (limit: string) => express.json({
  limit,
  // `__proto__` como clave no lo usa ningún dato del panel; quitarlo aquí evita tener que pensarlo después.
  reviver: (clave: string, valor: unknown) => (clave === '__proto__' ? undefined : valor)
});
const LECTOR_CORTO = lectorJson('16kb');
const LECTOR_OPERACION = lectorJson('10mb');

async function cuerpo(lector: RequestHandler, req: Request, res: Response): Promise<Record<string, unknown>> {
  const v = await leerCuerpo(lector, req, res);
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new ErrorDatos('validacion', 'La solicitud no tiene el formato esperado.');
  return v as Record<string, unknown>;
}

const texto = (v: unknown): string => (typeof v === 'string' ? v : '');

export interface OpcionesPanel {
  pool: pg.Pool;
  config: Config;
  registro: Registro;
  enviarCorreo: EnviarCorreo | null;
  ahora?: () => number;
}

export interface AppPanel {
  app: Express;
  /** Espera lo que quedó en marcha después de responder (correos de restablecimiento). */
  terminarTareas: () => Promise<void>;
}

export function crearAppPanel({ pool, config, registro, enviarCorreo, ahora = Date.now }: OpcionesPanel): AppPanel {
  const enFila = crearFila();
  const db = crearBaseDocumentos(pool);
  const sesiones = crearSesiones({ pool, registro, ahora, enFila });
  const cuentas = crearCuentas({ pool, origenPanel: config.origenPanel, enviarCorreo, registro, ahora, enFila });
  const visitas = crearVisitasPanel(pool);
  const tareas = new Set<Promise<void>>();

  // --- cookie ------------------------------------------------------------------

  // El prefijo `__Host-` hace que el navegador la rechace sin Secure, con Domain o fuera de «/».
  const COOKIE = config.sinTls ? 'pia_sesion' : '__Host-pia_sesion';
  const opcionesCookie = { httpOnly: true, secure: !config.sinTls, sameSite: 'strict', path: '/' } as const;

  function tokenDe(req: Request): string {
    for (const parte of (req.headers.cookie ?? '').split(';')) {
      const i = parte.indexOf('=');
      if (i > 0 && parte.slice(0, i).trim() === COOKIE) return parte.slice(i + 1).trim();
    }
    return '';
  }
  function responderSesion(res: Response, { token, sesion }: SesionNueva): void {
    res.cookie(COOKIE, token, opcionesCookie).json({ sesion });
  }

  // --- requisitos de cada solicitud ----------------------------------------------

  const cuentaPanel = (req: Request) => req.get('x-pia-cuenta') ?? '';
  const origenDe = (req: Request) => ({ ip: ipDe(req), agente: req.get('user-agent') ?? '' });

  /** Otra página no puede mandar el encabezado propio, ni JSON, ni este Origin sin el permiso de CORS que aquí nunca se da. */
  const soloElPanel: RequestHandler = (req, _res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      if (req.get('x-pia-panel') !== '1' || req.get('origin') !== config.origenPanel) {
        throw new ErrorDatos('permiso', 'La solicitud no viene del panel de administración.');
      }
      if (!/^application\/json\s*(;|$)/i.test(req.get('content-type') ?? '')) {
        throw new ErrorPeticion(415, 'validacion', 'La solicitud no tiene el formato esperado.');
      }
    }
    next();
  };

  async function exigirSesion(req: Request): Promise<SesionAbierta> {
    const s = await sesiones.leer(tokenDe(req), cuentaPanel(req));
    if (!s) throw new ErrorDatos('sesion', MENSAJES.sesion);
    return s;
  }

  /** El cuerpo y la sesión como está DESPUÉS de leerlo: quien lo manda despacio no conserva un acceso ya retirado. */
  async function cuerpoYSesion(lector: RequestHandler, req: Request, res: Response) {
    const datos = await cuerpo(lector, req, res);
    return { datos, s: await exigirSesion(req) };
  }

  /** Atiende con la sesión vigente (401 si no hay) y renueva la inactividad. */
  function conSesion(atender: (req: Request, res: Response, s: SesionAbierta) => Promise<void>): RequestHandler {
    return async (req, res) => {
      const s = await exigirSesion(req);
      res.locals.registro = { uid: s.perfil.uid };
      await sesiones.registrarActividad(s);
      await atender(req, res, s);
    };
  }

  // --- operaciones -----------------------------------------------------------------

  function exigirSobreCuentas(metodo: Operacion, s: SesionAbierta): void {
    if (!SOBRE_CUENTAS.has(metodo)) return;
    if (!esAdmin(s.perfil)) throw new ErrorDatos('permiso', metodo === 'crearUsuario' ? MENSAJES_ALTA.sinPermiso : MENSAJES.permiso);
    sesiones.exigirReciente(s);
  }

  async function operar(req: Request, res: Response, previa: SesionAbierta): Promise<void> {
    const metodo = texto(req.params.metodo);
    if (!esOperacion(metodo)) throw new ErrorDatos('no-encontrado', 'La operación no existe.');
    res.locals.registro = { uid: previa.perfil.uid, operacion: metodo };
    exigirSobreCuentas(metodo, previa);
    const { datos, s } = await cuerpoYSesion(LECTOR_OPERACION, req, res);
    exigirSobreCuentas(metodo, s);

    const args = comprobarArgumentos(metodo, datos.args);
    const motor = crearMotorAdmin({ db, cuentas, sesion: { perfil: () => s.perfil, correoCuenta: () => s.perfil.email } });
    const operaciones = { ...motor, ...crearLecturasMotor(db, s.perfil) } satisfies Record<Operacion, unknown>;
    const resultado = await (operaciones[metodo] as Metodo)(...args);
    if (metodo === 'actualizarUsuario') await sesiones.revocarSiInactiva(args[0]);
    res.json({ resultado: resultado ?? null, pendientes: await motor.publicacionesPendientes() });
  }

  // --- rutas -------------------------------------------------------------------------

  const app = crearExpress(config);
  app.use(encabezados('panel', config.sinTls));
  app.use('/api', encabezadosApi, registroPeticiones(registro), limitePorMinuto('general', config.limites.general, registro));
  app.use('/api/admin', soloElPanel);

  app.get('/api/salud', salud(pool));

  // Adivinar contraseñas o enlaces: pocas por minuto. Son dos cuentas aparte para que confirmar acciones
  // no gaste los intentos de ingreso de otra persona de la misma oficina.
  const limiteIngreso = limitePorMinuto('ingreso', config.limites.ingresos, registro, MENSAJES_SESION.intentos);
  const limiteContrasena = limitePorMinuto('contrasena', config.limites.ingresos, registro, MENSAJES_SESION.intentos);

  app.get('/api/admin/sesion', async (req, res) => {
    const s = await sesiones.leer(tokenDe(req), cuentaPanel(req));
    res.json({ sesion: s ? sesiones.describir(s) : null, correoDisponible: enviarCorreo !== null });
  });

  app.post('/api/admin/sesion', limiteIngreso, async (req, res) => {
    const { correo, contrasena } = await cuerpo(LECTOR_CORTO, req, res);
    responderSesion(res, await sesiones.ingresar(texto(correo), texto(contrasena), tokenDe(req), origenDe(req)));
  });

  // Sin exigir sesión vigente: la que ya venció también se cierra y se anota.
  app.delete('/api/admin/sesion', async (req, res) => {
    const { causa = 'manual' } = await cuerpo(LECTOR_CORTO, req, res);
    if (!esCausaCierre(causa)) throw new ErrorDatos('validacion', 'La solicitud no tiene el formato esperado.');
    await sesiones.cerrar(tokenDe(req), cuentaPanel(req), causa);
    res.clearCookie(COOKIE, opcionesCookie).status(204).end();
  });

  app.post('/api/admin/sesion/actividad', conSesion(async (_req, res) => {
    res.status(204).end();
    return Promise.resolve();
  }));

  app.post('/api/admin/sesion/reautenticar', limiteContrasena, conSesion(async (req, res) => {
    const { datos, s } = await cuerpoYSesion(LECTOR_CORTO, req, res);
    responderSesion(res, await sesiones.reautenticar(s, texto(datos.contrasena), origenDe(req)));
  }));

  app.post('/api/admin/contrasena', limiteContrasena, conSesion(async (req, res) => {
    const { datos, s } = await cuerpoYSesion(LECTOR_CORTO, req, res);
    responderSesion(res, await sesiones.cambiarContrasena(s, texto(datos.actual), texto(datos.nueva), origenDe(req)));
  }));

  app.post('/api/admin/contrasena/restablecer', limiteContrasena, async (req, res) => {
    const { correo } = await cuerpo(LECTOR_CORTO, req, res);
    // Se responde antes de buscar la cuenta: ni la respuesta ni su tiempo dicen si existe.
    const tarea = cuentas.restablecerDesdeIngreso(texto(correo))
      .catch((err: unknown) => { registro('error', 'restablecimiento-fallido', describirError(err)); })
      .finally(() => { tareas.delete(tarea); });
    tareas.add(tarea);
    res.status(204).end();
  });

  app.post('/api/admin/contrasena/definir', limiteContrasena, async (req, res) => {
    const { token, nueva } = await cuerpo(LECTOR_CORTO, req, res);
    await sesiones.definirContrasena(token, texto(nueva));
    res.status(204).end();
  });

  app.post('/api/admin/operaciones/:metodo', conSesion(operar));

  app.get('/api/admin/visitas/eventos', conSesion(async (req, res, s) => { res.json(await visitas.eventos(s.perfil, req.query)); }));
  app.get('/api/admin/visitas/dias', conSesion(async (_req, res, s) => { res.json(await visitas.dias(s.perfil)); }));
  app.get('/api/admin/visitas/depuraciones', conSesion(async (_req, res, s) => { res.json(await visitas.depuraciones(s.perfil)); }));
  app.post('/api/admin/visitas/depurar', conSesion(async (req, res) => {
    const { datos, s } = await cuerpoYSesion(LECTOR_CORTO, req, res);
    res.json(await visitas.depurar(s.perfil, datos.antesDe));
  }));

  app.use('/api', rutaDesconocida);
  app.use(...estaticos(config.carpetaPanel, 'panel'));
  app.use(manejadorErrores(registro));

  return { app, terminarTareas: async () => { await Promise.all(tareas); } };
}
