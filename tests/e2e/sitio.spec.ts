// Piezas comunes a todas las páginas: encabezado (marca PIA y panel de accesibilidad), pie con los
// textos editables de `texts_portal`, y la CSP de la compilación de pruebas (--entorno emulador).
import { expect, test, type Page } from '@playwright/test';
import { fijarPaquete } from './apoyo';

const PAGINAS = [
  '/es/', '/es/vehiculos/', '/es/directorio/', '/es/gobierno_en_numeros/', '/es/riesgo/',
  '/es/canales-por-la-integridad/'
];

function vigilarErrores(page: Page): string[] {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(`${e.name}: ${e.message}`));
  page.on('console', (m) => {
    if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) errores.push(m.text());
  });
  return errores;
}

for (const ruta of PAGINAS) {
  test(`encabezado de ${ruta}: marca PIA y panel de accesibilidad`, async ({ page }) => {
    const errores = vigilarErrores(page);
    await page.goto(ruta);
    const encabezado = page.getByRole('banner');
    await expect(encabezado.getByText('Portal Integridad Activa')).toBeVisible();

    const boton = encabezado.getByRole('button', { name: 'Accesibilidad', exact: true });
    await expect(boton).toHaveAttribute('aria-expanded', 'false');
    await boton.click();
    await expect(boton).toHaveAttribute('aria-expanded', 'true');
    const panel = page.getByRole('region', { name: 'Opciones de accesibilidad' });
    await expect(panel.getByRole('button', { name: /Alto Contraste/ })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Leer esta página' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(boton).toBeFocused();
    expect(errores, 'errores o violaciones de CSP').toEqual([]);
  });
}

test('el alto contraste del panel se aplica y se recuerda en otra página', async ({ page }) => {
  await page.goto('/es/riesgo/');
  await page.getByRole('banner').getByRole('button', { name: 'Accesibilidad', exact: true }).click();
  await page.getByRole('region', { name: 'Opciones de accesibilidad' }).getByRole('button', { name: /Alto Contraste/ }).click();
  await expect(page.locator('html')).toHaveClass(/alto-contraste/);
  await page.goto('/es/directorio/');
  await expect(page.locator('html')).toHaveClass(/alto-contraste/);
});

test('encabezado y pie aplican las ediciones en español de i18n_es_portal', async ({ page }) => {
  // Paquete de «Textos e idiomas»: { textos: { <espacio>: { <clave con puntos>: <ICU> } } }.
  const deshacer = await fijarPaquete('i18n_es_portal', () => ({
    textos: {
      comun: {
        'editables.header.pia_name': 'Portal de prueba e2e',
        'editables.header.nav_explora': 'Explora e2e',
        'editables.footer.brand_phrase': 'Frase de marca de prueba e2e.',
        'editables.footer.copyright': '© Prueba e2e'
      }
    }
  }));
  try {
    for (const ruta of ['/es/', '/es/vehiculos/']) {
      await page.goto(ruta);
      await expect(page.getByRole('banner').getByText('Portal de prueba e2e')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Explora e2e' })).toBeVisible();
      const pie = page.getByRole('contentinfo');
      await expect(pie.getByText('Frase de marca de prueba e2e.')).toBeVisible();
      await expect(pie.getByText('© Prueba e2e')).toBeVisible();
      await expect(pie.getByRole('link', { name: /admin/i })).toHaveCount(0);
    }
  } finally {
    await deshacer();
  }
});

test('sin ediciones, el pie muestra la frase de marca del catálogo', async ({ page }) => {
  await page.goto('/es/');
  await expect(page.getByRole('contentinfo').getByText(/Donde hay vigilancia, hay menos corrupción/)).toBeVisible();
});

test('CSP de la compilación de pruebas: solo los emuladores (Firestore y visitas) en connect-src', async ({ page }) => {
  await page.goto('/es/');
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  const connect = /connect-src ([^;]+)/.exec(csp ?? '')?.[1]?.trim();
  // Más los orígenes de Google Analytics si la compilación lleva el ID de prueba (test:e2e); la CSP
  // exacta con Google la comprueba analitica.spec.ts.
  const sinGoogle = (connect ?? '').split(' ').filter((o) => !o.includes('google')).join(' ');
  expect(sinGoogle).toBe("'self' http://127.0.0.1:8085 http://127.0.0.1:9000");
  expect(csp).not.toContain('unsafe-inline');
});

test('la cinta de indicadores con más de 4 KPI es un carrusel que avanza y se pausa', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/es/canales-por-la-integridad/');
  const pausa = page.getByRole('button', { name: 'Pausar el carrusel de indicadores' });
  await expect(pausa).toBeVisible();
  await expect(page.getByRole('button', { name: 'Indicadores siguientes' })).toBeVisible();
  const puntoActivo = page.locator('.cinta-punto.activo');
  const antes = await puntoActivo.getAttribute('aria-label');
  await expect.poll(() => puntoActivo.getAttribute('aria-label'), { timeout: 9_000 }).not.toBe(antes);

  await pausa.click();
  const reanudar = page.getByRole('button', { name: 'Reanudar el carrusel de indicadores' });
  await expect(reanudar).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.move(0, 0);
  const pausado = await puntoActivo.getAttribute('aria-label');
  await page.waitForTimeout(4_500);
  expect(await puntoActivo.getAttribute('aria-label')).toBe(pausado);
});

test('navegar entre páginas y recargar no produce errores', async ({ page }) => {
  const errores = vigilarErrores(page);
  await page.goto('/es/riesgo/');
  await page.goto('/es/directorio/');
  await page.reload();
  await page.goto('/es/');
  await page.goto('/es/vehiculos/');
  await page.waitForTimeout(500);
  expect(errores).toEqual([]);
});
