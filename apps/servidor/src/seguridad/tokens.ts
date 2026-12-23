// Tokens de sesión y de enlaces: 32 bytes al azar. En la base solo se guarda su SHA-256: quien lea la base
// no puede entrar con lo que encuentre.
import { createHash, randomBytes } from 'node:crypto';

const FORMA = /^[A-Za-z0-9_-]{43}$/;

export interface TokenNuevo { token: string; hash: Buffer }

export function tokenNuevo(): TokenNuevo {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: huellaToken(token) };
}

export function huellaToken(token: string): Buffer {
  return createHash('sha256').update(token).digest();
}

export function esToken(v: unknown): v is string {
  return typeof v === 'string' && FORMA.test(v);
}
