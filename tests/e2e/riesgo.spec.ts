// Riesgo en la Mira (sitio Next) contra los emuladores con los datos iniciales
// (scripts/firebase/datos-iniciales/riesgo.json: 2025 con 68 instituciones — 14 cumplen, 7 parcial,
// 47 en proceso —; 2026 en proceso y 2027/2028 sin iniciar, sin instituciones).
import { expect, test, type Page } from '@playwright/test';
import { fijarVisibilidad } from './apoyo';

const PAGINA = '/es/riesgo/';

let restaurar: (() => Promise<void>) | null = null;
test.beforeAll(async () => { restaurar = await fijarVisibilidad({ riesgo: true }); });
test.afterAll(async () => { await restaurar?.(); });

let violacionesCsp: string[] = [];
test.beforeEach(async ({ page }) => {
  violacionesCsp = [];
  page.on('console', (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) violacionesCsp.push(m.text()); });
});
test.afterEach(() => {
  expect(violacionesCsp, 'violaciones de CSP en consola').toEqual([]);
});

const filas = (page: Page) => page.locator('#catalogo table.institution-table tbody tr');
const catalogo = (page: Page) => page.locator('#catalogo');

async function abrir(page: Page) {
  await page.goto(PAGINA);
  await expect(filas(page)).toHaveCount(10);
}

test('encabezado: semáforo del año más reciente con datos', async ({ page }) => {
  await abrir(page);
  const semaforo = page.locator('.semaforo-grid');
  await expect(semaforo.locator('.sem-cell.verde .sem-num')).toHaveText('14');
  await expect(semaforo.locator('.sem-cell.amarillo .sem-num')).toHaveText('7');
  await expect(semaforo.locator('.sem-cell.naranja .sem-num')).toHaveText('47');
  await expect(semaforo.locator('.sem-cell.rojo .sem-num')).toHaveText('68');
  await expect(page.getByRole('button', { name: '2025', exact: true }).first()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#datos-gestion .kpi-card.green .kpi-num')).toHaveText('21%');
});

test('año sin datos: aviso con el estado de recolección y no cambia el año', async ({ page }) => {
  await abrir(page);
  const anio = page.locator('.year-buttons').getByRole('button', { name: '2027' });
  await expect(anio).toHaveAttribute('aria-disabled', 'true');
  // aria-disabled: Playwright no lo considera habilitado, pero el botón sigue enfocable y al
  // pulsarlo explica por qué no hay datos (como el sitio heredado).
  await anio.click({ force: true });
  const aviso = page.getByRole('dialog', { name: 'Recolección no iniciada' });
  await expect(aviso).toBeVisible();
  await aviso.getByRole('button', { name: 'Entendido' }).click();
  await expect(aviso).toBeHidden();
  await expect(page.locator('.year-buttons').getByRole('button', { name: '2025' })).toHaveAttribute('aria-pressed', 'true');
});

test('catálogo: filtro por estado, búsqueda y paginación', async ({ page }) => {
  await abrir(page);
  await catalogo(page).getByLabel('Filtrar por estado').selectOption('cumple');
  await expect(catalogo(page).getByRole('status')).toHaveText('14 instituciones de 68');
  await expect(filas(page).first()).toContainText('Cumple');
  await catalogo(page).getByRole('button', { name: 'Limpiar' }).click();
  await catalogo(page).getByRole('searchbox', { name: 'Buscar institución por nombre o siglas' }).fill('MAGA');
  await expect(filas(page)).toHaveCount(1);
  await catalogo(page).getByRole('button', { name: 'Limpiar' }).click();
  await catalogo(page).getByRole('button', { name: 'Página 7' }).click();
  await expect(filas(page)).toHaveCount(8);
  await expect(catalogo(page).getByRole('button', { name: 'Página siguiente' })).toBeDisabled();
});

test('ficha de institución: favorita persistente y cierre con Esc', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => localStorage.removeItem('riesgo_followed_insts'));
  const ver = catalogo(page).getByRole('button', { name: /^Ver detalles de / }).first();
  await ver.click();
  const ficha = page.getByRole('dialog', { name: /\(Año: 2025\)/ });
  await expect(ficha).toBeVisible();
  await expect(ficha).toContainText('Verificación de pasos');
  const favorita = ficha.getByRole('button', { name: /favorita para seguimiento/ });
  await favorita.click();
  await expect(favorita).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(ficha).toBeHidden();
  await expect(ver).toBeFocused();
  await catalogo(page).getByLabel('Filtrar favoritas').selectOption('fav');
  await expect(filas(page)).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem('riesgo_followed_insts'))).toMatch(/^\[\d+\]$/);
  await page.evaluate(() => localStorage.removeItem('riesgo_followed_insts'));
});

test('riesgos frecuentes: "Ver más" abre el detalle', async ({ page }) => {
  await abrir(page);
  await expect(page.locator('#riesgos .risk-card')).toHaveCount(16);
  // El nombre accesible es el texto visible de la tarjeta (título, descripción y «Ver más»; WCAG 2.5.3).
  await page.getByRole('button', { name: /Ver más$/ }).first().click();
  const detalle = page.getByRole('dialog');
  await expect(detalle).toContainText('Categoría:');
  await detalle.getByRole('button', { name: 'Cerrar' }).click();
  await expect(detalle).toBeHidden();
});

test('gráfica SVG: tipos, años comparados y pastel', async ({ page }) => {
  await abrir(page);
  const grafica = page.locator('#cumplimiento');
  await expect(grafica.locator('svg.grafica-svg rect')).toHaveCount(10);
  await grafica.getByRole('button', { name: '2026', exact: true }).click();
  await grafica.getByRole('button', { name: 'Actualizar' }).click();
  await expect(grafica.locator('.grafica-leyenda li')).toHaveText(['Año 2025', 'Año 2026']);
  await expect(grafica.locator('svg.grafica-svg rect')).toHaveCount(20);
  await grafica.getByLabel('Tipo:').selectOption('line');
  await expect(grafica.locator('svg.grafica-svg polyline')).toHaveCount(2);
  await grafica.getByLabel('Tipo:').selectOption('pie');
  await expect(grafica.locator('svg.grafica-svg path')).toHaveCount(3);
  await expect(grafica.getByRole('navigation', { name: 'Paginación de la gráfica' })).toHaveCount(0);
});

test('ruta heredada /riesgo/ lleva a /es/riesgo/', async ({ page }) => {
  await page.goto('/riesgo/');
  await expect(page).toHaveURL(/\/es\/riesgo\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Riesgo en la Mira');
});

test('otro idioma: /en/riesgo/ en inglés', async ({ page }) => {
  await page.goto('/en/riesgo/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Institution catalog' })).toBeVisible();
  await expect(page.locator('#catalogo')).toContainText('Compliant');
});

test('página oculta en pages_visibility: redirige a la portada', async ({ page }) => {
  const deshacer = await fijarVisibilidad({ riesgo: false });
  try {
    await page.goto(PAGINA);
    await page.waitForURL((u) => u.pathname === '/' || /^\/[a-z]{2,3}\/$/.test(u.pathname));
    await expect(page.locator('#catalogo')).toHaveCount(0);
  } finally {
    await deshacer();
  }
});
