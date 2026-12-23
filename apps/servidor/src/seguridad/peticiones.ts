// Lo que comparten las dos aplicaciones: ajustes de Express, registro de peticiones, lectura del cuerpo y
// comprobación de salud.
import express, { type Express, type Request, type RequestHandler, type Response } from 'express';
import type pg from 'pg';
import type { Config } from '../config';
import type { DatosRegistro, Registro } from './registro';

export function crearExpress({ proxies }: Pick<Config, 'proxies'>): Express {
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag'); // solo los paquetes públicos llevan ETag, y lo calculan ellos
  app.enable('case sensitive routing');
  app.set('query parser', 'simple');
  app.set('trust proxy', proxies || false);
  return app;
}

/**
 * Una línea por petición a la API, con el PATRÓN de la ruta: la dirección real de una consulta lleva la
 * placa. `res.locals.registro` agrega datos (la cuenta, la operación). Los archivos estáticos no se anotan.
 */
export function registroPeticiones(registro: Registro): RequestHandler {
  return (req, res, next) => {
    const inicio = process.hrtime.bigint();
    res.once('finish', () => {
      const patron = (req.route as { path?: unknown } | undefined)?.path;
      registro('info', 'peticion', {
        metodo: req.method, ruta: typeof patron === 'string' ? patron : 'desconocida', estado: res.statusCode,
        ms: Math.round(Number(process.hrtime.bigint() - inicio) / 1e6), ...(res.locals.registro as DatosRegistro | undefined)
      });
    });
    next();
  };
}

/** Corre un lector de cuerpo de Express y devuelve lo que leyó. */
export function leerCuerpo(lector: RequestHandler, req: Request, res: Response): Promise<unknown> {
  return new Promise((listo, falla) => {
    void lector(req, res, (err?: unknown) => {
      // Se conserva el error original: trae el estado HTTP (413, 415…).
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
      if (err) falla(err);
      else listo(req.body);
    });
  });
}

/** `GET /api/salud`: ¿responde el servidor y llega a su base? */
export function salud(pool: pg.Pool): RequestHandler {
  return async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ estado: 'ok' });
    } catch {
      res.status(503).json({ estado: 'sin-base' });
    }
  };
}
