// Pruebas e2e de «Textos del sitio» contra los emuladores (reglas reales): validación de texto plano,
// guardar y publicar, conflicto por texto y restaurar. Se restauran pia_site_texts y los paquetes.
import { expect, test } from '@playwright/test';
import { crearCuenta, db, ingresar, limpiar } from './apoyo-admin';
import { paqueteJson, respaldarColecciones, restaurarColecciones } from './apoyo-contenido-sitio';

test.describe.configure({ mode: 'serial' });

let portal = '';
let directorio = '';

test.beforeAll(async () => {
  test.setTimeout(60_000);
  await respaldarColecciones(['pia_site_texts'], ['texts_portal', 'texts_directorio']);
  portal = await crearCuenta('op-textos-portal', 'data_operator', ['portal']);
  directorio = await crearCuenta('op-textos-dir', 'data_operator', ['directorio']);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  await restaurarColecciones();
  await limpiar();
});

test('operador del portal: texto plano, guardar, conflicto y restaurar', async ({ page }) => {
  const nuevo = `Transparencia e2e ${Date.now().toString(36)}`;
  await ingresar(page, portal);
  await expect(page.getByRole('heading', { name: 'Tablero', exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: 'Secciones del panel' }).getByRole('link', { name: 'Textos del sitio' }).click();
  await expect(page.getByRole('heading', { name: 'Textos del sitio', level: 1 })).toBeVisible();
  // El operador del portal solo ve el portal.
  await expect(page.getByLabel('Página', { exact: true })).toHaveText(/Portal principal/);
  await expect(page.getByLabel('Página', { exact: true }).locator('option')).toHaveCount(1);

  await page.getByLabel('Buscar texto, etiqueta o clave').fill('hero.eyebrow');
  await expect(page.getByText(/^1 de \d+ textos\.$/)).toBeVisible();
  const campo = page.getByLabel('Cintillo superior de portada');
  await campo.fill('Hola <b>mundo</b>');
  await expect(page.getByText(/Solo se admite texto plano/)).toBeVisible();
  await page.getByRole('button', { name: /Guardar 1 cambio/ }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Revise 1 texto' })).toBeVisible();

  await campo.fill(nuevo);
  await page.getByRole('button', { name: /Guardar 1 cambio/ }).click();
  await expect(page.getByText('Se guardaron 1 texto(s).', { exact: false })).toBeVisible();
  await expect(page.getByText('Personalizado', { exact: true })).toBeVisible();
  expect((await paqueteJson<Record<string, string>>('texts_portal'))['hero.eyebrow']).toBe(nuevo);
  expect(JSON.stringify(await paqueteJson('texts_portal'))).not.toContain('pruebas.invalid');

  // Otro operador cambia el mismo texto por detrás: al guardar, conflicto con el valor vigente.
  const docs = await db.collection('pia_site_texts').where('module_key', '==', 'portal').where('text_key', '==', 'hero.eyebrow').get();
  expect(docs.size).toBe(1);
  await docs.docs[0]!.ref.update({ text_value: `${nuevo} (otro)` });
  await campo.fill(`${nuevo} (mío)`);
  await page.getByRole('button', { name: /Guardar 1 cambio/ }).click();
  await expect(page.getByText(/Texto vigente ahora: «.*\(otro\)»/)).toBeVisible();
  // Mis cambios se conservan; al volver a guardar se aplican sobre lo vigente.
  await expect(campo).toHaveValue(`${nuevo} (mío)`);
  await page.getByRole('button', { name: /Guardar 1 cambio/ }).click();
  await expect(page.getByText('Se guardaron 1 texto(s).', { exact: false })).toBeVisible();
  expect((await paqueteJson<Record<string, string>>('texts_portal'))['hero.eyebrow']).toBe(`${nuevo} (mío)`);

  // Restaurar el original quita la edición del paquete.
  await page.getByRole('button', { name: 'Restaurar original' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restaurar' }).click();
  await expect(page.getByText('1 texto(s) restaurados al original.')).toBeVisible();
  expect(await paqueteJson<Record<string, string>>('texts_portal')).not.toHaveProperty('hero.eyebrow');
});

test('operador de Directorio: solo su página; sin acceso a la guía multilingüe', async ({ page }) => {
  await ingresar(page, directorio);
  await expect(page.getByRole('heading', { name: 'Tablero', exact: true })).toBeVisible();
  const menu = page.getByRole('navigation', { name: 'Secciones del panel' });
  await expect(menu.getByRole('link', { name: 'Guía multilingüe' })).toHaveCount(0);
  await menu.getByRole('link', { name: 'Textos del sitio' }).click();
  await expect(page.getByLabel('Página', { exact: true })).toHaveText(/Directorio Acceso al Ejecutivo/);
  await expect(page.getByLabel('Página', { exact: true }).locator('option')).toHaveCount(1);
});
