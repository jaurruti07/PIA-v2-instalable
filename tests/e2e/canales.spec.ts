// Canales por la Integridad (sitio Next) contra los emuladores con los datos de desarrollo
// (paquete `canales`, 66 instituciones; 15 Secretarías; protocolos y tablero CNC ocultos en
// `canales_settings`).
import { expect, test, type Page } from '@playwright/test';
import { fijarVisibilidad } from './apoyo';

const PAGINA = '/es/canales-por-la-integridad/';
const SOLO_ESTATICO = Boolean(process.env.PIA_E2E_DEV);

let restaurar: (() => Promise<void>) | null = null;
test.beforeAll(async () => { restaurar = await fijarVisibilidad({ canales: true }); });
test.afterAll(async () => { await restaurar?.(); });

let violacionesCsp: string[] = [];
test.beforeEach(async ({ page }) => {
  violacionesCsp = [];
  page.on('console', (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) violacionesCsp.push(m.text()); });
});
test.afterEach(() => { expect(violacionesCsp, 'violaciones de CSP en consola').toEqual([]); });

const contador = (page: Page, n: number) => page.locator('#can-contadores .counter-val').nth(n);
const tarjetas = (page: Page) => page.locator('#directorio .flip-card');

async function vistaLista(page: Page) {
  await page.getByRole('group', { name: 'Modo de visualización' }).getByRole('button', { name: 'Lista' }).click();
}

test('carga: tarjetas por defecto, indicadores y leyenda', async ({ page }) => {
  await page.goto(PAGINA);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Integridad');
  await expect(tarjetas(page)).toHaveCount(66);
  await expect(contador(page, 0)).toHaveText('66');
  // Sin protocolos en canales_settings: solo dos contadores y sin insignias de protocolo.
  await expect(page.locator('#can-contadores .counter-badge')).toHaveCount(2);
  await expect(page.locator('.protocolo-badge')).toHaveCount(0);
  await expect(page.locator('.channels-legend .channel-pill')).toHaveCount(5);
});

test('filtros: se aplican con «Buscar» o Enter, no al cambiar el control', async ({ page }) => {
  await page.goto(PAGINA);
  await expect(contador(page, 0)).toHaveText('66');
  await page.getByRole('combobox', { name: 'Tipo institución' }).selectOption('Secretarías');
  await expect(contador(page, 0)).toHaveText('66');
  await expect(page.getByText('Pulse «Buscar» o Enter para aplicar los filtros.')).toBeVisible();
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(contador(page, 0)).toHaveText('15');
  await expect(tarjetas(page)).toHaveCount(15);

  await page.getByRole('button', { name: 'Restablecer filtros' }).click();
  await expect(contador(page, 0)).toHaveText('66');
  const campo = page.getByRole('textbox', { name: 'Búsqueda libre' });
  await campo.fill('economia');
  await campo.press('Enter');
  await expect(tarjetas(page)).toHaveCount(1);
  await expect(tarjetas(page).first()).toContainText('Ministerio de Economía');
  // Limpiar el texto de una búsqueda aplicada la quita de inmediato.
  await page.getByRole('button', { name: 'Limpiar texto' }).click();
  await expect(contador(page, 0)).toHaveText('66');
});

test('vista de lista: paginación de 10 y se recuerda la vista', async ({ page }) => {
  await page.goto(PAGINA);
  await vistaLista(page);
  const info = page.locator('.dir-list-page-info');
  await expect(page.locator('.dir-list-item')).toHaveCount(10);
  await expect(info).toContainText('de 66 instituciones');
  await expect(info).toContainText('Página 1 de 7');
  const nav = page.getByRole('navigation', { name: 'Paginación del listado de canales' });
  await nav.getByRole('button', { name: 'Ir a página 3' }).click();
  await expect(info).toContainText('Mostrando 21 - 30');
  await nav.getByRole('button', { name: 'Página siguiente' }).click();
  await expect(info).toContainText('Página 4 de 7');
  await page.reload();
  await expect(page.locator('.dir-list-item')).toHaveCount(10);
  await page.getByRole('group', { name: 'Modo de visualización' }).getByRole('button', { name: 'Tarjetas' }).click();
});

