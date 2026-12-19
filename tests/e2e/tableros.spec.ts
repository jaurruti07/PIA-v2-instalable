// Tu Gobierno en Números (sitio Next) contra los emuladores con los datos iniciales
// (scripts/firebase/datos-iniciales/tableros.json: 82 tableros, 28 de Ministerios).
import { expect, test, type Page } from '@playwright/test';
import { fijarVisibilidad } from './apoyo';

const PAGINA = '/es/gobierno_en_numeros/';

let restaurar: (() => Promise<void>) | null = null;
test.beforeAll(async () => { restaurar = await fijarVisibilidad({ tableros: true }); });
test.afterAll(async () => { await restaurar?.(); });

let violacionesCsp: string[] = [];
test.beforeEach(async ({ page }) => {
  violacionesCsp = [];
  page.on('console', (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) violacionesCsp.push(m.text()); });
});
test.afterEach(() => {
  expect(violacionesCsp, 'violaciones de CSP en consola').toEqual([]);
});

const tarjetas = (page: Page) => page.locator('#directorio article.dir-card');
const contador = (page: Page, nombre: string) =>
  page.locator('#directorio .counter-badge').filter({ hasText: nombre }).locator('.counter-val');

async function abrir(page: Page) {
  await page.goto(PAGINA);
  await expect(tarjetas(page)).toHaveCount(12);
}

test('carga el directorio: contadores, 12 tarjetas y paginación', async ({ page }) => {
  await abrir(page);
  await expect(contador(page, 'Tableros disponibles')).toHaveText('82');
  await expect(contador(page, 'Ministerios')).toHaveText('28');
  await expect(page.getByRole('navigation', { name: 'Paginación de los tableros' }).getByRole('button')).toHaveCount(7);
  await page.getByRole('button', { name: 'Página 7' }).click();
  await expect(tarjetas(page)).toHaveCount(10);
  await expect(page.getByRole('button', { name: 'Página 7' })).toHaveAttribute('aria-current', 'page');
});

test('filtros en cascada, chip activo y restablecer', async ({ page }) => {
  await abrir(page);
  await page.getByLabel('Tipo institución').selectOption('Ministerios');
  await expect(contador(page, 'Resultados filtrados')).toHaveText('28');
  await expect(page.getByRole('list', { name: 'Filtros activos' })).toContainText('Ministerios');
  // La lista de instituciones se limita al tipo elegido.
  const opciones = await page.getByLabel('Institución', { exact: true }).locator('option').allTextContents();
  expect(opciones.length).toBeGreaterThan(1);
  expect(opciones.slice(1).every((o) => o.startsWith('Ministerio'))).toBe(true);
  await page.getByRole('button', { name: 'Restablecer filtros' }).click();
  await expect(contador(page, 'Resultados filtrados')).toHaveText('82');
});

test('búsqueda libre por siglas y botón de limpiar', async ({ page }) => {
  await abrir(page);
  const campo = page.getByRole('searchbox', { name: 'Búsqueda libre' });
  await campo.fill('MAGA');
  await expect(tarjetas(page).first()).toContainText('Ministerio de Agricultura');
  await expect(page.getByRole('status').filter({ hasText: 'coincid' })).toContainText('tablero');
  await page.getByRole('button', { name: 'Limpiar texto' }).click();
  await expect(campo).toHaveValue('');
  await expect(tarjetas(page)).toHaveCount(12);
});

test('ficha de detalle: enlace seguro y cierre con Esc', async ({ page }) => {
  await abrir(page);
  const boton = page.getByRole('button', { name: /^Detalles de / }).first();
  await boton.click();
  const dialogo = page.getByRole('dialog');
  await expect(dialogo).toBeVisible();
  const abrirTablero = dialogo.getByRole('link', { name: /Abrir Tablero/ });
  await expect(abrirTablero).toHaveAttribute('href', /^https:\/\//);
  await expect(abrirTablero).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(abrirTablero).toHaveAttribute('target', '_blank');
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(boton).toBeFocused();
});

test('vista de lista y tema oscuro (se recuerda)', async ({ page }) => {
  await abrir(page);
  await page.getByRole('button', { name: 'Lista' }).click();
  await expect(page.locator('#directorio .dir-grid')).toHaveClass(/list-view/);
  await page.getByRole('button', { name: 'Cambiar tema' }).click();
  await expect(page.locator('#directorio')).toHaveClass(/theme-dark/);
  await page.reload();
  await expect(page.locator('#directorio')).toHaveClass(/theme-dark/);
  await page.getByRole('button', { name: 'Cambiar tema' }).click();
  await expect(page.locator('#directorio')).not.toHaveClass(/theme-dark/);
});

test('preguntas frecuentes se abren sin JavaScript propio (<details>)', async ({ page }) => {
  await abrir(page);
  const pregunta = page.locator('#faq details').first();
  await pregunta.locator('summary').click();
  await expect(pregunta).toHaveAttribute('open', '');
});

test('ruta heredada /gobierno_en_numeros/ lleva a /es/gobierno_en_numeros/', async ({ page }) => {
  await page.goto('/gobierno_en_numeros/');
  await expect(page).toHaveURL(/\/es\/gobierno_en_numeros\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Gobierno en Números');
});

test('otro idioma: /en/gobierno_en_numeros/ en inglés', async ({ page }) => {
  await page.goto('/en/gobierno_en_numeros/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Accountability Dashboards' })).toBeVisible();
  await expect(page.locator('#directorio .counter-badge').filter({ hasText: 'Ministries' }).locator('.counter-val')).toHaveText('28');
});

test('página oculta en pages_visibility: redirige a la portada', async ({ page }) => {
  const deshacer = await fijarVisibilidad({ tableros: false });
  try {
    await page.goto(PAGINA);
    await page.waitForURL((u) => u.pathname === '/' || /^\/[a-z]{2,3}\/$/.test(u.pathname));
    await expect(page.locator('#directorio')).toHaveCount(0);
  } finally {
    await deshacer();
  }
});
