// Pruebas e2e de la pantalla «Riesgo en la Mira» del panel nuevo contra los emuladores (reglas reales).
// Trabaja en un ciclo de prueba (2099) para no tocar las cifras de los ciclos de la semilla. Las
// colecciones de riesgo y su paquete público se respaldan completos y se restauran en afterAll.
import { expect, test, type Page } from '@playwright/test';
import { crearCuenta, db, ingresar, limpiar, paquete, respaldar } from './apoyo-admin';

const COLECCIONES = ['pia_riesgo_ciclos', 'pia_riesgo_instituciones'];
const respaldoColecciones = new Map<string, Map<string, FirebaseFirestore.DocumentData>>();
const ANIO = '2099';

test.describe.configure({ mode: 'serial' });

let operador = '';

test.beforeAll(async () => {
  test.setTimeout(60_000);
  for (const c of COLECCIONES) {
    const snap = await db.collection(c).get();
    respaldoColecciones.set(c, new Map(snap.docs.map((d) => [d.id, d.data()])));
  }
  await respaldar('published_data/riesgo');
  operador = await crearCuenta('op-riesgo', 'data_operator', ['riesgo']);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  for (const [c, docs] of respaldoColecciones) {
    for (const d of (await db.collection(c).get()).docs) if (!docs.has(d.id)) await d.ref.delete();
    for (const [id, data] of docs) await db.doc(`${c}/${id}`).set(data);
  }
  await limpiar();
});

const alerta = (page: Page) => page.getByRole('dialog').getByRole('alert');
const cifras = (page: Page) => page.getByRole('list', { name: `Cifras del ciclo ${ANIO}` });

test('operador de riesgo: ciclo nuevo, instituciones, cifras recalculadas, estado del ciclo y paquete', async ({ page }) => {
  await ingresar(page, operador);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  const menu = page.getByRole('navigation', { name: 'Secciones del panel' });
  await expect(menu.getByRole('link', { name: 'Tu Gobierno en Números' })).toHaveCount(0);
  await menu.getByRole('link', { name: 'Riesgo en la Mira' }).click();
  await expect(page.getByRole('heading', { name: 'Riesgo en la Mira', level: 1 })).toBeVisible();
  // Entra al ciclo más reciente con datos (2025, 68 instituciones de la semilla).
  await expect(page.getByLabel('Ciclo', { exact: true })).toHaveValue('2025');
  await expect(page.getByText('68 de 68 instituciones.')).toBeVisible();
  await expect(page.getByText(/Riesgos frecuentes \(16\)/)).toBeVisible();

  // Ciclo nuevo: año repetido rechazado, luego 2099.
  await page.getByRole('button', { name: 'Nuevo ciclo' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByLabel('Año').fill('2025');
  await dialogo.getByRole('button', { name: 'Crear ciclo' }).click();
  await expect(alerta(page)).toContainText('Ya existe el ciclo 2025.');
  await dialogo.getByLabel('Año').fill(ANIO);
  await dialogo.getByRole('button', { name: 'Crear ciclo' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByLabel('Ciclo', { exact: true })).toHaveValue(ANIO);
  await expect(cifras(page).getByRole('listitem')).toHaveCount(5);
  await expect(cifras(page).getByRole('listitem').first()).toContainText('0');

  // Institución: primero con error por campo.
  await page.getByRole('button', { name: 'Nueva institución' }).click();
  await dialogo.getByLabel('Siglas').fill('IE2E');
  await dialogo.getByLabel('Nombre de la institución').fill('x');
  await dialogo.getByLabel('Estado de cumplimiento').selectOption('cumple');
  await dialogo.getByLabel('Buenas prácticas GRC').check();
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(alerta(page)).toContainText('al menos 3 caracteres');
  await dialogo.getByLabel('Nombre de la institución').fill('Institución E2E de riesgo');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByText('1 de 1 instituciones.')).toBeVisible();
  await expect(cifras(page)).toContainText('100%');

  // Editar: pasa a «no cumple» y la cinta lo refleja en «En proceso».
  const fila = page.getByRole('row').filter({ hasText: 'Institución E2E de riesgo' });
  await fila.getByRole('button', { name: 'Editar Institución E2E de riesgo' }).click();
  await dialogo.getByLabel('Estado de cumplimiento').selectOption('no_cumple');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(fila).toContainText('En proceso (no cumple)');
  const enProceso = cifras(page).getByRole('listitem').filter({ hasText: 'En proceso' });
  await expect(enProceso).toContainText('100%');

  // Estado de recolección del ciclo.
  await page.getByLabel('Estado de recolección del ciclo').selectOption('en_proceso');
  await page.getByRole('button', { name: 'Guardar estado' }).click();
  await expect(page.getByRole('button', { name: 'Guardar estado' })).toBeDisabled();
  await expect(page.getByLabel('Ciclo', { exact: true }).locator('option:checked')).toContainText('En proceso');

  const pub = paquete<{ years: Record<string, { estadoRecoleccion: string; instituciones: { nombre: string; estado: string }[] }> }>(
    (await db.doc('published_data/riesgo').get()).data()
  );
  expect(pub.years[ANIO]?.estadoRecoleccion).toBe('en_proceso');
  expect(pub.years[ANIO]?.instituciones).toEqual([expect.objectContaining({ nombre: 'Institución E2E de riesgo', estado: 'no_cumple' })]);
  expect(pub.years['2025']?.instituciones).toHaveLength(68);

  // Eliminar.
  await fila.getByRole('button', { name: 'Eliminar Institución E2E de riesgo' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByText('0 de 0 instituciones.')).toBeVisible();
  // record_id = id del documento escrito (rutas[0]), comprobado por las reglas.
  // (institución de riesgo: rinst_<año>_<id>).
  const logs = (await db.collection('pia_audit_logs').where('module', '==', 'riesgo').get()).docs.filter((d) => /^rinst_\d+_1$/.test(String(d.get('record_id'))));
  expect(logs.map((d) => String(d.get('action'))).sort()).toEqual(expect.arrayContaining(['ACTUALIZACIÓN', 'CREACIÓN', 'ELIMINACIÓN']));
});
