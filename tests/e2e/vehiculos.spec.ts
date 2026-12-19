// Transparencia Vehicular (sitio Next) contra los emuladores con los datos reales de desarrollo.
// Placas reales del emulador: O-001BBH (ISUZU NPR 2008), M-001BZD (registrada como M),
// MO-001JWG (registrada como MO).
import { expect, test, type Page } from '@playwright/test';
import { fijarVisibilidad, lecturasDeVehiculos, listaVehiculos, registrarFirestore, type Lectura } from './apoyo';

const PAGINA = '/es/vehiculos/';

let restaurar: (() => Promise<void>) | null = null;
test.beforeAll(async () => { restaurar = await fijarVisibilidad({ vehiculos: true }); });
test.afterAll(async () => { await restaurar?.(); });

let lecturas: Lectura[] = [];
let violacionesCsp: string[] = [];

test.beforeEach(async ({ page }) => {
  lecturas = registrarFirestore(page);
  violacionesCsp = [];
  page.on('console', (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) violacionesCsp.push(m.text()); });
});

test.afterEach(() => {
  // Ninguna prueba puede listar o consultar la colección de vehículos.
  expect(listaVehiculos(lecturas), 'se listó o consultó pia_vehiculos').toBe(false);
  expect(violacionesCsp, 'violaciones de CSP en consola').toEqual([]);
});

async function buscar(page: Page, texto: string) {
  const campo = page.getByRole('textbox', { name: 'Número de placa' });
  await campo.fill(texto);
  await campo.press('Enter');
}

const tarjeta = (page: Page) => page.locator('article.result-card-modern');

test('placa encontrada: muestra los datos públicos con una sola lectura', async ({ page }) => {
  await page.goto(PAGINA);
  await buscar(page, 'O-001BBH');
  const t = tarjeta(page);
  await expect(t.getByRole('heading', { name: /O-001BBH/ })).toBeVisible();
  await expect(t).toContainText('ISUZU');
  await expect(t).toContainText('NPR');
  await expect(t).toContainText('2008');
  await expect(t).toContainText('Tipo de vehículo');
  await expect(t).toContainText('Unidad ejecutora');
  await expect(t).not.toContainText('Se buscó');
  expect(lecturasDeVehiculos(lecturas)).toEqual(['veh_O-001BBH']);
});

test('forma de SAT (O0-…) se normaliza antes de consultar', async ({ page }) => {
  await page.goto(PAGINA);
  await buscar(page, 'o0-001bbh');
  await expect(tarjeta(page).getByRole('heading', { name: /O-001BBH/ })).toBeVisible();
  expect(lecturasDeVehiculos(lecturas)).toEqual(['veh_O-001BBH']);
});

test('M escrita como MO se resuelve con la placa registrada y lo avisa', async ({ page }) => {
  await page.goto(PAGINA);
  await buscar(page, 'MO-001BZD');
  const t = tarjeta(page);
  await expect(t.getByRole('heading', { name: /M-001BZD/ })).toBeVisible();
  await expect(t).toContainText('Se buscó MO-001BZD; está registrada como M-001BZD');
  expect(lecturasDeVehiculos(lecturas)).toEqual(['veh_MO-001BZD', 'veh_M-001BZD']);
});

test('MO escrita como M se resuelve con la placa registrada', async ({ page }) => {
  await page.goto(PAGINA);
  await buscar(page, 'm001jwg');
  await expect(tarjeta(page).getByRole('heading', { name: /MO-001JWG/ })).toBeVisible();
  await expect(tarjeta(page)).toContainText('Se buscó M-001JWG; está registrada como MO-001JWG');
});

test('placa no registrada: tarjeta de no encontrado', async ({ page }) => {
  await page.goto(PAGINA);
  await buscar(page, 'O-999ZZZ');
  const t = tarjeta(page);
  await expect(t).toContainText('Información no localizada para la placa: O-999ZZZ');
  await expect(t).toContainText('No registrado');
  expect(lecturasDeVehiculos(lecturas)).toEqual(['veh_O-999ZZZ']);
});

test('texto que no es placa: muestra la pista y no consulta', async ({ page }) => {
  await page.goto(PAGINA);
  await expect(page.locator('.semaphore-kpi').first()).toBeVisible();
  const antes = lecturas.length;
  for (const malo of ['ABC', '123ABC', 'O-12AB', '<script>']) {
    await buscar(page, malo);
    await expect(page.getByRole('alert').filter({ hasText: 'Formato de placa no válido' })).toBeVisible();
  }
  await expect(tarjeta(page)).toHaveCount(0);
  expect(lecturasDeVehiculos(lecturas)).toEqual([]);
  expect(lecturas.length).toBe(antes);
});

test('placas de ejemplo consultan al hacer clic', async ({ page }) => {
  await page.goto(PAGINA);
  await page.getByRole('button', { name: 'Buscar la placa de ejemplo TC-901STU' }).click();
  await expect(tarjeta(page)).toBeVisible();
  expect(lecturasDeVehiculos(lecturas)).toEqual(['veh_TC-901STU']);
});

