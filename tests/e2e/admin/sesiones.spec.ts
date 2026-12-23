// La sesión del panel es del navegador y la decide el servidor: se comparte entre pestañas, al cerrarla en
// una se cierra en todas, y desactivar una cuenta la saca aunque esté trabajando. Cuentas desechables.
import { expect, test, type Page } from '@playwright/test';
import { MENSAJES } from '../../../packages/datos/src/admin/errores';
import { MENSAJES_SESION } from '../../../packages/datos/src/admin/sesion';
import { loteActual, sql } from '../base';
import { origenPanel } from '../lotes';
import { crearCuenta, db, ingresar, limpiar, uidDe } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

let admin = '';
let operador = '';
let otra = '';

test.beforeAll(async () => {
  [admin, operador, otra] = await Promise.all([
    crearCuenta('sesion-admin', 'admin'), crearCuenta('sesion-op', 'data_operator', ['directorio']), crearCuenta('sesion-otra', 'data_operator', ['directorio'])
  ]);
});
test.afterAll(limpiar);

const inicio = (page: Page) => page.getByRole('heading', { name: 'Mi trabajo', level: 1 });
const sesionesDe = async (email: string) => (await sql('SELECT 1 FROM pia_sesiones WHERE uid = $1', [await uidDe(email)])).length;

async function abrirNuevoRegistro(page: Page, nombre: string) {
  await page.goto('/directorio/');
  await page.getByRole('button', { name: /Nuevo registro/ }).first().click();
  const dialogo = page.getByRole('dialog', { name: /Nuevo/ });
  await dialogo.getByLabel(/^Nombre de la institución/).fill(nombre);
  await dialogo.getByLabel(/^Siglas/).fill('E2E');
  return dialogo;
}
const registros = async (nombre: string) => (await db.collection('pia_directorio_acceso').where('nombre_institucion', '==', nombre).get()).size;

test('la segunda pestaña ya está dentro; cerrar la sesión en una la cierra en todas y nada se guarda después', async ({ page, context }) => {
  await ingresar(page, operador);
  await expect(inicio(page)).toBeVisible();
  const segunda = await context.newPage();
  await segunda.goto('/');
  await expect(inicio(segunda)).toBeVisible();
  expect(await sesionesDe(operador)).toBe(1);
  const nombre = 'Institución E2E de una sesión cerrada';
  const dialogo = await abrirNuevoRegistro(segunda, nombre);

  await page.getByText('Mi cuenta', { exact: true }).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL('/ingresar/');
  expect(await sesionesDe(operador)).toBe(0);

  // La otra pestaña sigue a la vista, pero ya no puede hacer nada: al guardar, sale y dice por qué.
  await dialogo.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(segunda).toHaveURL('/ingresar/');
  await expect(segunda.getByText(MENSAJES.sesion)).toBeVisible();
  expect(await registros(nombre)).toBe(0);
  // Una pestaña nueva también pide ingresar.
  await segunda.goto('/directorio/');
  await expect(segunda).toHaveURL('/ingresar/');
});

test('si en otra pestaña entra otra persona, la primera no escribe a nombre de ella', async ({ page, context }) => {
  await ingresar(page, operador);
  await expect(inicio(page)).toBeVisible();
  const nombre = 'Institución E2E de la cuenta equivocada';
  const dialogo = await abrirNuevoRegistro(page, nombre);
  // La cookie es del navegador: se cambia por la de otra cuenta, como al salir y entrar en otra pestaña.
  const segunda = await context.newPage();
  await segunda.goto('/');
  await segunda.getByText('Mi cuenta', { exact: true }).click();
  await segunda.getByRole('button', { name: 'Cerrar sesión' }).click();
  await ingresar(segunda, otra);
  await expect(inicio(segunda)).toBeVisible();

  await dialogo.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText(MENSAJES.sesion)).toBeVisible();
  expect(await registros(nombre)).toBe(0);
  // La sesión de la otra persona sigue.
  await segunda.reload();
  await expect(inicio(segunda)).toBeVisible();
});

test('cuenta desactivada mientras trabaja: lo siguiente que hace la saca, con el motivo, y no se guarda', async ({ page, browser }) => {
  await ingresar(page, operador);
  await expect(inicio(page)).toBeVisible();
  const nombre = 'Institución E2E de una cuenta desactivada';
  const dialogo = await abrirNuevoRegistro(page, nombre);

  const contexto = await browser.newContext({ baseURL: origenPanel(loteActual()) });
  const administracion = await contexto.newPage();
  await ingresar(administracion, admin);
  await expect(inicio(administracion)).toBeVisible();
  await administracion.goto('/usuarios/');
  await administracion.getByRole('button', { name: `Desactivar ${operador}` }).click();
  await administracion.getByRole('dialog').getByRole('button', { name: 'Desactivar' }).click();
  await expect(administracion.getByRole('status').filter({ hasText: `Usuario ${operador} desactivado.` })).toBeVisible();
  expect(await sesionesDe(operador)).toBe(0);

  await dialogo.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page).toHaveURL('/ingresar/');
  await expect(page.getByText(MENSAJES_SESION.accesoRetirado)).toBeVisible();
  expect(await registros(nombre)).toBe(0);

  // Reactivarla no revive la sesión que tenía: hay que ingresar de nuevo.
  await administracion.getByRole('button', { name: `Activar ${operador}` }).click();
  await administracion.getByRole('dialog').getByRole('button', { name: 'Activar' }).click();
  await expect(administracion.getByRole('status').filter({ hasText: `Usuario ${operador} activado.` })).toBeVisible();
  await page.goto('/');
  await expect(page).toHaveURL('/ingresar/');
  await ingresar(page, operador);
  await expect(inicio(page)).toBeVisible();
  await contexto.close();
});
