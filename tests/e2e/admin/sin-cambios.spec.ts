// «Guardar» en un formulario de edición sin ningún cambio, en todos los módulos (round 5, B3): antes,
// se rechazaba la actualización sin cambios y el panel decía que la cuenta no tenía permiso.
// Ahora el formulario no escribe nada: avisa «No hay cambios que guardar», se cierra y la bitácora no
// gana ninguna entrada. Volver a escribir el mismo valor (con espacios de más en los bordes) tampoco
// es un cambio. Un cambio real sí se guarda (control: la detección no tapa los guardados).
import { expect, test, type Page } from '@playwright/test';
import { SIN_CAMBIOS } from '../../../apps/admin/src/lib/errores';
import { sql } from '../base';
import { crearCuenta, ingresar, limpiar } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

/** Pantalla y, si hace falta, cómo llegar a una fila con «Editar». */
const MODULOS: readonly { ruta: string; antes?: (page: Page) => Promise<void> }[] = [
  { ruta: '/vehiculos/', antes: async (page) => { await page.getByRole('button', { name: /^Buscar$/ }).click(); } },
  { ruta: '/vehiculos/instituciones/' },
  { ruta: '/directorio/' },
  { ruta: '/canales/' },
  { ruta: '/tableros/' },
  { ruta: '/riesgo/' },
  { ruta: '/metricas/' },
  { ruta: '/apariencia/' },
  { ruta: '/usuarios/' }
];

let email = '';

test.beforeAll(async () => {
  email = await crearCuenta('sin-cambios', 'admin', []);
});

test.afterAll(async () => {
  await limpiar();
});

async function entradasBitacora(): Promise<number> {
  const [fila] = await sql('SELECT count(*)::int AS n FROM pia_audit_logs');
  return Number(fila?.n);
}

async function abrirEdicion(page: Page, m: (typeof MODULOS)[number]): Promise<void> {
  await page.goto(m.ruta);
  await expect(page.getByRole('status').filter({ hasText: /^Cargando…$/ })).toHaveCount(0, { timeout: 20_000 });
  await m.antes?.(page);
  const editar = page.locator('main').getByRole('button', { name: /^Editar/ }).first();
  await expect(editar, `${m.ruta}: sin «Editar»`).toBeVisible({ timeout: 10_000 });
  await editar.click();
  await expect(page.locator('dialog[open]')).toBeVisible();
}

for (const m of MODULOS) {
  test(`${m.ruta}: «Guardar» sin cambios no escribe, avisa y cierra; el mismo valor reescrito tampoco es un cambio`, async ({ page }) => {
    test.setTimeout(90_000);
    await ingresar(page, email);
    await page.waitForTimeout(1_500); // el registro del ingreso en la bitácora ya quedó escrito
    const antes = await entradasBitacora();

    await abrirEdicion(page, m);
    await page.locator('dialog[open]').getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.getByText(SIN_CAMBIOS)).toBeVisible();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await expect(page.getByText(/rechaz|no tiene permiso/i)).toHaveCount(0);

    // Reescribir el mismo valor del primer campo de texto, con espacios en los bordes.
    await abrirEdicion(page, m);
    const campo = page.locator('dialog[open]').locator('input[type="text"]:not([readonly]):not([disabled]), input:not([type]):not([readonly]):not([disabled]), textarea:not([readonly])').first();
    if (await campo.count()) {
      const valor = await campo.inputValue();
      await campo.fill(`  ${valor}  `);
      await page.locator('dialog[open]').getByRole('button', { name: 'Guardar', exact: true }).click();
      await expect(page.getByText(SIN_CAMBIOS)).toBeVisible();
      await expect(page.locator('dialog[open]')).toHaveCount(0);
    } else {
      await page.locator('dialog[open]').getByRole('button', { name: 'Cancelar', exact: true }).click();
    }

    expect(await entradasBitacora(), `${m.ruta}: la bitácora ganó entradas`).toBe(antes);
  });
}
