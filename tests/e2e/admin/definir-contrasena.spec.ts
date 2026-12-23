// «Definir contraseña» (/definir-contrasena/#token=…): lo que hace la persona con el enlace de un solo uso
// que le entrega la administración, en su propio navegador y sin sesión. Cuenta nueva y contraseña
// restablecida; enlace usado, vencido e incompleto. Cuentas desechables; todo se borra en afterAll.
import { randomBytes } from 'node:crypto';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { MENSAJES_SESION } from '../../../packages/datos/src/admin/sesion';
import { loteActual, sql } from '../base';
import { origenPanel } from '../lotes';
import { CLAVE, borrarCuenta, crearCuenta, db, ingresar, limpiar, respaldar, uidDe } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

const claveNueva = () => `Nueva-${randomBytes(9).toString('hex')}-7k`;
const nueva = `e2e-definir-${Date.now().toString(36)}@pruebas.invalid`;
let admin = '';
let olvido = '';

test.beforeAll(async () => {
  await respaldar('pia_contadores/usuarios');
  [admin, olvido] = await Promise.all([crearCuenta('definir-admin', 'admin'), crearCuenta('definir-olvido', 'data_operator', ['directorio'])]);
});

test.afterAll(async () => {
  const creada = (await db.collection('pia_users_roles').where('email', '==', nueva).get()).docs[0];
  if (creada) await borrarCuenta(creada.id);
  await limpiar();
});

const inicio = (page: Page) => page.getByRole('heading', { name: 'Mi trabajo', level: 1 });
const alerta = (page: Page) => page.getByRole('alert').filter({ hasText: /\S/ });

async function abrirUsuarios(page: Page) {
  await ingresar(page, admin);
  await expect(inicio(page)).toBeVisible();
  await page.goto('/usuarios/');
  await expect(page.getByRole('heading', { name: 'Usuarios', level: 1 })).toBeVisible();
}

/** El enlace que el panel muestra una sola vez en el diálogo del resultado. */
async function tomarEnlace(page: Page, titulo: string): Promise<string> {
  const dialogo = page.getByRole('dialog', { name: titulo });
  const enlace = await dialogo.getByLabel('Enlace de un solo uso para definir la contraseña').inputValue();
  await dialogo.getByRole('button', { name: 'Listo' }).click();
  await expect(dialogo).toHaveCount(0);
  return enlace;
}

async function restablecer(page: Page): Promise<string> {
  await page.getByRole('button', { name: `Restablecer contraseña de ${olvido}` }).click();
  await page.getByRole('dialog', { name: 'Restablecer contraseña' }).getByRole('button', { name: 'Crear enlace' }).click();
  return tomarEnlace(page, 'Enlace para restablecer la contraseña');
}

/** Otra persona, en otro navegador. */
const otroNavegador = async (browser: Browser) => (await browser.newContext({ baseURL: origenPanel(loteActual()) })).newPage();

async function escribirClave(page: Page, clave: string, confirmacion = clave) {
  await page.getByRole('textbox', { name: 'Nueva contraseña', exact: true }).fill(clave);
  await page.getByLabel('Confirmar nueva contraseña').fill(confirmacion);
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
}

async function enlaceRechazado(page: Page, enlace: string) {
  await page.goto(enlace);
  await escribirClave(page, claveNueva());
  await expect(alerta(page)).toContainText(MENSAJES_SESION.enlace);
  await expect(page.getByRole('heading', { name: 'Contraseña guardada' })).toHaveCount(0);
}

