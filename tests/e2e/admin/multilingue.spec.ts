// Pruebas e2e de «Guía multilingüe» contra los emuladores (reglas reales): estado de traducciones,
// agregar y quitar un término del diccionario, y guía de la portada. Se restauran
// pia_multilingual_guide y el paquete multilingual.
import { expect, test } from '@playwright/test';
import { crearCuenta, ingresar, limpiar } from './apoyo-admin';
import { paqueteJson, respaldarColecciones, restaurarColecciones } from './apoyo-contenido-sitio';

test.describe.configure({ mode: 'serial' });

let guia = '';

test.beforeAll(async () => {
  test.setTimeout(60_000);
  await respaldarColecciones(['pia_multilingual_guide'], ['multilingual']);
  guia = await crearCuenta('op-guia', 'data_operator', ['multilingual-guide']);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  await restaurarColecciones();
  await limpiar();
});

type Multi = { i18n: Record<string, Record<string, string>>; portal: Record<string, { modules: Record<string, { title: string }> }> };

test('operador de la guía: diccionario por idioma y guía de la portada', async ({ page }) => {
  const sufijo = Date.now().toString(36);
  await ingresar(page, guia);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.getByRole('navigation', { name: 'Secciones del panel' }).getByRole('link', { name: 'Guía multilingüe' }).click();
  await expect(page.getByRole('heading', { name: 'Guía multilingüe', level: 1 })).toBeVisible();
  // Sin acceso a textos guardados: se avisa que se usa el texto original.
  await expect(page.getByText(/Su cuenta no puede leer los textos guardados/)).toBeVisible();
  await expect(page.getByRole('table', { name: /por idioma y fuente/ }).getByRole('row', { name: /K'iche'/ })).toBeVisible();

  await page.getByLabel('Idioma', { exact: true }).selectOption('kiche');
  await expect(page.getByText(/45 de 80 términos en K'iche'/)).toBeVisible();
  const termino = `Prueba ${sufijo}`;
  await page.getByLabel(/Texto en español/).fill(termino);
  await page.getByLabel("Traducción en K'iche'").fill(`Tijonik ${sufijo}`);
  await page.getByRole('button', { name: 'Agregar a la lista' }).click();
  await expect(page.getByText(/46 de 80 términos/)).toBeVisible();
  await page.getByRole('button', { name: 'Guardar diccionario' }).click();
  await expect(page.getByText(/1 cambio guardado/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardar diccionario' })).toHaveCount(0);
  expect((await paqueteJson<Multi>('multilingual')).i18n.kiche?.[termino]).toBe(`Tijonik ${sufijo}`);

  // Término de más de 64 caracteres: no se puede (límite del modelo).
  await page.getByLabel(/Texto en español/).fill('x'.repeat(65));
  await page.getByLabel("Traducción en K'iche'").fill('y');
  await page.getByRole('button', { name: 'Agregar a la lista' }).click();
  await expect(page.getByText(/como máximo 64 caracteres/)).toBeVisible();

  // Quitar el término.
  await page.getByRole('row').filter({ hasText: termino }).getByRole('button', { name: 'Quitar' }).click();
  await page.getByRole('button', { name: 'Guardar diccionario' }).click();
  await expect(page.getByRole('button', { name: 'Guardar diccionario' })).toHaveCount(0);
  await expect(page.getByText(/45 de 80 términos/)).toBeVisible();
  await expect.poll(async () => (await paqueteJson<Multi>('multilingual')).i18n.kiche?.[termino]).toBeUndefined();

  // Guía de la portada en inglés. El término rechazado sigue escrito: cambiar de pestaña lo
  // descartaría, así que se pregunta antes (mecanismo único de cambios sin guardar).
  await page.getByRole('tab', { name: 'Guía de la portada' }).click();
  const descartar = page.getByRole('dialog', { name: 'Hay cambios sin guardar' });
  await expect(descartar).toBeVisible();
  await descartar.getByRole('button', { name: 'Descartar cambios' }).click();
  await expect(page.getByRole('tab', { name: 'Guía de la portada' })).toHaveAttribute('aria-selected', 'true');
  await page.getByLabel('Idioma', { exact: true }).selectOption('en');
  // Se escribe SIN esperar a que aparezca la guía en inglés (rondas 6-7): mientras se resuelve el cambio
  // de idioma los campos están deshabilitados (Guias.tsx, useIdiomaGuia) y `fill` espera a que se puedan
  // editar. Antes, lo escrito caía en el formulario anterior y se perdía sin aviso; el guardado y el
  // paquete de abajo comprueban que llega a la guía en inglés.
  const titulo = page.getByRole('textbox', { name: 'Título' }).first();
  await titulo.fill(`Guide ${sufijo}`);
  await expect(page.getByRole('textbox', { name: 'Nombre del idioma' })).toHaveValue(/English/);
  await page.getByRole('button', { name: 'Guardar guía' }).click();
  await expect(page.getByText(/Guía de la portada \(Inglés\) guardada/)).toBeVisible();
  expect((await paqueteJson<Multi>('multilingual')).portal.en?.modules.full?.title).toBe(`Guide ${sufijo}`);
  expect(JSON.stringify(await paqueteJson('multilingual'))).not.toContain('pruebas.invalid');
});
