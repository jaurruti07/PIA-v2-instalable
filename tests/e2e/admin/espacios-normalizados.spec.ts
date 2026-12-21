// 8.ª ronda (María): los espacios especiales ESCRITOS o PEGADOS en un campo (no solo los que ya estaban
// guardados) se normalizan y el aviso de «guardado» dice cuántos y en qué campo. Canales: un registro
// desechable; la colección y sus paquetes se restauran en afterAll.
import { expect, test, type Page } from '@playwright/test';
import { crearCuenta, db, ingresar, limpiar, respaldar } from './apoyo-admin';

const COLECCION = 'pia_canales_integridad';
const TABLEROS = 'pia_tableros_gobierno';
let respaldoColeccion = new Map<string, FirebaseFirestore.DocumentData>();
let respaldoTableros = new Map<string, FirebaseFirestore.DocumentData>();

test.describe.configure({ mode: 'serial' });

let operador = '';
let operadorTableros = '';
const nombre = `Institución E2E espacios ${Date.now().toString(36)}`;

test.beforeAll(async () => {
  test.setTimeout(60_000);
  respaldoColeccion = new Map((await db.collection(COLECCION).get()).docs.map((d) => [d.id, d.data()]));
  respaldoTableros = new Map((await db.collection(TABLEROS).get()).docs.map((d) => [d.id, d.data()]));
  for (const r of ['published_data/canales', 'published_data/canales_settings', 'pia_canales_config/config_1', 'published_data/tableros']) await respaldar(r);
  operador = await crearCuenta('op-canales-espacios', 'data_operator', ['canales']);
  operadorTableros = await crearCuenta('op-tableros-espacios', 'data_operator', ['tableros']);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  for (const d of (await db.collection(COLECCION).get()).docs) if (!respaldoColeccion.has(d.id)) await d.ref.delete();
  for (const [id, data] of respaldoColeccion) await db.doc(`${COLECCION}/${id}`).set(data);
  for (const d of (await db.collection(TABLEROS).get()).docs) if (!respaldoTableros.has(d.id)) await d.ref.delete();
  for (const [id, data] of respaldoTableros) await db.doc(`${TABLEROS}/${id}`).set(data);
  await limpiar();
});

async function abrirCanales(page: Page) {
  await ingresar(page, operador);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.getByRole('navigation', { name: 'Secciones del panel' }).getByRole('link', { name: 'Canales', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Canales por la Integridad', level: 1 })).toBeVisible();
}

/** Pega `texto` en el campo con el portapapeles del navegador (Cmd/Ctrl+V), como lo hizo María. */
async function pegar(page: Page, campo: ReturnType<Page['getByLabel']>, texto: string) {
  await page.evaluate((t) => navigator.clipboard.writeText(t), texto);
  await campo.click();
  await campo.press('ControlOrMeta+a');
  await campo.press('ControlOrMeta+v');
}

test('NBSP, U+2009, U+202F y U+3000 escritos o pegados: se guardan como espacios comunes y el aviso dice cuántos', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await abrirCanales(page);
  const dialogo = page.getByRole('dialog');

  // Alta: horario pegado con NBSP + 2 × U+202F (3) y dirección escrita con U+2009 y U+3000 (2).
  await page.getByRole('button', { name: 'Nuevo registro' }).click();
  await dialogo.getByLabel('Nombre oficial de la institución').fill(nombre);
  await dialogo.getByLabel('Tipo de entidad / clasificación').selectOption('Otras dependencias');
  await dialogo.getByLabel('Correo electrónico de denuncias').fill('denuncias@e2e.invalid');
  const horario = dialogo.getByLabel('Horario de atención');
  await pegar(page, horario, 'Lun a vie,\u00a08:00\u202f-\u202f16:00');
  await expect(horario).toHaveValue('Lun a vie,\u00a08:00\u202f-\u202f16:00');
  const direccion = dialogo.getByLabel('Dirección');
  await direccion.click();
  await page.keyboard.insertText('Zona\u20091,\u3000Guatemala');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByText('Se normalizaron 5 espacios especiales: 2 en «Dirección» y 3 en «Horario» (ahora son espacios comunes).')
    .or(page.getByText('Se normalizaron 5 espacios especiales: 3 en «Horario» y 2 en «Dirección» (ahora son espacios comunes).'))).toBeVisible();
  const creado = (await db.collection(COLECCION).where('institucion', '==', nombre).get()).docs[0];
  expect(creado?.get('horario')).toBe('Lun a vie, 8:00 - 16:00');
  expect(creado?.get('direccion')).toBe('Zona 1, Guatemala');

  // Edición: solo NBSP × 2 pegados en el horario (lo guardado ya no tiene ninguno) → 2.
  const fila = page.getByRole('row').filter({ hasText: nombre });
  await fila.getByRole('button', { name: `Editar ${nombre}` }).click();
  await pegar(page, horario, 'Lun\u00a0a\u00a0vie 8:00 - 16:00');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByText('Se normalizaron 2 espacios especiales en «Horario» (ahora son espacios comunes).')).toBeVisible();
  expect((await creado?.ref.get())?.get('horario')).toBe('Lun a vie 8:00 - 16:00');

  // Edición: un U+3000 escrito en el horario y un U+2009 en la dirección → una frase con los dos campos.
  await fila.getByRole('button', { name: `Editar ${nombre}` }).click();
  await horario.press('End');
  await page.keyboard.insertText('\u3000sáb');
  await direccion.press('End');
  await page.keyboard.insertText('\u2009zona 4');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  const aviso = page.getByText(/Se normalizaron 2 espacios especiales: 1 en «(Horario|Dirección)» y 1 en «(Horario|Dirección)» \(ahora son espacios comunes\)\./);
  await expect(aviso).toBeVisible();

  // Sin espacios especiales: se guarda tal cual (y el aviso de ese guardado no los menciona; lo cubre la
  // prueba unitaria de avisoEspaciosNormalizados).
  await fila.getByRole('button', { name: `Editar ${nombre}` }).click();
  await horario.fill('Lun a vie 9:00 - 17:00');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect.poll(async () => (await creado?.ref.get())?.get('horario')).toBe('Lun a vie 9:00 - 17:00');
});

test('Tableros (Luis): U+2009, U+202F y U+2003 escritos en «Dependencia» → aviso con 3', async ({ page }) => {
  await ingresar(page, operadorTableros);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.getByRole('navigation', { name: 'Secciones del panel' }).getByRole('link', { name: 'Tu Gobierno en Números' }).click();
  await expect(page.getByRole('heading', { name: 'Tu Gobierno en Números', level: 1 })).toBeVisible();
  const dialogo = page.getByRole('dialog');
  const tablero = `Tablero E2E espacios ${Date.now().toString(36)}`;
  await page.getByRole('button', { name: 'Nuevo tablero' }).click();
  await dialogo.getByLabel('Nombre de la institución').fill(tablero);
  await dialogo.getByLabel('Tipo de institución').selectOption('Secretarías');
  await dialogo.getByLabel('Enlace del tablero').fill('https://e2e.invalid/tablero-espacios');
  await dialogo.getByLabel('Descripción').fill('Tablero creado por la prueba de espacios');
  await dialogo.getByLabel('Dependencia (opcional)').click();
  await page.keyboard.insertText('barrio\u2009uno\u202fdos\u2003tres');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByText('Se normalizaron 3 espacios especiales en «Dependencia» (ahora son espacios comunes).')).toBeVisible();
  const creado = (await db.collection(TABLEROS).where('nombre_institucion', '==', tablero).get()).docs[0];
  expect(creado?.get('dependencia')).toBe('barrio uno dos tres');
});
