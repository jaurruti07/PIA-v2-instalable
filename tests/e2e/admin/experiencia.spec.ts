// Pruebas e2e de la experiencia del panel: formularios que no pierden trabajo, mostrar/ocultar la
// contraseña, menú lateral en pantallas pequeñas, confirmación al ocultar una página pública y el
// límite absoluto de 12 horas de sesión (con reloj simulado). Cuentas desechables; lo que se cambia
// se restaura en afterAll.
import { expect, test, type Page } from '@playwright/test';
import { crearCuenta, db, ingresar, limpiar, paquete, respaldar } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

let admin = '';

test.beforeAll(async () => {
  test.setTimeout(60_000);
  for (const r of ['published_data/pages_visibility', 'pia_pages_visibility/page_riesgo']) await respaldar(r);
  admin = await crearCuenta('experiencia', 'admin');
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  await limpiar();
});

async function entrarComo(page: Page, email: string) {
  await ingresar(page, email);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
}

test('ingreso: el botón muestra y oculta la contraseña y anuncia su estado', async ({ page }) => {
  await page.goto('/ingresar/');
  const campo = page.getByLabel('Contraseña', { exact: false }).first();
  const boton = page.getByRole('button', { name: 'Mostrar contraseña' });
  await campo.fill('secreta-123');
  await expect(campo).toHaveAttribute('type', 'password');
  await expect(boton).toHaveAttribute('aria-pressed', 'false');
  await boton.click();
  await expect(campo).toHaveAttribute('type', 'text');
  await expect(boton).toHaveAttribute('aria-pressed', 'true');
  await boton.click();
  await expect(campo).toHaveAttribute('type', 'password');
  await expect(page.getByText('Uso exclusivo de personal autorizado.', { exact: false })).toBeVisible();
});

test('formularios: no se pierden cambios al cerrar con Cancelar o Esc', async ({ page }) => {
  await entrarComo(page, admin);
  await page.goto('/vehiculos/');
  await page.getByRole('button', { name: /Nuevo vehículo/ }).click();
  const dialogo = page.getByRole('dialog', { name: 'Nuevo vehículo' });
  await expect(dialogo).toBeVisible();

  // Sin cambios, Cancelar cierra sin preguntar.
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialogo).toBeHidden();

  // Con cambios, Cancelar pregunta; «Seguir editando» conserva lo escrito.
  await page.getByRole('button', { name: /Nuevo vehículo/ }).click();
  await dialogo.getByLabel('Marca').fill('MARCA E2E');
  await expect(dialogo.locator('[data-prueba="sin-guardar"]')).toBeVisible();
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
  const aviso = page.getByRole('dialog', { name: 'Hay cambios sin guardar' });
  await expect(aviso).toBeVisible();
  await expect(aviso.getByRole('button', { name: 'Seguir editando' })).toBeFocused();
  await aviso.getByRole('button', { name: 'Seguir editando' }).click();
  await expect(aviso).toBeHidden();
  await expect(dialogo.getByLabel('Marca')).toHaveValue('MARCA E2E');

  // Esc también pregunta; «Descartar cambios» cierra.
  await dialogo.getByLabel('Marca').focus();
  await page.keyboard.press('Escape');
  await expect(aviso).toBeVisible();
  await aviso.getByRole('button', { name: 'Descartar cambios' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Vehículos', level: 1 })).toBeVisible();
});

test('visibilidad: ocultar una página pide confirmación y cancelar no cambia nada', async ({ page }) => {
  await entrarComo(page, admin);
  await page.goto('/paginas/');
  const interruptor = page.getByRole('switch', { name: /Riesgo en la Mira/ });
  // Punto de partida: visible (mostrar no pide confirmación).
  if (!(await interruptor.isChecked())) await interruptor.click();
  await expect(interruptor).toBeChecked({ timeout: 15_000 });
  await expect(page.getByRole('link', { name: /Abrir página pública de «Riesgo en la Mira»/ })).toHaveAttribute('target', '_blank');
  await expect(page.getByRole('link', { name: /Ir al módulo de «Riesgo en la Mira»/ })).toHaveAttribute('href', /\/riesgo\/?$/);

  const antesPaquete = paquete<{ pages: Record<string, boolean> }>((await db.doc('published_data/pages_visibility').get()).data()).pages.riesgo;
  await interruptor.click();
  const confirmar = page.getByRole('dialog').filter({ hasText: 'Ocultar «Riesgo en la Mira»' });
  await expect(confirmar).toBeVisible();
  await confirmar.getByRole('button', { name: 'Cancelar' }).click();
  await expect(interruptor).toBeChecked();
  const despues = paquete<{ pages: Record<string, boolean> }>((await db.doc('published_data/pages_visibility').get()).data()).pages.riesgo;
  expect(despues).toBe(antesPaquete);

  // Confirmado, se oculta; mostrar de nuevo no pide confirmación.
  await interruptor.click();
  await confirmar.getByRole('button', { name: 'Ocultar página' }).click();
  await expect(interruptor).not.toBeChecked({ timeout: 15_000 });
  await expect(page.locator('[data-prueba="paginas-ocultas"]')).not.toHaveText('0');
  await interruptor.click();
  await expect(page.getByRole('dialog').filter({ hasText: 'Ocultar' })).toHaveCount(0);
  await expect(interruptor).toBeChecked({ timeout: 15_000 });
});

test('pantallas pequeñas: el menú se abre como cajón y se cierra al elegir una sección', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await entrarComo(page, admin);
  const menuLateral = page.getByRole('navigation', { name: 'Secciones del panel' });
  await expect(menuLateral).toBeHidden();
  await page.getByRole('button', { name: 'Menú' }).click();
  const cajon = page.getByRole('dialog', { name: 'Menú del panel' });
  await expect(cajon).toBeVisible();
  await cajon.getByRole('link', { name: 'Usuarios' }).click();
  await expect(page.getByRole('heading', { name: 'Usuarios', level: 1 })).toBeVisible();
  await expect(cajon).toBeHidden();
  // Esc también lo cierra.
  await page.getByRole('button', { name: 'Menú' }).click();
  await expect(cajon).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(cajon).toBeHidden();
});

test('sesión: se cierra 12 horas después del ingreso y la pantalla de ingreso explica el motivo', async ({ page }) => {
  await page.clock.install();
  await entrarComo(page, admin);
  // Se adelanta el reloj del navegador más de 12 horas; la revisión periódica cierra la sesión.
  await page.clock.fastForward('12:01:00');
  await expect(page.getByRole('heading', { name: 'Panel de administración' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/pasaron 12 horas desde que ingresó/)).toBeVisible();
});
