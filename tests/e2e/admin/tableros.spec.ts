// Pruebas e2e de la pantalla «Tu Gobierno en Números» (tableros) del panel nuevo contra los emuladores
// (reglas reales). Cuentas desechables; la colección y su paquete público se respaldan completos y se
// restauran en afterAll (con su updatedAt original), así la semilla queda exactamente igual.
import { expect, test, type Page } from '@playwright/test';
import { crearCuenta, db, ingresar, limpiar, paquete, respaldar } from './apoyo-admin';

const EMULADOR_FS = 'http://127.0.0.1:8085/v1/projects/demo-pia/databases/(default)/documents';
const COLECCION = 'pia_tableros_gobierno';
let respaldo = new Map<string, FirebaseFirestore.DocumentData>();

test.describe.configure({ mode: 'serial' });

let operador = '';
let otro = '';
const nombre = `Institución E2E ${Date.now().toString(36)}`;

test.beforeAll(async () => {
  test.setTimeout(60_000);
  respaldo = new Map((await db.collection(COLECCION).get()).docs.map((d) => [d.id, d.data()]));
  await respaldar('published_data/tableros');
  [operador, otro] = await Promise.all([
    crearCuenta('op-tableros', 'data_operator', ['tableros']),
    crearCuenta('op-riesgo-tab', 'data_operator', ['riesgo'])
  ]);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  for (const d of (await db.collection(COLECCION).get()).docs) if (!respaldo.has(d.id)) await d.ref.delete();
  for (const [id, data] of respaldo) await db.doc(`${COLECCION}/${id}`).set(data);
  await limpiar();
});

const alerta = (page: Page) => page.getByRole('dialog').getByRole('alert');

async function entrarComo(page: Page, email: string) {
  await ingresar(page, email);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
}

test('operador de tableros: crear, validar, conflicto, editar y eliminar; paquete y bitácora', async ({ page }) => {
  await entrarComo(page, operador);
  const menu = page.getByRole('navigation', { name: 'Secciones del panel' });
  await expect(menu.getByRole('link', { name: 'Riesgo en la Mira' })).toHaveCount(0);
  await menu.getByRole('link', { name: 'Tu Gobierno en Números' }).click();
  await expect(page.getByRole('heading', { name: 'Tu Gobierno en Números', level: 1 })).toBeVisible();
  await expect(page.getByText('82 de 82 tableros.')).toBeVisible();

  // Crear: primero con errores por campo.
  await page.getByRole('button', { name: 'Nuevo tablero' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByLabel('Nombre de la institución').fill(nombre);
  await dialogo.getByLabel('Tipo de institución').selectOption('Secretarías');
  await dialogo.getByLabel('Enlace del tablero').fill('javascript:alert(1)');
  await dialogo.getByLabel('Descripción').fill('corta');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(alerta(page)).toContainText('Revise los 2 campos marcados.');
  await expect(dialogo.getByLabel('Enlace del tablero')).toHaveAttribute('aria-invalid', 'true');
  await dialogo.getByLabel('Enlace del tablero').fill('https://e2e.invalid/tablero');
  await dialogo.getByLabel('Descripción').fill('Tablero creado por la prueba e2e');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByText(/Tablero de «Institución E2E.*» creado\./).first()).toBeVisible();

  const fila = page.getByRole('row').filter({ hasText: nombre });
  await expect(fila.getByRole('link', { name: 'Ver tablero' })).toHaveAttribute('href', 'https://e2e.invalid/tablero');
  await expect(fila.getByRole('link', { name: 'Ver tablero' })).toHaveAttribute('rel', 'noopener noreferrer');
  let pub = paquete<{ id: number; estado: string }[]>((await db.doc('published_data/tableros').get()).data());
  expect(pub.find((r) => r.id === 83)?.estado).toBe('Disponible');
  expect(JSON.stringify(pub)).not.toContain('pruebas.invalid');

  // Conflicto: otro operador cambia el registro mientras el formulario está abierto.
  await fila.getByRole('button', { name: `Editar tablero de ${nombre}` }).click();
  await db.doc(`${COLECCION}/tab_83`).update({ estado: 'No disponible', updatedAt: new Date() });
  await dialogo.getByLabel('Estado de disponibilidad').selectOption('En revisión');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(alerta(page)).toContainText(/otro operador|otra persona|cambió/i);
  await expect(dialogo.getByLabel('Estado de disponibilidad')).toHaveValue('No disponible');
  await dialogo.getByLabel('Estado de disponibilidad').selectOption('En revisión');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(fila).toContainText('En revisión');
  pub = paquete<{ id: number; estado: string }[]>((await db.doc('published_data/tableros').get()).data());
  expect(pub.find((r) => r.id === 83)?.estado).toBe('En revisión');

  // Eliminar con confirmación.
  await fila.getByRole('button', { name: `Eliminar tablero de ${nombre}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(fila).toHaveCount(0);
  await expect(page.getByText('82 de 82 tableros.')).toBeVisible();
  expect((await db.doc(`${COLECCION}/tab_83`).get()).exists).toBe(false);
  pub = paquete<{ id: number; estado: string }[]>((await db.doc('published_data/tableros').get()).data());
  expect(pub).toHaveLength(82);

  // record_id = id del documento escrito (rutas[0]), comprobado por las reglas.
  const logs = await db.collection('pia_audit_logs').where('record_id', '==', 'tab_83').where('module', '==', 'tableros').get();
  expect(logs.docs.map((d) => String(d.get('action'))).sort()).toEqual(['ACTUALIZACIÓN', 'CREACIÓN', 'ELIMINACIÓN']);
});

test('operador sin el módulo: el menú lo oculta, la ruta dice «Sin acceso» y las reglas rechazan la escritura directa', async ({ page }) => {
  await entrarComo(page, otro);
  const menu = page.getByRole('navigation', { name: 'Secciones del panel' });
  await expect(menu.getByRole('link', { name: 'Tu Gobierno en Números' })).toHaveCount(0);
  await page.goto('/tableros/');
  await expect(page.getByRole('heading', { name: 'Sin acceso' })).toBeVisible();

  const estado = await page.evaluate(async (url) => {
    const clave = Object.keys(sessionStorage).find((k) => k.startsWith('firebase:authUser:'));
    const usuario = JSON.parse(sessionStorage.getItem(clave ?? '') ?? '{}') as { stsTokenManager?: { accessToken?: string } };
    const r = await fetch(`${url}/pia_tableros_gobierno?documentId=tab_999999`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${usuario.stsTokenManager?.accessToken ?? ''}` },
      body: JSON.stringify({ fields: { id: { integerValue: '999999' } } })
    });
    return r.status;
  }, EMULADOR_FS);
  expect(estado).toBe(403);
  expect((await db.doc('pia_tableros_gobierno/tab_999999').get()).exists).toBe(false);
});
