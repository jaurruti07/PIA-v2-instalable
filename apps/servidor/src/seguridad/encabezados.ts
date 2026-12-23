// Encabezados de seguridad de los dos sitios (los mismos que tenía el hospedaje de Firebase).
import type { RequestHandler } from 'express';

export type Sitio = 'publico' | 'panel';

/** `sinTls`: pruebas locales sin certificado; ahí HSTS y la conversión a https romperían la página. */
export function encabezados(sitio: Sitio, sinTls: boolean): RequestHandler {
  const publico = sitio === 'publico';
  const fijos: Record<string, string> = {
    'Content-Security-Policy': `object-src 'none'; base-uri ${publico ? "'self'" : "'none'"}; form-action 'self'; frame-ancestors 'none'${sinTls ? '' : '; upgrade-insecure-requests'}`,
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': publico ? 'strict-origin-when-cross-origin' : 'no-referrer',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Permissions-Policy': publico
      ? 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=()'
      : 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    ...(sinTls ? {} : { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' }),
    ...(publico ? {} : { 'X-Robots-Tag': 'noindex, nofollow' })
  };
  return (_req, res, next) => {
    res.set(fijos);
    next();
  };
}

/** Respuestas de la API: son datos, nunca una página. */
export const encabezadosApi: RequestHandler = (_req, res, next) => {
  res.set({ 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'" });
  next();
};
