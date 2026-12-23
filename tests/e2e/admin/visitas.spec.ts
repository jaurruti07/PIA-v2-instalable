// Pantalla «Visitas» del panel: con eventos de prueba en la base, una cuenta
// de administración ve totales, placas consultadas y placas con
// intención de denuncia, y el recorrido de la sesión. Una cuenta de operador sin el módulo no la ve.
// Deja la base como estaba.
import { expect, test } from '@playwright/test';
import { borrarEventos, escribirEvento } from '../visitas-bd';
import { crearCuenta, ingresar, limpiar } from './apoyo-admin';

const SESION = 'E2eSesionVisitas000001';
const VISITANTE = 'E2eVisitanteVisitas001';
const PLACA = 'P-999ZZZ';
const ids: string[] = [];

test.beforeAll(async () => {
  const base = { visitante: VISITANTE, sesion: SESION, idioma: 'es' };
  ids.push(
    await escribirEvento({ ...base, tipo: 'vista', n: 1, ruta: '/es/vehiculos/', nuevo: true, dispositivo: 'movil', navegador: 'chrome', sistema: 'android', referente: 'www.facebook.com' }),
    await escribirEvento({ ...base, tipo: 'busqueda', n: 2, ruta: '/es/vehiculos/', placa: PLACA, resultado: 'no_encontrada', origen: 'texto' }),
    await escribirEvento({ ...base, tipo: 'denuncia', n: 3, ruta: '/es/vehiculos/', placa: PLACA, resultado: 'no_encontrada' }),
    await escribirEvento({ ...base, tipo: 'canal', n: 4, ruta: '/es/canales-por-la-integridad/', detalle: 'telefono', placa: PLACA })
  );
});

test.afterAll(async () => {
  await borrarEventos(ids);
  await limpiar();
});

test('administración: totales, placas con intención de denuncia y recorrido de la sesión', async ({ page }, info) => {
  await ingresar(page, await crearCuenta('visitas-admin', 'admin'));
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Visitas', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Visitas del sitio público' })).toBeVisible();
  await expect(page.locator('[data-prueba="consulta-visitas"]')).toBeVisible({ timeout: 15_000 });
  await expect.poll(async () => Number((await page.locator('[data-prueba="busquedas"]').textContent())?.replace(/\D/g, '') ?? 0)).toBeGreaterThanOrEqual(1);

  await page.getByRole('tab', { name: 'Placas' }).click();
  const denuncia = page.getByRole('table', { name: 'Placas con intención de denuncia' });
  const fila = denuncia.getByRole('row').filter({ hasText: PLACA });
  await expect(fila).toBeVisible();
  await expect(fila).toContainText('No encontrada');
  await expect(page.getByRole('table', { name: 'Placas más consultadas' }).getByRole('row').filter({ hasText: PLACA })).toBeVisible();

  await page.getByRole('tab', { name: 'Sesiones' }).click();
  await page.getByLabel(/Filtrar por placa, procedencia/).fill(PLACA);
  await page.getByRole('button', { name: /Ver el recorrido de la sesión E2eSes/ }).click();
  const recorrido = page.locator('.recorrido-sesion');
  await expect(recorrido).toContainText('Buscó una placa');
  await expect(recorrido).toContainText('Abrió un canal de denuncia');

  const capturas = process.env.PIA_CAPTURAS_VISITAS;
  if (capturas) {
    for (const ancho of [1440, 390]) {
      await page.setViewportSize({ width: ancho, height: ancho > 800 ? 1000 : 844 });
      await page.getByRole('tab', { name: 'Resumen' }).click();
      await page.screenshot({ path: `${capturas}/visitas-resumen-${ancho}.png`, fullPage: true });
      await page.getByRole('tab', { name: 'Placas' }).click();
      await page.screenshot({ path: `${capturas}/visitas-placas-${ancho}.png`, fullPage: true });
    }
  }
  info.annotations.push({ type: 'visitas', description: 'pantalla verificada' });
});

test('más eventos de los que la pantalla descarga: avisa que las cifras no son el total', async ({ page }) => {
  test.setTimeout(60_000);
  await ingresar(page, await crearCuenta('visitas-muchas', 'admin'));
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  // Un servidor con visitas de sobra: páginas grandes, y siempre dice que hay más.
  let paginas = 0;
  let evento: object = {};
  await page.route('**/api/admin/visitas/eventos?*', async (ruta) => {
    // La primera página sale del servidor (un evento con su forma real); las demás solo existen aquí.
    if (!new URL(ruta.request().url()).searchParams.has('tras')) {
      evento = (await (await ruta.fetch()).json() as { eventos: object[] }).eventos[0]!;
    }
    const pagina = ++paginas;
    await ruta.fulfill({ json: { eventos: Array.from({ length: 50_000 }, (_, i) => ({ ...evento, id: `${pagina}-${i}` })), siguiente: `pagina-${pagina}` } });
  });
  await page.goto('/visitas/');
  const aviso = page.locator('[data-prueba="visitas-incompletas"]');
  await expect(aviso).toBeVisible({ timeout: 40_000 });
  await expect(aviso).toContainText('Estas cifras no son el total.');
  await expect(aviso).toContainText('200,000 eventos');
  await expect(page.locator('[data-prueba="consulta-visitas"]')).toContainText('consulta incompleta');
  // No siguió pidiendo sin fin.
  expect(paginas).toBeLessThanOrEqual(5);
});

test('operador sin el módulo «visits»: la pantalla no está en el menú', async ({ page }) => {
  await ingresar(page, await crearCuenta('visitas-operador', 'data_operator', ['vehiculos']));
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Visitas', exact: true })).toHaveCount(0);
});
