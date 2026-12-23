// Contraseñas con scrypt de node:crypto (parámetros de OWASP: N=2^17, r=8, p=1). Cada cálculo usa 128 MB
// y ~0,3 s: a lo sumo 4 a la vez, y una cola corta para que una ráfaga de ingresos no agote la memoria.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { ErrorDatos, MENSAJES } from '@pia/datos/admin';

const COSTO = { N: 2 ** 17, r: 8, p: 1 } as const;
const LARGO = 32;
const MEMORIA_MAXIMA = 256 * 1024 * 1024;
const MAX_A_LA_VEZ = 4;
const MAX_EN_ESPERA = 60;

let enCurso = 0;
const enEspera: (() => void)[] = [];

async function conTurno<T>(fn: () => Promise<T>): Promise<T> {
  if (enCurso < MAX_A_LA_VEZ) enCurso++;
  else {
    if (enEspera.length >= MAX_EN_ESPERA) throw new ErrorDatos('ocupado', MENSAJES.ocupado);
    // El turno se entrega: quien termina no lo suelta si hay alguien esperando.
    await new Promise<void>((listo) => { enEspera.push(listo); });
  }
  try {
    return await fn();
  } finally {
    const siguiente = enEspera.shift();
    if (siguiente) siguiente();
    else enCurso--;
  }
}

function derivar(contrasena: string, sal: Buffer, costo: { N: number; r: number; p: number }): Promise<Buffer> {
  return conTurno(() => new Promise((listo, falla) => {
    // NFKC: la misma contraseña escrita en otro teclado o sistema da los mismos bytes.
    scrypt(contrasena.normalize('NFKC'), sal, LARGO, { ...costo, maxmem: MEMORIA_MAXIMA }, (err, clave) => {
      if (err) falla(err);
      else listo(clave);
    });
  }));
}

/** `scrypt$N$r$p$sal$clave` (base64url). */
export async function calcularHash(contrasena: string): Promise<string> {
  const sal = randomBytes(16);
  const clave = await derivar(contrasena, sal, COSTO);
  return ['scrypt', COSTO.N, COSTO.r, COSTO.p, sal.toString('base64url'), clave.toString('base64url')].join('$');
}

function leerHash(hash: string): { costo: { N: number; r: number; p: number }; sal: Buffer; clave: Buffer } | null {
  const [tipo, n, r, p, sal, clave] = hash.split('$');
  if (tipo !== 'scrypt' || !sal || !clave) return null;
  const bytes = Buffer.from(clave, 'base64url');
  if (bytes.length !== LARGO) return null;
  return { costo: { N: Number(n), r: Number(r), p: Number(p) }, sal: Buffer.from(sal, 'base64url'), clave: bytes };
}

const SAL_SENUELO = randomBytes(16);

/**
 * ¿La contraseña corresponde al hash? Sin hash (correo desconocido o cuenta que aún no define su
 * contraseña) hace el mismo cálculo y responde que no: el tiempo no delata si la cuenta existe.
 */
export async function verificarContrasena(contrasena: string, hash: string | null): Promise<boolean> {
  const guardado = hash ? leerHash(hash) : null;
  const clave = await derivar(contrasena, guardado?.sal ?? SAL_SENUELO, guardado?.costo ?? COSTO);
  return guardado !== null && timingSafeEqual(clave, guardado.clave);
}
