// Inicio «Mi trabajo»: lo que no se pudo leer no queda guardado toda la sesión. La lectura se guarda en
// sessionStorage solo si fue completa; si no, la pantalla avisa y al volver se lee de nuevo, sin tener que
// pulsar «Actualizar».
import { expect, test, type Page } from '@playwright/test';
import { crearCuenta, ingresar, limpiar } from './apoyo-admin';

let admin = '';
test.beforeAll(async () => { admin = await crearCuenta('mi-trabajo', 'admin'); });
test.afterAll(limpiar);

const operacion = (nombre: string) => `**/api/admin/operaciones/${nombre}`;
const incompleto = (page: Page) => page.locator('[data-prueba="pendientes-incompletos"]');
const pendientes = (page: Page) => page.locator('[data-prueba="pendientes"], [data-prueba="sin-pendientes"]');

async function irADirectorioYVolver(page: Page) {
  await page.getByRole('navigation', { name: 'Secciones del panel' }).getByRole('link', { name: 'Directorio', exact: true }).click();
  await expect(page).toHaveURL(/\/directorio\/$/);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
}

test('recargar a media lectura: el aviso de lectura incompleta no se queda', async ({ page }) => {
  // Todo llega menos los paquetes: al recargar, el navegador cancela esa petición.
  await page.route(operacion('paquetes'), () => undefined, { times: 1 });
  const lasDemas = Promise.all(['institucionesVehicularesSinCambios', 'listarUsuarios', 'listarBitacora']
    .map(async (n) => (await page.waitForResponse(operacion(n))).finished()));
  await ingresar(page, admin);
  await lasDemas;
  await expect(page.getByText('Revisando…', { exact: true })).toBeVisible();
  await page.reload();
  await expect(pendientes(page)).toBeVisible();
  await irADirectorioYVolver(page);
  await expect(pendientes(page)).toBeVisible();
  await expect(incompleto(page)).toHaveCount(0);
});

for (const nombre of ['paquetes', 'institucionesVehicularesSinCambios', 'listarUsuarios', 'listarBitacora']) {
  test(`si falla «${nombre}», al volver a Inicio se lee de nuevo; leído completo, ya no`, async ({ page }) => {
    let pedidas = 0;
    page.on('request', (r) => { if (r.url().endsWith(`/operaciones/${nombre}`)) pedidas++; });
    await page.route(operacion(nombre), (ruta) => ruta.abort(), { times: 1 });
    await ingresar(page, admin);
    await expect(page.getByText(/^Datos leídos el /)).toBeVisible();
    // La pantalla lo dice (los demás datos sí se muestran).
    if (nombre === 'paquetes') await expect(incompleto(page)).toBeVisible();
    expect(pedidas).toBe(1);

    await irADirectorioYVolver(page);
    await expect(page.getByText(/^Datos leídos el /)).toBeVisible();
    await expect(pendientes(page)).toBeVisible();
    await expect(incompleto(page)).toHaveCount(0);
    expect(pedidas).toBe(2);

    await irADirectorioYVolver(page);
    await expect(pendientes(page)).toBeVisible();
    expect(pedidas).toBe(2);
  });
}
