// Límites por dirección IP y minuto, en memoria (hay un solo proceso). La IP sale de `req.ip`, que solo
// cree en `X-Forwarded-For` si PIA_PROXIES dice cuántos proxies hay delante. Las IPv6 se agrupan por /56.
import { isIP } from 'node:net';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type { Request, RequestHandler } from 'express';
import { ErrorDatos, MENSAJES } from '@pia/datos/admin';
import { describirError, type DatosRegistro, type Registro } from './registro';

/**
 * IP de la petición, sola: sin el puerto que agregan algunos proxies (IIS: «1.2.3.4:5555»,
 * «[2001:db8::1]:5555»), sin la zona de una IPv6 local ni el prefijo de una IPv4 que llega por un socket
 * IPv6. '' si no es una IP.
 */
export function ipDe(req: Request): string {
  const ip = (req.ip ?? '')
    .replace(/^\[(.*)\](?::\d+)?$/, '$1').replace(/^([\d.]+):\d+$/, '$1')
    .replace(/%.*$/, '').replace(/^::ffff:(?=\d+\.)/i, '');
  return isIP(ip) ? ip : '';
}

export function limitePorMinuto(nombre: string, maximo: number, registro: Registro, mensaje: string = MENSAJES.limite): RequestHandler {
  const anotar = (datos: DatosRegistro) => { registro('aviso', 'limite-mal-configurado', { limite: nombre, ...datos }); };
  const deLaBiblioteca = (...[err]: unknown[]) => { anotar(describirError(err)); };
  let avisado = false;
  return rateLimit({
    logger: { warn: deLaBiblioteca, error: deLaBiblioteca },
    keyGenerator(req) {
      const ip = ipDe(req);
      // Mal configurado, todas las personas comparten un límite: se dice una vez y el límite sigue valiendo.
      const problema = !ip ? 'el proxy no manda una IP válida' :
        req.headers['x-forwarded-for'] && !req.app.get('trust proxy') ? 'hay un proxy delante y PIA_PROXIES es 0' : '';
      if (problema && !avisado) {
        avisado = true;
        anotar({ revisar: 'PIA_PROXIES', problema });
      }
      return ip ? ipKeyGenerator(ip) : 'sin-ip';
    },
    windowMs: 60_000,
    limit: maximo,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler(req, _res, next, opciones) {
      // Una línea por ventana e IP: una ráfaga no debe llenar el registro.
      const usadas = (req as Request & { rateLimit?: { used: number } }).rateLimit?.used ?? 0;
      if (usadas === Number(opciones.limit) + 1) registro('aviso', 'limite', { limite: nombre, ip: ipDe(req) });
      next(new ErrorDatos('limite', mensaje));
    }
  });
}
