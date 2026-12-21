// Pruebas e2e de la pantalla «Métricas del portal» del panel nuevo contra los emuladores (reglas
// reales). El documento de métricas y su paquete público se respaldan y se restauran en afterAll.
import { expect, test, type Page } from '@playwright/test';
import { crearCuenta, db, ingresar, limpiar, paquete, respaldar } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

let operador = '';

test.beforeAll(async () => {
  test.setTimeout(60_000);
  await respaldar('pia_portal_metricas/portal_1');
  await respaldar('published_data/portal');
  operador = await crearCuenta('op-portal', 'data_operator', ['portal']);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  await limpiar();
});

const alerta = (page: Page) => page.getByRole('dialog').getByRole('alert');
type Portal = { oficinasProbidad: number; metricas: { id: number; titulo: string; activo: boolean; orden: number }[] };
const publicado = async () => paquete<Portal>((await db.doc('published_data/portal').get()).data());

test('operador del portal: crear, ocultar, reordenar, conflicto, editar y eliminar métricas', async ({ page }) => {
  await ingresar(page, operador);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.getByRole('navigation', { name: 'Secciones del panel' }).getByRole('link', { name: 'Métricas de portada' }).click();
  await expect(page.getByRole('heading', { name: 'Métricas de portada', level: 1 })).toBeVisible();
  await expect(page.getByText('4 de 4 métricas.')).toBeVisible();
  const resumen = page.getByRole('list', { name: 'Resumen de métricas' });
  await expect(resumen).toContainText('4 / 4');
  await expect(resumen).toContainText('Fija');

  // Crear: valor e ícono inválidos primero.
  await page.getByRole('button', { name: 'Nueva métrica' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByLabel('Valor').fill('1.5');
  await dialogo.getByLabel('Título').fill('Métrica E2E');
  await dialogo.getByLabel('Clase del ícono (Font Awesome)').fill('fas fa-x" onclick="');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(alerta(page)).toContainText('Revise los 2 campos marcados.');
  await dialogo.getByLabel('Valor').fill('42');
  // Galería con vista previa: se elige la tarjeta del ícono (radio).
  // (el radio está oculto a la vista dentro de su tarjeta: se activa como lo haría un clic en ella)
  await dialogo.getByRole('radio', { name: 'Transparencia' }).dispatchEvent('click');
  await expect(dialogo.getByRole('radio', { name: 'Transparencia' })).toBeChecked();
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByText('5 de 5 métricas.')).toBeVisible();
  await expect(resumen).toContainText('Carrusel');
  await expect(page.getByRole('list', { name: 'Métricas visibles en la portada' })).toContainText('Métrica E2E');
  expect((await publicado()).metricas.at(-1)).toMatchObject({ id: 5, titulo: 'Métrica E2E', orden: 5 });

  // Ocultar y subir una posición.
  const fila = page.getByRole('row').filter({ hasText: 'Métrica E2E' });
  // El interruptor cambia al confirmar la escritura (casilla controlada): se hace clic y se espera.
  await fila.getByRole('checkbox').click();
  await expect(fila).toContainText('Oculta');
  await expect(resumen).toContainText('4 / 5');
  await fila.getByRole('button', { name: 'Subir Métrica E2E' }).click();
  await expect(fila.getByRole('cell').first()).toContainText('4');
  let pub = await publicado();
  expect(pub.metricas.map((m) => m.id)).toEqual([1, 2, 3, 5, 4]);
  expect(pub.metricas.find((m) => m.id === 5)?.activo).toBe(false);

  // Conflicto: otro operador guarda mientras tanto; la acción se rechaza y la lista se recarga.
  await db.doc('pia_portal_metricas/portal_1').update({ updatedAt: new Date() });
  await fila.getByRole('checkbox').click();
  await expect(page.getByText(/Otro operador modificó las métricas/)).toBeVisible();
  await expect(fila).toContainText('Oculta');

  // Editar la primera métrica (clave histórica): el campo histórico del paquete se actualiza.
  const primera = page.getByRole('row').filter({ hasText: 'Instancias de Asuntos de Probidad' });
  await primera.getByRole('button', { name: 'Editar Instancias de Asuntos de Probidad' }).click();
  await dialogo.getByLabel('Valor').fill('70');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(primera).toContainText('70+');
  pub = await publicado();
  expect(pub.oficinasProbidad).toBe(70);

  // Eliminar.
  await fila.getByRole('button', { name: 'Eliminar Métrica E2E' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByText('4 de 4 métricas.')).toBeVisible();
  pub = await publicado();
  expect(pub.metricas.map((m) => m.id)).toEqual([1, 2, 3, 4]);
  expect(JSON.stringify(pub)).not.toContain('pruebas.invalid');

  const logs = await db.collection('pia_audit_logs').where('module', '==', 'metricas').get();
  const detalles = logs.docs.map((d) => String(d.get('details')));
  expect(detalles.some((d) => d.startsWith('Métrica #5 «Métrica E2E» (42) creada en la portada.'))).toBe(true);
  expect(detalles.some((d) => d.startsWith('Métrica #5 «Métrica E2E» eliminada de la portada.'))).toBe(true);
  expect(logs.docs.map((d) => String(d.get('target')))).toContain('Métrica E2E');
});
