// Pruebas e2e del panel nuevo (apps/admin → dist-admin/) contra los emuladores (reglas reales).
// Requisitos: emuladores en marcha con datos y `npm run build:admin -- --entorno emulador`
// (`npm run test:e2e:admin` hace ambas cosas salvo arrancar los emuladores).
// Cada prueba usa cuentas desechables y todo lo que cambia se restaura en afterAll.
import { expect, test, type Page } from '@playwright/test';
import {
  CLAVE, crearCuenta, db, ingresar, limpiar, paquete, placaLibre, registrarVehiculo, respaldar
} from './apoyo-admin';

const EMULADOR_FS = 'http://127.0.0.1:8085/v1/projects/demo-pia/databases/(default)/documents';

test.describe.configure({ mode: 'serial' });

let admin = '';
let operador = '';
let operadorVehiculos = '';
let inicial = '';

test.beforeAll(async () => {
  test.setTimeout(60_000);
  for (const r of [
    'published_data/vehiculos_instituciones', 'published_data/pages_visibility', 'pia_pages_visibility/page_riesgo'
  ]) await respaldar(r);
  [admin, operador, operadorVehiculos, inicial] = await Promise.all([
    crearCuenta('admin', 'admin'),
    crearCuenta('operador', 'data_operator', ['page-visibility']),
    crearCuenta('operador-veh', 'data_operator', ['vehiculos']),
    crearCuenta('inicial', 'data_operator', ['audit'], true)
  ]);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  await limpiar();
});

/** Alertas con texto (Next agrega un anunciador de rutas vacío con role=alert). */
const alerta = (page: Page) => page.getByRole('alert').filter({ hasText: /\S/ });

/** Ingresa y espera el tablero (antes de navegar a otra pantalla). */
async function entrarComo(page: Page, email: string) {
  await ingresar(page, email);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
}

async function cerrarSesion(page: Page) {
  await page.getByText('Mi cuenta').click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/ingresar\/$/);
}

test('sin sesión, cualquier pantalla lleva al ingreso', async ({ page }) => {
  await page.goto('/usuarios/');
  await expect(page).toHaveURL(/\/ingresar\/$/);
  await expect(page.getByRole('heading', { name: 'Ingresar' })).toBeVisible();
});

test('ingreso: contraseña incorrecta da un mensaje genérico; la correcta abre el tablero', async ({ page }) => {
  await ingresar(page, admin, 'Incorrecta-123456');
  await expect(alerta(page)).toHaveText('Correo o contraseña incorrectos.');
  await ingresar(page, `no-existe-${Date.now()}@pruebas.invalid`);
  await expect(alerta(page)).toHaveText('Correo o contraseña incorrectos.');

  await ingresar(page, admin);
  await expect(page).toHaveURL(/127\.0\.0\.1:3400\/$/);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  // «Mi trabajo»: la tarjeta de Vehículos suma los vehículos por institución del paquete público (sin
  // contar la flota en cada visita).
  const paquete = (await db.doc('published_data/vehiculos_instituciones').get()).data();
  const catalogo = (JSON.parse(String(paquete?.payload)) as { catalogInstituciones: { totalVehiculos?: number }[] }).catalogInstituciones;
  const suma = catalogo.reduce((n, i) => n + (i.totalVehiculos ?? 0), 0);
  await expect(page.locator('[data-prueba="tarjeta-vehiculos"] [data-prueba="total"]')).toHaveText(new Intl.NumberFormat('es-GT').format(suma), { timeout: 20_000 });
  // Nada de la sesión en localStorage.
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('firebase')))).toEqual([]);
  await cerrarSesion(page);
});

test('contraseña inicial: obliga a cambiarla antes de usar el panel', async ({ page }) => {
  await ingresar(page, inicial);
  await expect(page).toHaveURL(/\/cuenta\/contrasena\/$/);
  await page.goto('/bitacora/');
  await expect(page).toHaveURL(/\/cuenta\/contrasena\/$/);
  await page.getByLabel('Contraseña actual').fill(CLAVE);
  await page.getByRole('textbox', { name: 'Nueva contraseña', exact: true }).fill('Otra-Clave-E2E-2027');
  await page.getByLabel('Confirmar nueva contraseña').fill('Otra-Clave-E2E-2027');
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.goto('/bitacora/');
  await expect(page.getByRole('heading', { name: 'Bitácora de auditoría' })).toBeVisible();
});

