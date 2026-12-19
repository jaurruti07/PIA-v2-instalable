// Directorio: Acceso al Ejecutivo (sitio Next) contra los emuladores con los datos de desarrollo
// (paquete `directorio`, 67 instituciones; 14 Secretarías).
import { expect, test } from '@playwright/test';
import { fijarVisibilidad } from './apoyo';

const PAGINA = '/es/directorio/';
// La ruta heredada solo existe en la exportación estática (página puente de postbuild).
const SOLO_ESTATICO = Boolean(process.env.PIA_E2E_DEV);

let restaurar: (() => Promise<void>) | null = null;
test.beforeAll(async () => { restaurar = await fijarVisibilidad({ directorio: true }); });
test.afterAll(async () => { await restaurar?.(); });

let violacionesCsp: string[] = [];
test.beforeEach(async ({ page }) => {
  violacionesCsp = [];
  page.on('console', (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) violacionesCsp.push(m.text()); });
});
test.afterEach(() => { expect(violacionesCsp, 'violaciones de CSP en consola').toEqual([]); });

const filas = (page: import('@playwright/test').Page) => page.locator('#directorio .dir-list-item');
const resumen = (page: import('@playwright/test').Page) => page.locator('#directorio .dir-pagination-info');

test('listado inicial: 67 instituciones en páginas de 10', async ({ page }) => {
  await page.goto(PAGINA);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Directorio');
  await expect(filas(page)).toHaveCount(10);
  await expect(resumen(page)).toContainText('de 67 instituciones');
  await expect(resumen(page)).toContainText('Página 1 de 7');
});

test('filtro por tipo de dependencia y búsqueda libre sin tildes', async ({ page }) => {
  await page.goto(PAGINA);
  await page.getByRole('combobox', { name: 'Tipo dependencia' }).selectOption('Secretarías');
  await expect(resumen(page)).toContainText('de 14 instituciones');
  await expect(page.locator('.active-filter-chip')).toContainText(['Secretarías']);
  await page.getByRole('button', { name: 'Restablecer filtros' }).click();
  await expect(resumen(page)).toContainText('de 67 instituciones');

  await page.getByRole('textbox', { name: 'Búsqueda libre' }).fill('economia');
  await expect(filas(page).first()).toContainText('Ministerio de Economía');
  await page.getByRole('button', { name: 'Quitar filtro: “economia”' }).click();
  await expect(resumen(page)).toContainText('de 67 instituciones');
});

test('paginación: ir a la página 3 y volver', async ({ page }) => {
  await page.goto(PAGINA);
  const nav = page.getByRole('navigation', { name: 'Paginación del directorio' });
  await nav.getByRole('button', { name: 'Página 3' }).click();
  await expect(resumen(page)).toContainText('Página 3 de 7');
  await expect(nav.getByRole('button', { name: 'Página 3' })).toHaveAttribute('aria-current', 'page');
  await nav.getByRole('button', { name: 'Anterior' }).click();
  await expect(resumen(page)).toContainText('Página 2 de 7');
});

test('ficha: abre, cambia de pestaña con el teclado y se cierra con Esc', async ({ page }) => {
  await page.goto(PAGINA);
  const detalles = page.getByRole('button', { name: /^Ver detalles de / }).first();
  await detalles.click();
  const dialogo = page.locator('dialog[open]');
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByRole('tab', { name: /Información General/ })).toHaveAttribute('aria-selected', 'true');
  await dialogo.getByRole('tab', { name: /Información General/ }).press('ArrowRight');
  await expect(dialogo.getByRole('tab', { name: /Acceso a la Información/ })).toHaveAttribute('aria-selected', 'true');
  await expect(dialogo.getByRole('button', { name: /Exportar Ficha a PDF/ })).toBeVisible();
  for (const rel of await dialogo.locator('a[target="_blank"]').evaluateAll((as) => as.map((a) => a.getAttribute('rel')))) {
    expect(rel).toBe('noopener noreferrer');
  }
  await page.keyboard.press('Escape');
  await expect(dialogo).toHaveCount(0);
  await expect(detalles).toBeFocused();
});

test('vista de tarjetas: la tarjeta gira y solo su cara visible es interactiva', async ({ page }) => {
  await page.goto(PAGINA);
  await page.getByRole('group', { name: 'Modo de visualización' }).getByRole('button', { name: 'Tarjetas' }).click();
  const tarjeta = page.locator('#directorio .flip-card').first();
  await expect(tarjeta.locator('.flip-back')).toHaveAttribute('inert', '');
  await tarjeta.getByRole('button', { name: /^Ver detalles/ }).first().click();
  await expect(tarjeta).toHaveClass(/flipped/);
  await expect(tarjeta.locator('.flip-front')).toHaveAttribute('inert', '');
});

test('exportaciones: PDF y Excel del listado filtrado', async ({ page }) => {
  await page.goto(PAGINA);
  await expect(filas(page)).toHaveCount(10);
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Exportar PDF/ }).click()]);
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);
  const [xlsx] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Exportar Excel/ }).click()]);
  expect(xlsx.suggestedFilename()).toMatch(/\.xlsx$/);
});

test('ruta heredada /directorio/ lleva a /es/directorio/', async ({ page }) => {
  test.skip(SOLO_ESTATICO, 'la página puente solo existe en la exportación estática');
  await page.goto('/directorio/');
  await expect(page).toHaveURL(/\/es\/directorio\/$/);
});

test('cambio de idioma: inglés con nombres de instituciones en español', async ({ page }) => {
  await page.goto(PAGINA);
  await page.getByRole('combobox', { name: 'Cambiar idioma' }).selectOption('en');
  await expect(page).toHaveURL(/\/en\/directorio\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('textbox', { name: 'Free search' })).toBeVisible();
  await expect(page.locator('#directorio .dir-pagination-info')).toContainText('67');
  await expect(page.getByRole('combobox', { name: /type/i }).first()).toContainText('Secretarías');
});

test('página oculta en pages_visibility: redirige a la portada', async ({ page }) => {
  const deshacer = await fijarVisibilidad({ directorio: false });
  try {
    await page.goto(PAGINA);
    await page.waitForURL((u) => u.pathname === '/' || /^\/es\/?$/.test(u.pathname));
    await expect(page.locator('#directorio .dir-list-item')).toHaveCount(0);
  } finally {
    await deshacer();
  }
});
