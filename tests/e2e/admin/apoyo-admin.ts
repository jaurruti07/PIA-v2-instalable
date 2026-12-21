// Utilidades de las pruebas e2e del panel: cuentas DESECHABLES en el emulador de Auth (nunca las de
// scripts/firebase/seed.config.json), respaldo y restauración de lo que las pruebas cambian, y
// lectura directa del emulador con firebase-admin para verificar efectos.
import type { Page } from '@playwright/test';

process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8085';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';

const { initializeApp, getApps, getApp } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');

const NOMBRE_APP = 'e2e-admin';
const app = getApps().some((a) => a.name === NOMBRE_APP) ? getApp(NOMBRE_APP) : initializeApp({ projectId: 'demo-pia' }, NOMBRE_APP);
export const db = getFirestore(app);

// Cuentas por la API REST del emulador de Auth (firebase-admin/auth no carga en el cargador de
// Playwright). `Bearer owner` es la credencial de administración que acepta SOLO el emulador.
const AUTH_EMULADOR = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-pia';

async function authEmulador<T>(ruta: string, cuerpo: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${AUTH_EMULADOR}${ruta}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify(cuerpo)
  });
  if (!r.ok) throw new Error(`Emulador de Auth ${ruta}: ${r.status}`);
  return (await r.json()) as T;
}

export const CLAVE = 'Clave-E2E-Panel-2026';
const sufijo = Date.now().toString(36);
const uids: string[] = [];
const respaldos = new Map<string, FirebaseFirestore.DocumentData | null>();
const vehiculos: string[] = [];

const correo = (nombre: string) => `${nombre}-${sufijo}@pruebas.invalid`;

/**
 * Crea una cuenta con rol en pia_users_roles. `inicial = true` deja la contraseña inicial (el panel
 * debe exigir cambiarla); si no, se vuelve a fijar 2,1 s después para que cuente como cambiada.
 */
export async function crearCuenta(nombre: string, rol: 'admin' | 'data_operator', modulos: string[] = [], inicial = false): Promise<string> {
  const email = correo(nombre);
  const { localId: uid } = await authEmulador<{ localId: string }>('/accounts', { email, password: CLAVE });
  uids.push(uid);
  await db.doc(`pia_users_roles/${uid}`).set({
    docId: uid, email, display_name: `E2E ${nombre}`, role: rol, modules: modulos, status: 'active',
    operator_index: 800 + uids.length, updated_at_iso: '', updatedAt: new Date()
  });
  if (!inicial) {
    await new Promise((r) => setTimeout(r, 2100));
    await authEmulador('/accounts:update', { localId: uid, password: CLAVE });
  }
  return email;
}

/** Guarda el documento para restaurarlo en limpiar(). */
export async function respaldar(ruta: string): Promise<void> {
  if (respaldos.has(ruta)) return;
  const s = await db.doc(ruta).get();
  respaldos.set(ruta, s.exists ? (s.data() ?? null) : null);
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

export async function limpiar(): Promise<void> {
  for (const placa of vehiculos) await db.doc(`pia_vehiculos/veh_${placa}`).delete();
  for (const [ruta, datos] of respaldos) {
    if (datos) await db.doc(ruta).set(datos);
    else await db.doc(ruta).delete();
  }
  for (const uid of uids) {
    const logs = await db.collection('pia_audit_logs').where('user_oid', '==', uid).get();
    for (const d of logs.docs) await d.ref.delete();
    await db.doc(`pia_users_roles/${uid}`).delete();
    await db.doc(`pia_audit_sellos/${uid}`).delete();
    await authEmulador('/accounts:delete', { localId: uid }).catch(() => undefined);
  }
  // Los archivos de pruebas comparten este módulo dentro del mismo proceso de Playwright: se vacía
  // el estado para que el archivo siguiente respalde de nuevo (y no reaplique un respaldo ajeno).
  vehiculos.length = 0;
  respaldos.clear();
  uids.length = 0;
}

export function paquete<T>(datos: FirebaseFirestore.DocumentData | undefined): T {
  return JSON.parse(String(datos?.payload ?? '{}')) as T;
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