test('cuenta nueva: con el enlace define su contraseña, entra con ella y el enlace deja de servir', async ({ page, browser }) => {
  await abrirUsuarios(page);
  await page.getByRole('button', { name: 'Nuevo usuario' }).click();
  const alta = page.getByRole('dialog', { name: 'Nuevo usuario' });
  await alta.getByLabel('Correo institucional').fill(nueva);
  await alta.getByLabel('Nombre o dependencia').fill('Unidad E2E que define su contraseña');
  await alta.getByRole('checkbox', { name: 'Directorio' }).check();
  await alta.getByRole('button', { name: 'Crear usuario' }).click();
  const enlace = await tomarEnlace(page, 'Usuario creado');

  const persona = await otroNavegador(browser);
  const direcciones: string[] = [];
  persona.on('request', (r) => { direcciones.push(r.url()); });
  await persona.goto(enlace);
  await expect(persona.getByRole('heading', { name: 'Definir contraseña' })).toBeVisible();
  // El código desaparece de la barra de direcciones y nunca viaja en una dirección (quedaría en registros).
  await expect(persona).toHaveURL('/definir-contrasena/');
  const token = enlace.split('#token=')[1] ?? '';
  expect(token).not.toBe('');

  // Los errores de escritura se corrigen sin gastar el enlace.
  const clave = claveNueva();
  await escribirClave(persona, clave, `${clave}x`);
  await expect(persona.getByText('La confirmación no coincide con la nueva contraseña.')).toBeVisible();
  await escribirClave(persona, 'corta1');
  await expect(alerta(persona).first()).toBeVisible();
  await expect(persona.getByRole('heading', { name: 'Contraseña guardada' })).toHaveCount(0);
  // Una contraseña que solo el servidor puede rechazar: lleva el usuario del correo de la cuenta.
  await escribirClave(persona, `${nueva.split('@')[0]}-2027`);
  await expect(alerta(persona).first()).toBeVisible();
  await expect(persona.getByRole('heading', { name: 'Contraseña guardada' })).toHaveCount(0);

  await escribirClave(persona, clave);
  await expect(persona.getByRole('heading', { name: 'Contraseña guardada' })).toBeVisible();
  expect(direcciones.filter((d) => d.includes(token) && !d.startsWith(`${origenPanel(loteActual())}/definir-contrasena/#`))).toEqual([]);
  await persona.getByRole('link', { name: 'Ir a ingresar' }).click();
  await expect(persona).toHaveURL('/ingresar/');
  await ingresar(persona, nueva, clave);
  await expect(inicio(persona)).toBeVisible();
  await expect(persona.locator('[data-prueba="tarjeta-directorio"]')).toBeVisible();

  // Usado: ni esa persona ni quien encuentre el enlace lo puede repetir, y la contraseña no cambia.
  const curiosa = await otroNavegador(browser);
  await enlaceRechazado(curiosa, enlace);
  await ingresar(curiosa, nueva, clave);
  await expect(inicio(curiosa)).toBeVisible();
  await persona.context().close();
  await curiosa.context().close();
});

test('contraseña restablecida: la anterior sirve hasta definir la nueva; al definirla se cierran sus sesiones', async ({ page, browser }) => {
  const trabajando = await otroNavegador(browser);
  await ingresar(trabajando, olvido);
  await expect(inicio(trabajando)).toBeVisible();

  await abrirUsuarios(page);
  const primero = await restablecer(page);
  const segundo = await restablecer(page);
  expect(segundo).not.toBe(primero);
  // Pedir el enlace no saca a nadie: la sesión abierta sigue.
  await trabajando.goto('/directorio/');
  await expect(trabajando.getByRole('heading', { name: 'Directorio', level: 1 })).toBeVisible();

  const persona = await otroNavegador(browser);
  // El segundo enlace anula el primero.
  await enlaceRechazado(persona, primero);
  const clave = claveNueva();
  await persona.goto(segundo);
  await escribirClave(persona, clave);
  await expect(persona.getByRole('heading', { name: 'Contraseña guardada' })).toBeVisible();

  await trabajando.goto('/directorio/');
  await expect(trabajando).toHaveURL('/ingresar/');
  await ingresar(trabajando, olvido, CLAVE);
  await expect(alerta(trabajando)).toHaveText(MENSAJES_SESION.credenciales);
  await ingresar(trabajando, olvido, clave);
  await expect(inicio(trabajando)).toBeVisible();
  await persona.context().close();
  await trabajando.context().close();
});

test('enlace vencido o incompleto: lo explica y no cambia nada', async ({ page, browser }) => {
  await abrirUsuarios(page);
  const enlace = await restablecer(page);
  const uid = await uidDe(olvido);
  const hash = async () => (await sql('SELECT hash FROM pia_cuentas WHERE uid = $1', [uid]))[0]?.hash;
  const antes = await hash();
  await sql("UPDATE pia_enlaces_contrasena SET creado = creado - interval '2 hours', vence = now() - interval '1 second' WHERE uid = $1", [uid]);
  const persona = await otroNavegador(browser);
  await enlaceRechazado(persona, enlace);

  for (const direccion of ['/definir-contrasena/', '/definir-contrasena/#token=']) {
    await persona.goto('/ingresar/');
    await persona.goto(direccion);
    await expect(alerta(persona)).toHaveText(MENSAJES_SESION.enlace);
    await expect(persona.getByRole('textbox', { name: 'Nueva contraseña', exact: true })).toHaveCount(0);
  }
  // Un código inventado.
  await persona.goto('/ingresar/');
  await enlaceRechazado(persona, `/definir-contrasena/#token=${randomBytes(32).toString('base64url')}`);
  expect(await hash()).toBe(antes);
  await persona.context().close();
});
