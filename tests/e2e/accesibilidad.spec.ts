// Accesibilidad automática del sitio público con axe-core (@axe-core/playwright, solo en pruebas):
// los estados principales de cada página en español, con las reglas WCAG 2.0/2.1/2.2 A y AA. Hallazgos
// graves o críticos: cero (excepciones con motivo en EXCEPCIONES y en docs/admin-next.md).
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fijarVisibilidad } from './apoyo';

/** Reglas que no se aplican, con su motivo (vacío = ninguna). */
const EXCEPCIONES: readonly { regla: string; motivo: string }[] = [];

async function revisar(page: Page, nombre: string): Promise<void> {
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .disableRules(EXCEPCIONES.map((e) => e.regla))
    .analyze();
  // Cada nodo con su selector y la primera línea del resumen de axe (p. ej. el contraste medido).
  const graves = r.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .flatMap((v) => v.nodes.map((n) =>
      `${v.id} (${v.impact}): ${n.target.join(' ')} — ${(n.failureSummary ?? v.help).split('\n').slice(0, 2).join(' ').trim()}`));
  expect(graves, `Hallazgos graves de accesibilidad en ${nombre}`).toEqual([]);
}

// Con «menos movimiento» el contenido de la portada que aparece al desplazarse (Aparecer.tsx) se
// muestra de inmediato: axe revisa toda la página y no colores a medio fundido.
test.use({ reducedMotion: 'reduce' });

// Las páginas pueden estar ocultas en la semilla: se muestran todas durante estas pruebas.
let restaurar: (() => Promise<void>) | null = null;
test.beforeAll(async () => {
  restaurar = await fijarVisibilidad({ vehiculos: true, directorio: true, canales: true, tableros: true, riesgo: true });
});
test.afterAll(async () => { await restaurar?.(); });

for (const ruta of ['/es/', '/es/directorio/', '/es/canales-por-la-integridad/', '/es/gobierno_en_numeros/', '/es/riesgo/', '/es/vehiculos/']) {
  test(`sitio público ${ruta}: sin hallazgos graves`, async ({ page }) => {
    await page.goto(ruta);
    await expect(page.locator('h1').first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    await revisar(page, ruta);
  });
}

test('sitio público /es/vehiculos/ con resultado de una placa: sin hallazgos graves', async ({ page }) => {
  await page.goto('/es/vehiculos/');
  const campo = page.getByRole('textbox', { name: 'Número de placa' });
  await campo.fill('O-001BBH');
  await campo.press('Enter');
  await expect(page.locator('article.result-card-modern').getByRole('heading', { name: /O-001BBH/ })).toBeVisible();
  await revisar(page, '/es/vehiculos/ (resultado de placa)');
});
