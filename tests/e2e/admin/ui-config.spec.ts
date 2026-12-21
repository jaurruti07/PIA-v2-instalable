// Pruebas e2e de «KPIs e imágenes de fondo» contra los emuladores (reglas reales): imagen no publicada
// de la semilla, imagen https, KPI manual, ocultar y restaurar predeterminados. Se restauran las
// colecciones de UI y el paquete ui_config.
import { expect, test } from '@playwright/test';
import { crearCuenta, ingresar, limpiar } from './apoyo-admin';
import { paqueteJson, respaldarColecciones, restaurarColecciones } from './apoyo-contenido-sitio';

test.describe.configure({ mode: 'serial' });

let riesgo = '';

test.beforeAll(async () => {
  test.setTimeout(60_000);
  await respaldarColecciones(['pia_modules_ui_kpis', 'pia_modules_ui_backgrounds', 'pia_modules_ui_section_images'], ['ui_config']);
  riesgo = await crearCuenta('op-ui-riesgo', 'data_operator', ['riesgo']);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  await restaurarColecciones();
  await limpiar();
});

type Ui = { backgrounds: Record<string, { url: string; activo: boolean }[]>; kpis: Record<string, { titulo: string; valor: string; modoValor: string; activo: boolean }[]> };

test('operador de Riesgo: imágenes disponibles, https, KPI manual y restaurar', async ({ page }) => {
  const sufijo = Date.now().toString(36);
  const url = `https://cnc.gob.gt/fondo-${sufijo}.jpg`;
  await ingresar(page, riesgo);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.getByRole('navigation', { name: 'Secciones del panel' }).getByRole('link', { name: 'KPIs e imágenes', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'KPIs e imágenes de fondo', level: 1 })).toBeVisible();
  await expect(page.getByLabel('Módulo').locator('option')).toHaveCount(1);
  // La semilla referencia /img/gestion-de-riesgo.png, que el sitio no publica (archivo dañado).
  await expect(page.getByText(/(no está disponible|no están disponibles) en el sitio público/)).toContainText('/img/gestion-de-riesgo.png');
  const filaDanada = page.getByRole('row').filter({ hasText: '/img/gestion-de-riesgo.png' });
  await expect(filaDanada).toContainText('No disponible');

  // Agregar una imagen: primero http (rechazada), luego https.
  await page.getByRole('button', { name: 'Agregar imagen' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByLabel('Dirección externa (https)').check();
  await dialogo.getByLabel('Dirección https de la imagen').fill('http://cnc.gob.gt/a.jpg');
  await expect(dialogo.getByText('Dirección no válida', { exact: true })).toBeVisible();
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo.getByRole('alert')).toContainText('https://');
  await dialogo.getByLabel('Dirección https de la imagen').fill(url);
  await dialogo.getByLabel('Título (texto alternativo)').fill(`Fondo e2e ${sufijo}`);
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: url })).toContainText('Externa (https)');
  expect((await paqueteJson<Ui>('ui_config')).backgrounds.riesgo?.map((f) => f.url)).toContain(url);

  // Reemplazar la imagen dañada por una publicada.
  await filaDanada.getByRole('button', { name: /^Editar/ }).click();
  // Galería con miniaturas: se elige la tarjeta de la imagen (radio).
  // (el radio está oculto a la vista dentro de su tarjeta: se activa como lo haría un clic en ella)
  await dialogo.locator('input[value="/img/riesgo3.jpg"]').dispatchEvent('click');
  await expect(dialogo.locator('input[value="/img/riesgo3.jpg"]')).toBeChecked();
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByText(/(no está disponible|no están disponibles) en el sitio público/)).toHaveCount(0);

  // KPI: pasar el primero a manual con valor fijo y ocultarlo.
  const primero = page.getByRole('table', { name: /KPIs de Riesgo/ }).getByRole('row').nth(1);
  await primero.getByRole('button', { name: /^Editar/ }).click();
  await dialogo.getByLabel('Origen del valor').selectOption('manual');
  await dialogo.getByLabel(/^Valor/).fill('77');
  await dialogo.getByLabel(/^Título/).fill(`KPI e2e ${sufijo}`);
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(primero).toContainText('77');
  await primero.getByRole('checkbox').click();
  await expect(primero).toContainText('Oculto');
  const kpi = (await paqueteJson<Ui>('ui_config')).kpis.riesgo?.[0];
  expect(kpi).toMatchObject({ titulo: `KPI e2e ${sufijo}`, valor: '77', modoValor: 'manual', activo: false });

  // Restaurar predeterminados (KPIs e imágenes).
  await page.getByRole('button', { name: 'Restaurar predeterminados' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restaurar' }).click();
  await expect(primero).not.toContainText(`KPI e2e ${sufijo}`);
  await page.getByRole('button', { name: 'Restaurar predeterminadas' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restaurar' }).click();
  await expect(page.getByRole('row').filter({ hasText: url })).toHaveCount(0);
  expect((await paqueteJson<Ui>('ui_config')).backgrounds.riesgo?.map((f) => f.url)).not.toContain(url);
  expect(JSON.stringify(await paqueteJson('ui_config'))).not.toContain('pruebas.invalid');
});
