// Pruebas e2e de la pantalla Canales por la Integridad del panel nuevo contra los emuladores (reglas
// reales): CRUD, auditoría de calidad de datos y configuración de la página pública. La colección,
// la configuración y sus paquetes se respaldan y se restauran en afterAll (la semilla queda igual).
import { expect, test, type Page } from '@playwright/test';
import { crearCuenta, db, ingresar, limpiar, paquete, respaldar } from './apoyo-admin';

const EMULADOR_FS = 'http://127.0.0.1:8085/v1/projects/demo-pia/databases/(default)/documents';
const COLECCION = 'pia_canales_integridad';
let respaldoColeccion = new Map<string, FirebaseFirestore.DocumentData>();

test.describe.configure({ mode: 'serial' });

let operador = '';
let otro = '';
const nombre = `Institución E2E canales ${Date.now().toString(36)}`;

test.beforeAll(async () => {
  test.setTimeout(60_000);
  respaldoColeccion = new Map((await db.collection(COLECCION).get()).docs.map((d) => [d.id, d.data()]));
  for (const r of ['published_data/canales', 'published_data/canales_settings', 'pia_canales_config/config_1']) await respaldar(r);
  [operador, otro] = await Promise.all([
    crearCuenta('op-canales', 'data_operator', ['canales']),
    crearCuenta('op-dir-canales', 'data_operator', ['directorio'])
  ]);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  for (const d of (await db.collection(COLECCION).get()).docs) if (!respaldoColeccion.has(d.id)) await d.ref.delete();
  for (const [id, data] of respaldoColeccion) await db.doc(`${COLECCION}/${id}`).set(data);
  await limpiar();
});

/** Error del formulario (el anunciador de rutas de Next también usa role=alert). */
const alerta = (page: Page) => page.getByRole('dialog').getByRole('alert');

async function entrarComo(page: Page, email: string) {
  await ingresar(page, email);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
}

