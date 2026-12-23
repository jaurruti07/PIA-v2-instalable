// Utilidades de las pruebas e2e del panel: cuentas DESECHABLES (con una contraseña al azar que solo existe
// mientras corre la prueba), respaldo y restauración de lo que las pruebas cambian, e ingreso al panel.
import { randomBytes, randomInt, scryptSync } from 'node:crypto';
import type { Page } from '@playwright/test';
import { docVentanaAltas } from '../../../packages/datos/src/admin/servidor/alta-usuario';
import { db, sql, type Datos } from '../base';

export { db } from '../base';

/** Contraseña de las cuentas de esta corrida (cumple la política del panel). */
export const CLAVE = `Prueba-${randomBytes(12).toString('hex')}-9z`;

/** El formato de apps/servidor/src/seguridad/contrasenas.ts, con un costo menor para no frenar cada ingreso. */
function hashDePrueba(clave: string): string {
  const costo = { N: 2 ** 12, r: 8, p: 1 };
  const sal = randomBytes(16);
  return ['scrypt', costo.N, costo.r, costo.p, sal.toString('base64url'), scryptSync(clave, sal, 32, costo).toString('base64url')].join('$');
}

/** Distinto en cada proceso: en el lote «recorridos» hay varios a la vez sobre la misma base. */
const sufijo = randomInt(36 ** 7, 36 ** 8).toString(36);
const uids: string[] = [];
const respaldos = new Map<string, Datos | null>();
const vehiculos: string[] = [];

const correo = (nombre: string) => `${nombre}-${sufijo}@pruebas.invalid`;

/** Crea una cuenta activa con su contraseña ya definida (CLAVE) y devuelve su correo. */
export async function crearCuenta(nombre: string, rol: 'admin' | 'data_operator', modulos: string[] = []): Promise<string> {
  const email = correo(nombre);
  const uid = `e2e-${nombre}-${sufijo}`;
  uids.push(uid);
  await db.doc(`pia_users_roles/${uid}`).set({
    email, display_name: `E2E ${nombre}`, role: rol, modules: modulos, status: 'active',
    operator_index: 800 + uids.length, updated_at_iso: '', updatedAt: new Date()
  });
  await sql('INSERT INTO pia_cuentas (uid, correo, hash, contrasena_cambiada) VALUES ($1, $2, $3, now())', [uid, email, hashDePrueba(CLAVE)]);
  return email;
}

/** Identificador de la cuenta de un correo. */
export async function uidDe(email: string): Promise<string> {
  const uid = (await db.collection('pia_users_roles').where('email', '==', email).get()).docs[0]?.id;
  if (!uid) throw new Error(`No hay cuenta con el correo ${email}.`);
  return uid;
}

/** Guarda el documento para restaurarlo en limpiar(). */
export async function respaldar(ruta: string): Promise<void> {
  if (respaldos.has(ruta)) return;
  respaldos.set(ruta, (await db.doc(ruta).get()).data() ?? null);
}

export function registrarVehiculo(placa: string): void {
  vehiculos.push(placa);
}

export async function placaLibre(): Promise<string> {
  for (let i = 0; i < 60; i++) {
    const placa = `O-${100 + Math.floor(Math.random() * 900)}Z${String.fromCharCode(65 + (i % 26))}Z`;
    if (!(await db.doc(`pia_vehiculos/veh_${placa}`).get()).exists) return placa;
  }
  throw new Error('No hay placa libre para la prueba.');
}

/** Borra una cuenta (sus sesiones y enlaces caen con ella), lo que anotó en la bitácora y su cuenta de altas por hora. */
export async function borrarCuenta(uid: string): Promise<void> {
  await sql('DELETE FROM pia_audit_logs WHERE user_oid = $1', [uid]);
  await db.doc(`pia_contadores/${docVentanaAltas(uid)}`).delete();
  await db.doc(`pia_users_roles/${uid}`).delete();
}

export async function limpiar(): Promise<void> {
  for (const placa of vehiculos) await db.doc(`pia_vehiculos/veh_${placa}`).delete();
  for (const [ruta, datos] of respaldos) {
    if (datos) await db.doc(ruta).set(datos);
    else await db.doc(ruta).delete();
  }
  for (const uid of uids) await borrarCuenta(uid);
  // Los archivos de pruebas comparten este módulo dentro del mismo proceso de Playwright: se vacía
  // el estado para que el archivo siguiente respalde de nuevo (y no reaplique un respaldo ajeno).
  vehiculos.length = 0;
  respaldos.clear();
  uids.length = 0;
}

export function paquete<T>(datos: Datos | undefined): T {
  return JSON.parse(String(datos?.payload)) as T;
}

/** Preferencia del panel: 'no' = los recorridos guiados no se abren solos (components/Recorrido.tsx). */
export const CLAVE_RECORRIDOS_AUTOMATICOS = 'pia_admin_recorridos_automaticos';

export async function ingresar(page: Page, email: string, clave = CLAVE): Promise<void> {
  // Las cuentas de prueba empiezan con los recorridos ya vistos (también en páginas abiertas con
  // browser.newPage(), que no llevan el storageState del proyecto). Una prueba que ponga antes otro
  // valor (recorridos.spec.ts) lo conserva.
  await page.addInitScript((k) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, 'no'); }, CLAVE_RECORRIDOS_AUTOMATICOS);
  await page.goto('/ingresar/');
  await page.getByLabel('Correo institucional').fill(email);
  await page.getByLabel('Contraseña', { exact: false }).first().fill(clave);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
}

/**
 * Pide una operación al servidor desde la página, con su sesión y los encabezados del panel, sin pasar por
 * las pantallas: lo que haría alguien con las herramientas del navegador. Devuelve el estado HTTP.
 */
export function operacionDirecta(page: Page, metodo: string, args: readonly unknown[]): Promise<number> {
  return page.evaluate(async ([m, a]) => {
    const r = await fetch(`/api/admin/operaciones/${m}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-PIA-Panel': '1' }, body: JSON.stringify({ args: a })
    });
    return r.status;
  }, [metodo, args] as const);
}