test('operador limitado por módulo: el menú lo oculta y las reglas rechazan la escritura directa', async ({ page }) => {
  await ingresar(page, operador);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  const menu = page.getByRole('navigation', { name: 'Secciones del panel' });
  await expect(menu.getByRole('link', { name: 'Visibilidad de páginas' })).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Vehículos' })).toHaveCount(0);
  await expect(menu.getByRole('link', { name: 'Usuarios' })).toHaveCount(0);

  await page.goto('/vehiculos/');
  await expect(page.getByRole('heading', { name: 'Sin acceso' })).toBeVisible();

  // Saltándose el panel: escritura REST con el token de la sesión → las reglas responden 403.
  const estado = await page.evaluate(async (url) => {
    const clave = Object.keys(sessionStorage).find((k) => k.startsWith('firebase:authUser:'));
    const usuario = JSON.parse(sessionStorage.getItem(clave ?? '') ?? '{}') as { stsTokenManager?: { accessToken?: string } };
    const r = await fetch(`${url}/pia_vehiculos?documentId=veh_O-999ZZZ`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${usuario.stsTokenManager?.accessToken ?? ''}` },
      body: JSON.stringify({ fields: { plate: { stringValue: 'O-999ZZZ' } } })
    });
    return r.status;
  }, EMULADOR_FS);
  expect(estado).toBe(403);
  expect((await db.doc('pia_vehiculos/veh_O-999ZZZ').get()).exists).toBe(false);
});

test('crear vehículo: actualiza el total público, la consulta por placa y la bitácora', async ({ page }) => {
  const inst = (await db.collection('pia_vehiculos_instituciones').limit(1).get()).docs[0];
  const nombre = String(inst?.get('nombre') ?? '');
  const antes = paquete<{ catalogInstituciones: { nombre: string; totalVehiculos: number }[] }>((await db.doc('published_data/vehiculos_instituciones').get()).data());
  const totalAntes = antes.catalogInstituciones.find((i) => i.nombre === nombre)?.totalVehiculos ?? 0;
  const placa = await placaLibre();
  registrarVehiculo(placa);

  await entrarComo(page, operadorVehiculos);
  await page.goto('/vehiculos/');
  await page.getByRole('button', { name: 'Nuevo vehículo' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByRole('textbox', { name: 'Placa', exact: true }).fill(placa.replace('-', '').toLowerCase());
  await dialogo.getByRole('combobox', { name: 'Institución', exact: true }).fill(nombre);
  await dialogo.getByLabel('Marca').fill('E2E');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('status').filter({ hasText: `Vehículo ${placa} registrado.` })).toBeVisible({ timeout: 20_000 });
  // El recién creado se ve en la lista (la búsqueda pasa a su placa) y la vista queda en los resultados.
  await expect(page.getByLabel('Placa (o su inicio)')).toHaveValue(placa);
  await expect(page.getByRole('row').filter({ hasText: placa })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Resultados de la búsqueda' })).toBeFocused();

  // Consulta pública anónima por placa (una lectura de documento).
  const publica = await fetch(`${EMULADOR_FS}/pia_vehiculos/veh_${placa}`);
  expect(publica.status).toBe(200);
  // Paquete público: total +1 y sin identidad de quien editó.
  const doc = (await db.doc('published_data/vehiculos_instituciones').get()).data();
  expect(paquete<typeof antes>(doc).catalogInstituciones.find((i) => i.nombre === nombre)?.totalVehiculos).toBe(totalAntes + 1);
  expect(String(doc?.payload)).not.toMatch(/updated_?[bB]y/);
  // Bitácora.
  // record_id = id del documento escrito (rutas[0]), comprobado por las reglas.
  const logs = await db.collection('pia_audit_logs').where('record_id', '==', `veh_${placa}`).get();
  expect(logs.docs.map((d) => String(d.get('action')))).toContain('CREACIÓN');
  expect(logs.docs[0]?.get('user_email')).toBe(operadorVehiculos);
});

test('edición con datos viejos: avisa del conflicto y recarga', async ({ page }) => {
  const placa = await placaLibre();
  registrarVehiculo(placa);
  await db.doc(`pia_vehiculos/veh_${placa}`).set({
    docId: `veh_${placa}`, fk_institucion_doc_id: '', plate: placa, plate_type: 'O', department: 'Institución E2E', tipo_inst: '',
    brand: 'E2E', model: '', color: 'AZUL', year: 0, authorized_use: '', last_update: '', updatedAt: new Date()
  });
  await entrarComo(page, operadorVehiculos);
  await page.goto('/vehiculos/');
  await page.getByLabel('Placa (o su inicio)').fill(placa);
  await page.getByRole('button', { name: 'Buscar' }).click();
  await page.getByRole('button', { name: `Editar ${placa}` }).click();
  const dialogo = page.getByRole('dialog');
  await expect(dialogo.getByLabel('Color')).toHaveValue('AZUL');

  // Otro operador cambia el registro mientras el formulario está abierto.
  await db.doc(`pia_vehiculos/veh_${placa}`).update({ color: 'VERDE', updatedAt: new Date() });
  await dialogo.getByLabel('Color').fill('ROJO');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo.getByRole('alert')).toContainText('Otro operador modificó este registro');
  await expect(dialogo.getByLabel('Color')).toHaveValue('VERDE');
  expect((await db.doc(`pia_vehiculos/veh_${placa}`).get()).get('color')).toBe('VERDE');
});

test('visibilidad de páginas: el cambio llega al paquete público sin el correo del operador', async ({ page }) => {
  const antes = paquete<{ pages: Record<string, boolean> }>((await db.doc('published_data/pages_visibility').get()).data()).pages.riesgo;
  await entrarComo(page, operador);
  await page.goto('/paginas/');
  const interruptor = page.getByRole('switch', { name: /Riesgo en la Mira/ });
  await expect(interruptor).toBeChecked({ checked: antes !== false });
  await interruptor.click();
  // Ocultar pide confirmación; mostrar no.
  if (antes !== false) await page.getByRole('dialog').getByRole('button', { name: 'Ocultar página' }).click();
  await expect(page.getByRole('status').filter({ hasText: /Riesgo en la Mira/ })).toBeVisible({ timeout: 15_000 });
  const doc = (await db.doc('published_data/pages_visibility').get()).data();
  expect(paquete<{ pages: Record<string, boolean> }>(doc).pages.riesgo).toBe(antes === false);
  expect(String(doc?.payload)).not.toContain('pruebas.invalid');
});

test('usuarios: el alta es «Nuevo usuario» (función del servidor; el registro sigue cerrado) y editar no pide contraseña', async ({ page }) => {
  await entrarComo(page, admin);
  await page.goto('/usuarios/');
  await expect(page.getByRole('heading', { name: 'Usuarios' })).toBeVisible();
  // La compilación del emulador tiene la función de alta: hay botón y no la explicación del respaldo
  // (el alta en sí se prueba en alta-usuarios.spec.ts).
  await expect(page.getByRole('button', { name: 'Nuevo usuario' })).toBeVisible();
  await expect(page.locator('[data-prueba="alta-usuarios"]')).toHaveCount(0);
  // Editar sigue disponible y no pide contraseña.
  await page.getByRole('button', { name: `Editar ${operador}` }).click();
  const dialogo = page.getByRole('dialog');
  await expect(dialogo.getByRole('heading', { name: `Editar usuario ${operador}` })).toBeVisible();
  await expect(dialogo.getByLabel(/Contraseña/)).toHaveCount(0);
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
  await cerrarSesion(page);
});

test('desactivar usuario: pierde el acceso al panel', async ({ page }) => {
  await entrarComo(page, admin);
  await page.goto('/usuarios/');
  await page.getByRole('button', { name: `Desactivar ${operador}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Desactivar' }).click();
  await expect(page.getByRole('status').filter({ hasText: `Usuario ${operador} desactivado.` })).toBeVisible({ timeout: 15_000 });
  // La cuenta propia no ofrece desactivarse.
  await expect(page.getByRole('button', { name: `Desactivar ${admin}` })).toHaveCount(0);
  await cerrarSesion(page);

  await ingresar(page, operador);
  await expect(alerta(page)).toContainText('no tiene acceso activo');
  await expect(page).toHaveURL(/\/ingresar\/$/);
});
