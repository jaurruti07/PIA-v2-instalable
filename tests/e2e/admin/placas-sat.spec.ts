// Placas en la forma de SAT en el formulario de vehículos del panel (regla del proyecto: `M0-` puede
// ser moto M o moto oficial MO y nunca se decide en silencio; las demás formas se normalizan y se
// anuncia el resultado). Mismos requisitos que panel.spec.ts: emuladores con datos y
// `npm run build:admin -- --entorno emulador`. Cuentas desechables; todo se restaura en afterAll.
import { expect, test, type Page } from '@playwright/test';
import { crearCuenta, db, ingresar, limpiar, registrarVehiculo, respaldar } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

let operador = '';
let institucion = '';

test.beforeAll(async () => {
  test.setTimeout(60_000);
  await respaldar('published_data/vehiculos_instituciones');
  operador = await crearCuenta('operador-placas-sat', 'data_operator', ['vehiculos']);
  const inst = (await db.collection('pia_vehiculos_instituciones').limit(1).get()).docs[0];
  institucion = String(inst?.get('nombre') ?? '');
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  await limpiar();
});

/** Número 123ABC libre para todos los tipos indicados (así no aparece el aviso «¿Es el mismo vehículo?»). */
async function numeroLibre(tipos: string[]): Promise<string> {
  for (let i = 0; i < 60; i++) {
    const numero = `${100 + Math.floor(Math.random() * 900)}Q${String.fromCharCode(65 + (i % 26))}W`;
    const existe = await Promise.all(tipos.map(async (t) => (await db.doc(`pia_vehiculos/veh_${t}-${numero}`).get()).exists));
    if (!existe.some(Boolean)) return numero;
  }
  throw new Error('No hay número de placa libre para la prueba.');
}

async function abrirNuevo(page: Page) {
  await ingresar(page, operador);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.goto('/vehiculos/');
  await page.getByRole('button', { name: 'Nuevo vehículo' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByRole('combobox', { name: 'Institución', exact: true }).fill(institucion);
  await dialogo.getByLabel('Marca').fill('E2E');
  return dialogo;
}

test('M0: obliga a elegir entre M y MO y guarda la elegida', async ({ page }) => {
  const numero = await numeroLibre(['M', 'MO']);
  registrarVehiculo(`M-${numero}`);
  registrarVehiculo(`MO-${numero}`);
  const escrita = `M0-${numero}`;
  const dialogo = await abrirNuevo(page);
  const placa = dialogo.getByRole('textbox', { name: 'Placa', exact: true });
  // Con espacios, como lo escriben algunas personas: los mensajes muestran la placa ya normalizada.
  await placa.fill(`M0-${numero.slice(0, 3)} ${numero.slice(3)}`);

  const grupo = dialogo.getByRole('group', { name: `¿Qué placa es ${escrita}?` });
  const opcionM = grupo.getByRole('radio', { name: `M-${numero} — Motocicleta (M)` });
  const opcionMO = grupo.getByRole('radio', { name: `MO-${numero} — Motocicleta oficial (MO)` });
  await expect(opcionM).not.toBeChecked();
  await expect(opcionMO).not.toBeChecked();
  await expect(dialogo.getByRole('status').filter({ hasText: 'M0 puede ser M o MO: elija abajo cuál es.' })).toBeVisible();

  // Sin elegir no se guarda: error en el grupo y foco en la primera opción.
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(grupo.getByRole('alert')).toHaveText(`La placa ${escrita} puede ser M-${numero} o MO-${numero}: elija cuál es antes de guardar.`);
  await expect(opcionM).toBeFocused();
  expect((await db.doc(`pia_vehiculos/veh_M-${numero}`).get()).exists).toBe(false);

  await opcionMO.check();
  await expect(grupo.getByRole('alert')).toHaveCount(0);
  await expect(dialogo.getByRole('status').filter({ hasText: `Se guardará como MO-${numero}.` })).toBeVisible();
  await expect(placa).toHaveValue(`M0-${numero.slice(0, 3)} ${numero.slice(3)}`);
  // Vehículo nuevo con «(según la placa)»: el tipo sale de la placa elegida (se sigue viendo «según la
  // placa»); con un tipo elegido, la prueba de edición de abajo comprueba que sigue a la elección.
  await expect(dialogo.getByLabel('Tipo de placa')).toHaveValue('');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('status').filter({ hasText: `Vehículo MO-${numero} registrado.` })).toBeVisible({ timeout: 20_000 });
  expect((await db.doc(`pia_vehiculos/veh_MO-${numero}`).get()).exists).toBe(true);
  expect((await db.doc(`pia_vehiculos/veh_M-${numero}`).get()).exists).toBe(false);
});

test('O0: anuncia «Se guardará como O-…» y guarda la placa sin el cero', async ({ page }) => {
  const numero = await numeroLibre(['O']);
  registrarVehiculo(`O-${numero}`);
  const dialogo = await abrirNuevo(page);
  await dialogo.getByRole('textbox', { name: 'Placa', exact: true }).fill(`O0-${numero}`);
  await expect(dialogo.getByRole('status').filter({ hasText: `Se guardará como O-${numero}.` })).toBeVisible();
  await expect(dialogo.getByRole('radio')).toHaveCount(0);
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('status').filter({ hasText: `Vehículo O-${numero} registrado.` })).toBeVisible({ timeout: 20_000 });
  expect((await db.doc(`pia_vehiculos/veh_O-${numero}`).get()).exists).toBe(true);
});

test('editar: M0 en un vehículo M existente, elegir MO alinea «Tipo de placa» y mueve el registro', async ({ page }) => {
  const numero = await numeroLibre(['M', 'MO']);
  registrarVehiculo(`M-${numero}`);
  registrarVehiculo(`MO-${numero}`);
  let dialogo = await abrirNuevo(page);
  await dialogo.getByRole('textbox', { name: 'Placa', exact: true }).fill(`M-${numero}`);
  await dialogo.getByLabel('Tipo de placa').selectOption('M');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('status').filter({ hasText: `Vehículo M-${numero} registrado.` })).toBeVisible({ timeout: 20_000 });

  await page.getByLabel('Placa (o su inicio)').fill(`M-${numero}`);
  await page.getByRole('button', { name: 'Buscar' }).click();
  await page.getByRole('button', { name: `Editar M-${numero}` }).click();
  dialogo = page.getByRole('dialog');
  await expect(dialogo.getByLabel('Tipo de placa')).toHaveValue('M');
  await dialogo.getByRole('textbox', { name: 'Placa', exact: true }).fill(`m0 ${numero}`);
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo.getByRole('alert').filter({ hasText: `La placa M0-${numero} puede ser` })).toBeVisible();
  await dialogo.getByRole('radio', { name: new RegExp(`^MO-${numero}`) }).check();
  await expect(dialogo.getByLabel('Tipo de placa')).toHaveValue('MO');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden({ timeout: 20_000 });
  expect((await db.doc(`pia_vehiculos/veh_MO-${numero}`).get()).exists).toBe(true);
  expect((await db.doc(`pia_vehiculos/veh_M-${numero}`).get()).exists).toBe(false);
});