test('ficha: pestañas, favorito y cierre con Esc', async ({ page }) => {
  await page.goto(PAGINA);
  await vistaLista(page);
  const detalles = page.getByRole('button', { name: /^Ver detalles de / }).first();
  await detalles.click();
  const dialogo = page.locator('dialog[open]');
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByRole('tab', { name: /Canales/ })).toHaveAttribute('aria-selected', 'true');
  await expect(dialogo.locator('.modal-channel-card')).toHaveCount(5);
  await dialogo.getByRole('tab', { name: /Información completa/ }).click();
  await expect(dialogo.getByRole('tabpanel')).toContainText('Datos de contacto');
  await expect(dialogo.getByRole('button', { name: /Exportar Ficha a PDF/ })).toBeVisible();
  const favorito = dialogo.getByRole('button', { name: /como favorito$/ });
  await favorito.click();
  await expect(favorito).toHaveAttribute('aria-pressed', 'true');
  await favorito.click();
  await expect(favorito).toHaveAttribute('aria-pressed', 'false');
  for (const rel of await dialogo.locator('a[target="_blank"]').evaluateAll((as) => as.map((a) => a.getAttribute('rel')))) {
    expect(rel).toBe('noopener noreferrer');
  }
  await page.keyboard.press('Escape');
  await expect(dialogo).toHaveCount(0);
  await expect(detalles).toBeFocused();
  await page.getByRole('group', { name: 'Modo de visualización' }).getByRole('button', { name: 'Tarjetas' }).click();
});

test('ocultar y mostrar los indicadores del resultado', async ({ page }) => {
  await page.goto(PAGINA);
  const boton = page.getByRole('button', { name: 'Ocultar indicadores' });
  await boton.click();
  await expect(page.locator('#can-contadores')).toHaveClass(/is-hidden/);
  await page.getByRole('button', { name: 'Mostrar indicadores' }).click();
  await expect(page.locator('#can-contadores')).not.toHaveClass(/is-hidden/);
});

test('exportaciones: PDF y Excel del catálogo completo', async ({ page }) => {
  await page.goto(PAGINA);
  await expect(tarjetas(page)).toHaveCount(66);
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Exportar PDF/ }).click()]);
  expect(pdf.suggestedFilename()).toMatch(/^directorio_canales_.*\.pdf$/);
  const [xlsx] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Exportar Excel/ }).click()]);
  expect(xlsx.suggestedFilename()).toMatch(/^directorio_canales_.*\.xlsx$/);
});

test('ruta heredada /canales-por-la-integridad/ lleva a la página en español', async ({ page }) => {
  test.skip(SOLO_ESTATICO, 'la página puente solo existe en la exportación estática');
  await page.goto('/canales-por-la-integridad/');
  await expect(page).toHaveURL(/\/es\/canales-por-la-integridad\/$/);
});

test('cambio de idioma: inglés', async ({ page }) => {
  await page.goto(PAGINA);
  await page.getByRole('combobox', { name: 'Cambiar idioma' }).selectOption('en');
  await expect(page).toHaveURL(/\/en\/canales-por-la-integridad\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('textbox', { name: 'Free search' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Search', exact: true })).toBeVisible();
  await expect(page.locator('#can-contadores .counter-val').first()).toHaveText('66');
});

test('página oculta en pages_visibility: redirige a la portada', async ({ page }) => {
  const deshacer = await fijarVisibilidad({ canales: false });
  try {
    await page.goto(PAGINA);
    await page.waitForURL((u) => u.pathname === '/' || /^\/es\/?$/.test(u.pathname));
    await expect(page.locator('#directorio .flip-card')).toHaveCount(0);
  } finally {
    await deshacer();
  }
});