test('operador de canales: crear, editar (conteo calculado) y eliminar; paquete y bitácora', async ({ page }) => {
  await entrarComo(page, operador);
  const menu = page.getByRole('navigation', { name: 'Secciones del panel' });
  await expect(menu.getByRole('link', { name: 'Directorio', exact: true })).toHaveCount(0);
  await menu.getByRole('link', { name: 'Canales', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Canales por la Integridad', level: 1 })).toBeVisible();
  await expect(page.getByText(/de 66 registros\./)).toBeVisible();

  await page.getByRole('button', { name: 'Nuevo registro' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByLabel('Nombre oficial de la institución').fill(nombre);
  await dialogo.getByLabel('Tipo de entidad / clasificación').selectOption('Otras dependencias');
  await dialogo.getByLabel('Correo electrónico de denuncias').fill('denuncias@e2e.invalid');
  await dialogo.getByLabel('Formulario web de denuncias').fill('data:text/html,hola');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(alerta(page)).toContainText('http');
  await dialogo.getByLabel('Formulario web de denuncias').fill('https://e2e.invalid/denuncias');
  await dialogo.getByLabel('Teléfono / PBX').fill('1500');
  // Un registro nuevo no afirma nada por la institución: protocolo sin marcar y horario vacío.
  const protocolo = dialogo.getByLabel('Cuenta con protocolo de actuación para denuncias');
  await expect(protocolo).not.toBeChecked();
  await expect(dialogo.getByLabel('Horario de atención')).toHaveValue('');
  await protocolo.check();
  await expect(dialogo.getByLabel('Canales habilitados (calculado)')).toHaveValue('3');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();

  const fila = page.getByRole('row').filter({ hasText: nombre });
  await expect(fila).toContainText('3');
  await expect(fila.getByRole('link', { name: 'Formulario web' })).toHaveAttribute('rel', 'noopener noreferrer');
  const creado = (await db.collection(COLECCION).where('institucion', '==', nombre).get()).docs[0];
  const id = Number(creado?.get('id'));
  expect(id).toBeGreaterThan(66);
  expect(creado?.get('protocolo_actuacion')).toBe(true);

  await fila.getByRole('button', { name: `Editar ${nombre}` }).click();
  await dialogo.getByLabel('Dirección').fill('Zona 1, Ciudad de Guatemala');
  await dialogo.getByLabel('Cuenta con protocolo de actuación para denuncias').uncheck();
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  const pub = paquete<{ id: number; canales: number; 'Protocolo de actuación': boolean }[]>((await db.doc('published_data/canales').get()).data());
  expect(pub.find((r) => r.id === id)).toMatchObject({ canales: 4, 'Protocolo de actuación': false });

  await fila.getByRole('button', { name: `Eliminar ${nombre}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(fila).toHaveCount(0);
  const pub2 = paquete<{ id: number }[]>((await db.doc('published_data/canales').get()).data());
  expect(pub2.some((r) => r.id === id)).toBe(false);
  // record_id = id del documento escrito (rutas[0]), comprobado por las reglas.
  const logs = await db.collection('pia_audit_logs').where('record_id', '==', `canal_${id}`).where('module', '==', 'canales').get();
  expect(logs.docs.map((d) => String(d.get('action'))).sort()).toEqual(['ACTUALIZACIÓN', 'CREACIÓN', 'ELIMINACIÓN']);
});

test('auditoría de calidad: el detalle lista observaciones y «Corregir» abre el registro', async ({ page }) => {
  await entrarComo(page, operador);
  await page.goto('/canales/');
  const aviso = page.getByText(/Auditoría de calidad de datos: \d+ registros? con observaciones/);
  await expect(aviso).toBeVisible();
  await page.getByRole('button', { name: 'Ver detalle' }).click();
  const detalle = page.getByRole('dialog', { name: 'Auditoría de calidad de datos' });
  await expect(detalle).toBeVisible();
  await detalle.getByRole('button', { name: /^Corregir «.+»$/ }).first().click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: /^Editar: / })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
});

test('configuración: cada interruptor cambia su bandera y el paquete no lleva el correo', async ({ page }) => {
  await entrarComo(page, operador);
  await page.goto('/canales/');
  const interruptor = page.getByRole('switch', { name: /Protocolos de actuación/ });
  const antes = await interruptor.isChecked();
  await interruptor.click();
  await expect(interruptor).toBeChecked({ checked: !antes });
  await expect.poll(async () => paquete<{ showProtocolos: boolean }>((await db.doc('published_data/canales_settings').get()).data()).showProtocolos).toBe(!antes);
  const doc = (await db.doc('published_data/canales_settings').get()).data();
  expect(String(doc?.payload)).not.toContain('@');
  expect((await db.doc('pia_canales_config/config_1').get()).get('updated_by')).toBe(operador);
});

test('operador sin el módulo: menú oculto, «Sin acceso» y 403 de las reglas', async ({ page }) => {
  await entrarComo(page, otro);
  const menu = page.getByRole('navigation', { name: 'Secciones del panel' });
  await expect(menu.getByRole('link', { name: 'Canales', exact: true })).toHaveCount(0);
  await page.goto('/canales/');
  await expect(page.getByRole('heading', { name: 'Sin acceso' })).toBeVisible();
  const estado = await page.evaluate(async (url) => {
    const clave = Object.keys(sessionStorage).find((k) => k.startsWith('firebase:authUser:'));
    const usuario = JSON.parse(sessionStorage.getItem(clave ?? '') ?? '{}') as { stsTokenManager?: { accessToken?: string } };
    const r = await fetch(`${url}/pia_canales_config/config_1?updateMask.fieldPaths=show_protocolos`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${usuario.stsTokenManager?.accessToken ?? ''}` },
      body: JSON.stringify({ fields: { show_protocolos: { booleanValue: true } } })
    });
    return r.status;
  }, EMULADOR_FS);
  expect(estado).toBe(403);
});
