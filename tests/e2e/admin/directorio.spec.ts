// Pruebas e2e de la pantalla Directorio de Acceso del panel nuevo contra los emuladores (reglas reales).
// Cuentas desechables; las colecciones del directorio y su paquete público se respaldan completos y
// se restauran en afterAll (con su updatedAt original), así la semilla queda exactamente igual.
import { expect, test, type Page } from '@playwright/test';
import { crearCuenta, db, ingresar, limpiar, paquete, respaldar } from './apoyo-admin';

const EMULADOR_FS = 'http://127.0.0.1:8085/v1/projects/demo-pia/databases/(default)/documents';
const COLECCIONES = ['pia_directorio_acceso', 'pia_directorio_enlaces'];
const respaldoColecciones = new Map<string, Map<string, FirebaseFirestore.DocumentData>>();

test.describe.configure({ mode: 'serial' });

let operador = '';
let otro = '';
const nombre = `Institución E2E ${Date.now().toString(36)}`;

test.beforeAll(async () => {
  test.setTimeout(60_000);
  for (const c of COLECCIONES) {
    const snap = await db.collection(c).get();
    respaldoColecciones.set(c, new Map(snap.docs.map((d) => [d.id, d.data()])));
  }
  await respaldar('published_data/directorio');
  [operador, otro] = await Promise.all([
    crearCuenta('op-directorio', 'data_operator', ['directorio']),
    crearCuenta('op-canales-dir', 'data_operator', ['canales'])
  ]);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  for (const [c, docs] of respaldoColecciones) {
    for (const d of (await db.collection(c).get()).docs) if (!docs.has(d.id)) await d.ref.delete();
    for (const [id, data] of docs) await db.doc(`${c}/${id}`).set(data);
  }
  await limpiar();
});

/** Error del formulario (el anunciador de rutas de Next también usa role=alert). */
const alerta = (page: Page) => page.getByRole('dialog').getByRole('alert');

async function entrarComo(page: Page, email: string) {
  await ingresar(page, email);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
}

test('operador de directorio: crear con enlaces, validar, editar y eliminar; paquete y bitácora', async ({ page }) => {
  await entrarComo(page, operador);
  const menu = page.getByRole('navigation', { name: 'Secciones del panel' });
  await expect(menu.getByRole('link', { name: 'Canales', exact: true })).toHaveCount(0);
  await menu.getByRole('link', { name: 'Directorio', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Directorio de Acceso al Ejecutivo' })).toBeVisible();
  await expect(page.getByText(/de 67 registros\./)).toBeVisible();

  // Crear: primero con errores por campo.
  await page.getByRole('button', { name: 'Nuevo registro' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByLabel('Nombre de la institución').fill(nombre);
  await dialogo.getByLabel('Siglas').fill('IE2E');
  await dialogo.getByLabel('Tipo de dependencia').selectOption('Secretarías');
  await dialogo.getByLabel('Correo electrónico (UIP)').fill('sin-arroba');
  await dialogo.getByLabel('Sitio web institucional').fill('javascript:alert(1)');
  const solicitud = dialogo.getByRole('group', { name: 'Solicitud de información en línea' });
  await solicitud.getByLabel('Enlace 1').fill('https://e2e.invalid/solicitud');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(alerta(page)).toContainText('Revise los 2 campos marcados.');
  await expect(dialogo.getByLabel('Sitio web institucional')).toHaveAttribute('aria-invalid', 'true');
  await dialogo.getByLabel('Correo electrónico (UIP)').fill('uip@e2e.invalid');
  await dialogo.getByLabel('Sitio web institucional').fill('https://e2e.invalid');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByText(/«Institución E2E.*» (creado|actualizado) \(registro N\.º \d+\)/).first()).toBeVisible();

  const fila = page.getByRole('row').filter({ hasText: nombre });
  await expect(fila).toContainText('En línea: sí (1 enlace)');
  const creado = (await db.collection('pia_directorio_acceso').where('nombre_institucion', '==', nombre).get()).docs[0];
  const id = Number(creado?.get('id'));
  expect(id).toBe(68);
  const pub = paquete<{ id: number; enlaces_solicitud: string[] }[]>((await db.doc('published_data/directorio').get()).data());
  expect(pub.find((r) => r.id === id)?.enlaces_solicitud).toEqual(['https://e2e.invalid/solicitud']);

  // Editar: agregar un enlace de oficio.
  await fila.getByRole('button', { name: `Editar ${nombre}` }).click();
  await dialogo.getByRole('group', { name: 'Información pública de oficio' }).getByLabel('Enlace 1').fill('https://e2e.invalid/oficio');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(fila).toContainText('De oficio: sí (1 enlace)');
  expect((await db.collection('pia_directorio_enlaces').where('fk_directorio_doc_id', '==', `dir_${id}`).get()).size).toBe(2);

  // Eliminar con confirmación.
  await fila.getByRole('button', { name: `Eliminar ${nombre}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(fila).toHaveCount(0);
  expect((await db.doc(`pia_directorio_acceso/dir_${id}`).get()).exists).toBe(false);
  expect((await db.collection('pia_directorio_enlaces').where('fk_directorio_doc_id', '==', `dir_${id}`).get()).size).toBe(0);
  const pub2 = paquete<{ id: number }[]>((await db.doc('published_data/directorio').get()).data());
  expect(pub2.some((r) => r.id === id)).toBe(false);

  // record_id = id del documento escrito (rutas[0]), comprobado por las reglas.
  const logs = await db.collection('pia_audit_logs').where('record_id', '==', `dir_${id}`).where('module', '==', 'directorio').get();
  expect(logs.docs.map((d) => String(d.get('action'))).sort()).toEqual(['ACTUALIZACIÓN', 'CREACIÓN', 'ELIMINACIÓN']);
});

test('operador sin el módulo: el menú lo oculta, la ruta dice «Sin acceso» y las reglas rechazan la escritura directa', async ({ page }) => {
  await entrarComo(page, otro);
  const menu = page.getByRole('navigation', { name: 'Secciones del panel' });
  await expect(menu.getByRole('link', { name: 'Directorio', exact: true })).toHaveCount(0);
  await page.goto('/directorio/');
  await expect(page.getByRole('heading', { name: 'Sin acceso' })).toBeVisible();

  const estado = await page.evaluate(async (url) => {
    const clave = Object.keys(sessionStorage).find((k) => k.startsWith('firebase:authUser:'));
    const usuario = JSON.parse(sessionStorage.getItem(clave ?? '') ?? '{}') as { stsTokenManager?: { accessToken?: string } };
    const r = await fetch(`${url}/pia_directorio_acceso?documentId=dir_999999`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${usuario.stsTokenManager?.accessToken ?? ''}` },
      body: JSON.stringify({ fields: { id: { integerValue: '999999' } } })
    });
    return r.status;
  }, EMULADOR_FS);
  expect(estado).toBe(403);
  expect((await db.doc('pia_directorio_acceso/dir_999999').get()).exists).toBe(false);
});
