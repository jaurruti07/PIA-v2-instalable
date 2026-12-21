// «Usuarios > Nuevo usuario»: alta desde el panel con la función `crearUsuario` (emulador de funciones).
// Requisitos: los de panel.spec.ts y el emulador de funciones en 127.0.0.1:5001 (`npm run emulators` lo
// inicia); sin él, estas pruebas se omiten. Cuentas desechables; limpiar() y el afterAll borran lo creado.
import { expect, test, type Page } from '@playwright/test';
import { crearCuenta, db, ingresar, limpiar } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

const FUNCIONES = 'http://127.0.0.1:5001';
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-pia';
const sufijo = Date.now().toString(36);
const nuevoCorreo = (n: string) => `e2e-alta-${n}-${sufijo}@pruebas.invalid`;
const creados: string[] = [];

let admin = '';
let operador = '';
let hayFunciones = false;

test.beforeAll(async () => {
  test.setTimeout(60_000);
  hayFunciones = await fetch(FUNCIONES).then(() => true, () => false);
  [admin, operador] = await Promise.all([crearCuenta('alta-admin', 'admin'), crearCuenta('alta-op', 'data_operator', ['directorio'])]);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  for (const email of creados) {
    const rol = (await db.collection('pia_users_roles').where('email', '==', email).get()).docs[0];
    if (rol) {
      await rol.ref.delete();
      await fetch(`${AUTH}/accounts:delete`, { method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ localId: rol.id }) });
    }
    for (const d of (await db.collection('pia_audit_logs').where('target', '==', email).get()).docs) await d.ref.delete();
  }
  await limpiar();
});

async function abrirUsuarios(page: Page, email: string) {
  await ingresar(page, email);
  await page.getByRole('link', { name: 'Usuarios', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Usuarios', level: 1 })).toBeVisible();
}

test('administración: «Nuevo usuario» crea la cuenta, muestra el enlace una vez con «Copiar enlace» y la Bitácora lo anota', async ({ page }) => {
  test.skip(!hayFunciones, 'emulador de funciones no iniciado (127.0.0.1:5001)');
  const email = nuevoCorreo('operador');
  creados.push(email);
  await abrirUsuarios(page, admin);
  await page.getByRole('button', { name: 'Nuevo usuario' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Nuevo usuario' });
  await dialogo.getByLabel('Correo institucional').fill(email);
  await dialogo.getByLabel('Nombre o dependencia').fill('Unidad E2E de alta');
  await dialogo.getByRole('checkbox', { name: 'Directorio' }).check();
  await dialogo.getByRole('button', { name: 'Crear usuario' }).click();
  const resultado = page.getByRole('dialog', { name: 'Usuario creado' });
  await expect(resultado).toContainText(email);
  const enlace = resultado.getByLabel('Enlace de un solo uso para definir la contraseña');
  await expect(enlace).toHaveValue(/mode=resetPassword/);
  await expect(resultado.getByRole('button', { name: 'Copiar enlace' })).toBeVisible();
  await expect(resultado.getByRole('note')).toContainText('Se muestra una sola vez');
  const rol = (await db.collection('pia_users_roles').where('email', '==', email).get()).docs[0]?.data();
  expect(rol).toMatchObject({ role: 'data_operator', modules: ['directorio'], status: 'active' });
  const log = (await db.collection('pia_audit_logs').where('target', '==', email).where('action', '==', 'CREACIÓN DE USUARIO').get()).docs[0]?.data();
  expect(log).toMatchObject({ user_email: admin, module: 'usuarios' });
  expect(JSON.stringify(log)).not.toContain('oobCode');
  await resultado.getByRole('button', { name: 'Listo' }).click();
  await expect(page.getByRole('row', { name: new RegExp(email) })).toBeVisible();
});

test('correo repetido y correo con letra de otro alfabeto: error en el campo, nada creado', async ({ page }) => {
  test.skip(!hayFunciones, 'emulador de funciones no iniciado (127.0.0.1:5001)');
  await abrirUsuarios(page, admin);
  await page.getByRole('button', { name: 'Nuevo usuario' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Nuevo usuario' });
  await dialogo.getByLabel('Correo institucional').fill(operador);
  await dialogo.getByLabel('Nombre o dependencia').fill('Repetida');
  await dialogo.getByRole('radio', { name: 'Todos los módulos de datos' }).check();
  await dialogo.getByRole('button', { name: 'Crear usuario' }).click();
  await page.getByRole('dialog', { name: 'Dar todos los módulos' }).getByRole('button', { name: 'Crear con todos los módulos' }).click();
  await expect(dialogo).toContainText('ya es usuario del panel');
  await dialogo.getByLabel('Correo institucional').fill(`nu\u0435va-${sufijo}@pruebas.invalid`);
  await dialogo.getByRole('button', { name: 'Crear usuario' }).click();
  await expect(dialogo.locator('.error-campo').first()).toBeVisible();
  expect((await db.collection('pia_users_roles').where('display_name', '==', 'Repetida').get()).size).toBe(0);
});

test('un operador de datos no ve «Nuevo usuario» (ni la pantalla Usuarios)', async ({ page }) => {
  await ingresar(page, operador);
  await expect(page.getByRole('link', { name: 'Usuarios', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Nuevo usuario' })).toHaveCount(0);
});
