// Accesibilidad automática del panel con axe-core (@axe-core/playwright, MPL-2.0, solo en pruebas):
// cada pantalla, las pestañas de los módulos, un formulario abierto, la Ayuda y el ingreso, con las
// reglas WCAG 2.0/2.1 A y AA. Hallazgos graves o críticos: cero. Excepciones documentadas en EXCEPCIONES
// (con su motivo) y en docs/admin-next.md. Cuenta desechable; no escribe nada.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { crearCuenta, ingresar, limpiar } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

/** Reglas que no se aplican, con su motivo (vacío = ninguna). */
const EXCEPCIONES: readonly { regla: string; motivo: string }[] = [];

let admin = '';

test.beforeAll(async () => {
  test.setTimeout(60_000);
  admin = await crearCuenta('accesibilidad', 'admin');
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  await limpiar();
});

async function revisar(page: Page, nombre: string): Promise<void> {
  // Sin «Cargando…» a la vista (estado final de la pantalla).
  await expect(page.getByRole('status').filter({ hasText: /^Cargando…$/ })).toHaveCount(0, { timeout: 20_000 });
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .disableRules(EXCEPCIONES.map((e) => e.regla))
    .analyze();
  const graves = r.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.impact}): ${v.help} — ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
  expect(graves, `Hallazgos graves de accesibilidad en ${nombre}`).toEqual([]);
}

const PANTALLAS = [
  '/', '/vehiculos/', '/vehiculos/instituciones/', '/directorio/', '/canales/', '/tableros/', '/riesgo/', '/metricas/',
  '/paginas/', '/textos/', '/apariencia/', '/guia-multilingue/', '/usuarios/', '/bitacora/', '/guia-tecnica/', '/ayuda/',
  '/cuenta/contrasena/'
];

test('ingreso: sin hallazgos graves', async ({ page }) => {
  await page.goto('/ingresar/');
  await expect(page.getByRole('button', { name: 'Ingresar', exact: true })).toBeVisible();
  await revisar(page, '/ingresar/');
});

test('todas las pantallas del panel: sin hallazgos graves', async ({ page }) => {
  test.setTimeout(240_000);
  await ingresar(page, admin);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  for (const ruta of PANTALLAS) {
    await page.goto(ruta);
    await expect(page.locator('h1').first()).toBeVisible();
    await revisar(page, ruta);
  }
});

test('pestañas de los módulos y un formulario abierto: sin hallazgos graves', async ({ page }) => {
  test.setTimeout(240_000);
  await ingresar(page, admin);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  for (const modulo of ['canales', 'directorio', 'tableros', 'riesgo', 'vehiculos']) {
    for (const pestana of ['textos', 'kpis', 'imagenes']) {
      await page.goto(`/${modulo}/?pestana=${pestana}`);
      await expect(page.getByRole('tabpanel')).toBeVisible();
      await revisar(page, `/${modulo}/?pestana=${pestana}`);
    }
  }
  await page.goto('/directorio/?nuevo=1');
  await expect(page.getByRole('dialog', { name: 'Nuevo registro del directorio' })).toBeVisible();
  await revisar(page, 'formulario nuevo del directorio');
});
