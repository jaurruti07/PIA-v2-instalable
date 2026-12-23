// «Usuarios > Nuevo usuario»: alta desde el panel. Lo que hace la persona con el enlace se prueba en
// definir-contrasena.spec.ts. Cuentas desechables; limpiar() y el afterAll borran lo creado.
import { expect, test, type Page } from '@playwright/test';
import { loteActual } from '../base';
import { origenPanel } from '../lotes';
import { borrarCuenta, crearCuenta, db, ingresar, limpiar, respaldar } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

const sufijo = Date.now().toString(36);
const nuevoCorreo = (n: string) => `e2e-alta-${n}-${sufijo}@pruebas.invalid`;
const creados: string[] = [];

let admin = '';
let operador = '';

test.beforeAll(async () => {
  test.setTimeout(60_000);
  await respaldar('pia_contadores/usuarios');
  [admin, operador] = await Promise.all([crearCuenta('alta-admin', 'admin'), crearCuenta('alta-op', 'data_operator', ['directorio'])]);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  for (const email of creados) {
    const rol = (await db.collection('pia_users_roles').where('email', '==', email).get()).docs[0];
    if (rol) await borrarCuenta(rol.id);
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
  await expect(enlace).toHaveValue(new RegExp(`^${origenPanel(loteActual())}/definir-contrasena/#token=[A-Za-z0-9_-]{40,}$`));
  await expect(resultado.getByRole('button', { name: 'Copiar enlace' })).toBeVisible();
  await expect(resultado.getByRole('note')).toContainText('Se muestra una sola vez');
  const rol = (await db.collection('pia_users_roles').where('email', '==', email).get()).docs[0]?.data();
  expect(rol).toMatchObject({ role: 'data_operator', modules: ['directorio'], status: 'active' });
  const log = (await db.collection('pia_audit_logs').where('target', '==', email).where('action', '==', 'CREACIÓN DE USUARIO').get()).docs[0]?.data();
  expect(log).toMatchObject({ user_email: admin, module: 'usuarios' });
  // Ni la bitácora ni la base guardan el código del enlace (la base, solo su huella).
  const token = (await enlace.inputValue()).split('#token=')[1] ?? '';
  expect(token).not.toBe('');
  expect(JSON.stringify(log)).not.toContain(token);
  // Sin correo configurado en el servidor, el panel lo dice y pide entregarlo a mano.
  await expect(resultado.locator('[data-prueba="correo-no-enviado"]')).toBeVisible();
  await resultado.getByRole('button', { name: 'Listo' }).click();
  await expect(page.getByRole('row', { name: new RegExp(email) })).toBeVisible();
});

test('correo repetido y correo con letra de otro alfabeto: error en el campo, nada creado', async ({ page }) => {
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