test('catálogo: filtro por tipo de institución y paginación', async ({ page }) => {
  await page.goto(PAGINA);
  const contador = page.locator('.counter-lbl');
  await expect(contador).toHaveText(/^(\d+) de \1 entidades$/);
  const total = Number((await contador.textContent())?.split(' ')[0]);
  const paginacion = page.getByRole('navigation', { name: 'Paginación del catálogo' });
  await expect(paginacion.getByRole('button')).toHaveCount(Math.ceil(total / 10));
  await expect(page.locator('table tbody tr')).toHaveCount(10);

  await paginacion.getByRole('button', { name: '2', exact: true }).click();
  await expect(paginacion.getByRole('button', { name: '2', exact: true })).toHaveAttribute('aria-current', 'page');

  await page.getByRole('combobox', { name: 'Tipo de institución' }).selectOption('Secretarías');
  await expect(contador).toHaveText(new RegExp(`^\\d+ de ${total} entidades$`));
  const filtradas = Number((await contador.textContent())?.split(' ')[0]);
  expect(filtradas).toBeGreaterThan(0);
  expect(filtradas).toBeLessThan(total);
  // Al filtrar se vuelve a la página 1.
  await expect(page.locator('table tbody tr')).toHaveCount(Math.min(10, filtradas));
  for (const celda of await page.locator('table tbody tr td:nth-child(3)').allTextContents()) expect(celda).toBe('Secretarías');

  await page.getByRole('searchbox', { name: 'Buscar institución' }).fill('zzzz-no-existe');
  await expect(page.getByText('No se encontraron instituciones con los filtros seleccionados.')).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar todos los filtros' }).click();
  await expect(contador).toHaveText(`${total} de ${total} entidades`);
});

test('catálogo: ordenar por vehículos', async ({ page }) => {
  await page.goto(PAGINA);
  const boton = page.getByRole('button', { name: 'Ordenar por Vehículos' });
  await boton.click();
  await boton.click();
  await expect(page.locator('th[aria-sort="descending"]')).toContainText('Vehículos');
  const valores = (await page.locator('table tbody tr td:nth-child(6)').allTextContents()).map(Number);
  expect(valores).toEqual([...valores].sort((a, b) => b - a));
});

test('ficha institucional: abre, cambia de pestaña y se cierra con Esc', async ({ page }) => {
  await page.goto(PAGINA);
  const ver = page.getByRole('button', { name: /^Ver ficha de / }).first();
  const nombre = ((await ver.getAttribute('aria-label')) ?? '').replace('Ver ficha de ', '');
  await ver.click();
  const dialogo = page.getByRole('dialog', { name: nombre });
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByRole('tab', { name: /Criterios Evaluados/ })).toHaveAttribute('aria-selected', 'true');
  await expect(dialogo.locator('.criterio-check-row')).toHaveCount(7);
  await expect(dialogo).toContainText('Cada vehículo se consulta de forma individual por su número de placa.');
  await dialogo.getByRole('tab', { name: 'Documentación Pública' }).click();
  await expect(dialogo.getByRole('tabpanel')).toContainText('Documentos Públicos Oficiales');
  // Todo enlace externo de la ficha abre sin opener ni referer.
  for (const rel of await dialogo.locator('a[target="_blank"]').evaluateAll((as) => as.map((a) => a.getAttribute('rel')))) {
    expect(rel).toBe('noopener noreferrer');
  }
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(ver).toBeFocused();
});

test('ruta heredada /vehiculos/ lleva a /es/vehiculos/', async ({ page }) => {
  await page.goto('/vehiculos/');
  await expect(page).toHaveURL(/\/es\/vehiculos\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Transparencia');
});

test('otro idioma: /en/vehiculos/ en inglés con respaldo en español', async ({ page }) => {
  await page.goto('/en/vehiculos/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('textbox', { name: 'Plate number' })).toBeVisible();
  await page.goto('/quc/vehiculos/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'quc');
  // Sin depender del texto del borrador en K'iche': el buscador de placa está.
  await expect(page.locator('.search-hero').getByRole('textbox').first()).toBeVisible();
});

test.describe('página oculta en pages_visibility', () => {
  test('redirige a la portada y no muestra el contenido', async ({ page }) => {
    const deshacer = await fijarVisibilidad({ vehiculos: false });
    try {
      await page.goto(PAGINA);
      await page.waitForURL((u) => u.pathname === '/');
      expect(lecturasDeVehiculos(lecturas)).toEqual([]);
    } finally {
      await deshacer();
    }
  });

  test('el menú oculta el enlace a la página oculta', async ({ page }) => {
    const deshacer = await fijarVisibilidad({ directorio: false });
    try {
      await page.goto(PAGINA);
      await page.getByRole('button', { name: 'Accede' }).click();
      await expect(page.getByRole('link', { name: 'Transparencia Vehicular' }).first()).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Directorio acceso al ejecutivo' })).toHaveCount(0);
    } finally {
      await deshacer();
    }
  });
});
