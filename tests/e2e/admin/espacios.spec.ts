// Pruebas e2e de la experiencia de trabajo (ola 2): inicio «Mi trabajo» (tarjetas, pendientes, caché
// de la sesión, «Nuevo» con ?nuevo=1), pestañas de cada módulo (enlace directo, teclado, cambios sin
// guardar), Ayuda y recorrido guiado, Guía técnica solo de administración, exportar lo filtrado,
// Vehículos (total de la búsqueda, sugerencia 0 → O), Instituciones vehiculares y edición de módulos de
// una cuenta. Cuentas desechables; lo que se cambia se restaura en afterAll.
import { expect, test, type Page } from '@playwright/test';
import { crearCuenta, db, ingresar, limpiar, paquete, respaldar } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

let admin = '';
let opVehiculos = '';
let opRol = '';
const INSTITUCION = `Institución E2E espacios ${Date.now().toString(36)}`;

test.beforeAll(async () => {
  test.setTimeout(90_000);
  await respaldar('published_data/vehiculos_instituciones');
  admin = await crearCuenta('espacios-admin', 'admin');
  opVehiculos = await crearCuenta('espacios-veh', 'data_operator', ['vehiculos']);
  opRol = await crearCuenta('espacios-rol', 'data_operator', ['directorio']);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  const sobrantes = await db.collection('pia_vehiculos_instituciones').where('nombre', '==', INSTITUCION).get();
  for (const d of sobrantes.docs) await d.ref.delete();
  await limpiar();
});

const menu = (page: Page) => page.getByRole('navigation', { name: 'Secciones del panel' });

async function entrarComo(page: Page, email: string) {
  await ingresar(page, email);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await expect(page.locator('[data-prueba="estado-inicio"]')).not.toContainText('Cargando');
}

test('Mi trabajo: tarjetas de mis módulos, pendientes y segunda visita sin lecturas de paquetes', async ({ page }) => {
  await entrarComo(page, opVehiculos);
  // Solo la tarjeta de su módulo, con el total que publica el paquete.
  await expect(page.locator('[data-prueba^="tarjeta-"]')).toHaveCount(1);
  const tarjeta = page.locator('[data-prueba="tarjeta-vehiculos"]');
  const bundle = paquete<{ catalogInstituciones: { totalVehiculos?: number }[] }>((await db.doc('published_data/vehiculos_instituciones').get()).data());
  const suma = bundle.catalogInstituciones.reduce((n, i) => n + (i.totalVehiculos ?? 0), 0);
  await expect(tarjeta.locator('[data-prueba="total"]')).toHaveText(new Intl.NumberFormat('es-GT').format(suma));
  await expect(tarjeta.getByRole('link', { name: /Abrir/ })).toHaveAttribute('href', /\/vehiculos\/$/);
  await expect(page.locator('[data-prueba="pendientes"], [data-prueba="sin-pendientes"]').first()).toBeVisible();
  // Un operador no ve el estado del portal (solo administración).
  await expect(page.locator('[data-prueba="estado-portal"]')).toHaveCount(0);

  // Ir y volver en la misma sesión: el inicio sale de la caché, sin leer paquetes.
  const lecturas: string[] = [];
  // Firestore lite lee con POST …:batchGet: la ruta del documento va en el cuerpo, no en la dirección.
  page.on('request', (r) => { if (`${r.url()} ${r.postData() ?? ''}`.includes('published_data')) lecturas.push(`${r.method()} ${r.url().replace(/^.*\/documents/, '')} ${(r.postData() ?? '').match(/published_data\/[\w-]+/g)?.join(',') ?? ''}`); });
  await menu(page).getByRole('link', { name: 'Vehículos', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Vehículos', level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');
  lecturas.length = 0;
  await menu(page).getByRole('link', { name: 'Inicio', exact: true }).click();
  await expect(tarjeta.locator('[data-prueba="total"]')).toHaveText(new Intl.NumberFormat('es-GT').format(suma));
  expect(lecturas, 'la segunda visita al inicio no lee paquetes').toEqual([]);

  // «Actualizar» sí vuelve a leer.
  await page.locator('[data-prueba="actualizar-inicio"]').click();
  await expect.poll(() => lecturas.length).toBeGreaterThan(0);
  await expect(page.locator('[data-prueba="estado-inicio"]')).not.toContainText('Cargando');
});

test('Mi trabajo (administración): estado del portal y «Nuevo» abre el formulario del módulo', async ({ page }) => {
  await entrarComo(page, admin);
  await expect(page.locator('[data-prueba="estado-portal"]')).toBeVisible();
  for (const m of ['vehiculos', 'directorio', 'canales', 'tableros', 'riesgo']) {
    await expect(page.locator(`[data-prueba="tarjeta-${m}"]`)).toBeVisible();
  }
  await page.locator('[data-prueba="tarjeta-directorio"]').getByRole('link', { name: /Nuevo/ }).click();
  await expect(page.getByRole('dialog', { name: 'Nuevo registro del directorio' })).toBeVisible();
  // El parámetro se quita: recargar no vuelve a abrir el formulario.
  await expect(page).toHaveURL(/\/directorio\/$/);
});

test('pestañas del módulo: enlace directo, teclado y aviso de cambios sin guardar', async ({ page }) => {
  await entrarComo(page, admin);
  await page.goto('/directorio/?pestana=textos');
  const pestanas = page.getByRole('tablist', { name: 'Partes de la página' });
  await expect(pestanas.getByRole('tab', { name: 'Textos de la página' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toContainText('Textos de la página');
  // Solo los textos de esta página: no hay selector de página.
  await expect(page.getByLabel('Página o parte')).toHaveCount(0);

  // Teclado: flecha a la derecha pasa a KPIs y cambia la dirección; Inicio vuelve a Registros.
  await pestanas.getByRole('tab', { name: 'Textos de la página' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(pestanas.getByRole('tab', { name: 'KPIs' })).toBeFocused();
  await expect(page).toHaveURL(/pestana=kpis/);
  await page.keyboard.press('Home');
  await expect(pestanas.getByRole('tab', { name: 'Registros' })).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(/\/directorio\/$/);
  await expect(page.getByRole('table')).toBeVisible();

  // Un texto cambiado y sin guardar: cambiar de pestaña pregunta antes de perderlo.
  await pestanas.getByRole('tab', { name: 'Textos de la página' }).click();
  const campo = page.getByRole('tabpanel').getByRole('textbox').first();
  await campo.fill(`${await campo.inputValue()} (cambio E2E)`);
  await pestanas.getByRole('tab', { name: 'Registros' }).click();
  const pregunta = page.getByRole('dialog', { name: 'Hay cambios sin guardar' });
  await expect(pregunta).toBeVisible();
  await pregunta.getByRole('button', { name: 'Seguir editando' }).click();
  await expect(pestanas.getByRole('tab', { name: 'Textos de la página' })).toHaveAttribute('aria-selected', 'true');
  await expect(campo).toHaveValue(/\(cambio E2E\)$/);
  await pestanas.getByRole('tab', { name: 'Registros' }).click();
  await page.getByRole('dialog', { name: 'Hay cambios sin guardar' }).getByRole('button', { name: 'Descartar cambios' }).click();
  await expect(pestanas.getByRole('tab', { name: 'Registros' })).toHaveAttribute('aria-selected', 'true');
});

test('Ayuda, recorrido de la pantalla y Guía técnica solo para administración', async ({ page, browser }) => {
  await entrarComo(page, opVehiculos);
  await menu(page).getByRole('link', { name: 'Ayuda', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tareas frecuentes' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Imprimir' })).toBeVisible();
  // La Ayuda muestra solo lo que la cuenta puede hacer (sin casilla): nada de administración.
  await expect(page.getByRole('heading', { name: 'Usuarios', exact: true })).toHaveCount(0);
  await expect(menu(page).getByRole('link', { name: 'Guía técnica' })).toHaveCount(0);
  await page.goto('/guia-tecnica/');
  await expect(page.getByRole('heading', { name: 'Sin acceso', level: 1 })).toBeVisible();

  // Recorrido guiado de la pantalla («Cómo funciona esta pantalla»): explica «Nuevo vehículo».
  await page.goto('/vehiculos/');
  await page.locator('[data-prueba="abrir-recorrido"]').click();
  const recorrido = page.locator('[data-prueba="recorrido"]');
  await expect(recorrido).toBeVisible();
  const titulos: string[] = [];
  const progreso = recorrido.locator('[data-prueba="recorrido-progreso"]');
  await expect(progreso).toHaveText(/^1 de \d+$/);
  const total = Number((await progreso.textContent())?.split(' de ')[1]);
  for (let i = 1; i <= total; i++) {
    await expect(progreso).toHaveText(`${i} de ${total}`);
    titulos.push(await recorrido.locator('.recorrido-cuerpo').innerText());
    if (i < total) await page.keyboard.press('ArrowRight');
  }
  await page.keyboard.press('Escape');
  expect(titulos.join(' ')).toContain('Nuevo vehículo');

  // Otra ventana sin sesión (la sesión de Firebase no vive en cookies).
  const otra = await browser.newPage();
  await entrarComo(otra, admin);
  await menu(otra).getByRole('link', { name: 'Guía técnica' }).click();
  await expect(otra.getByRole('heading', { name: 'Paquetes públicos' })).toBeVisible();
  await otra.close();
});

test('exportar: el menú distingue lo filtrado de todos los registros', async ({ page }) => {
  await entrarComo(page, admin);
  await page.goto('/directorio/');
  await expect(page.getByText(/de 67 registros\./)).toBeVisible();
  await page.locator('summary', { hasText: 'Más acciones' }).click();
  await expect(page.getByRole('button', { name: /filtrados/ })).toHaveCount(0);
  await page.locator('summary', { hasText: 'Más acciones' }).click();
  await page.getByLabel('Buscar por nombre, siglas, tipo, contacto o enlace').fill('ministerio');
  const contador = await page.getByText(/de 67 registros\./).textContent();
  const n = Number(/(\d+) de 67/.exec(contador ?? '')?.[1]);
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThan(67);
  await page.locator('summary', { hasText: 'Más acciones' }).click();
  // El nombre del archivo dice que es una parte.
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: `Exportar ${n} registros filtrados (CSV)` }).click();
  expect((await descarga).suggestedFilename()).toMatch(new RegExp(`^directorio_filtrado_${n}_\\d{4}-\\d{2}-\\d{2}\\.csv$`));
  if (!(await page.getByRole('button', { name: 'Exportar los 67 registros (CSV)' }).isVisible())) {
    await page.locator('summary', { hasText: 'Más acciones' }).click();
  }
  await expect(page.getByRole('button', { name: 'Exportar los 67 registros (CSV)' })).toBeVisible();
});

test('Vehículos: total de la búsqueda y sugerencia de la letra O para un cero', async ({ page }) => {
  await entrarComo(page, opVehiculos);
  await page.goto('/vehiculos/');
  await page.getByLabel('Placa (o su inicio)').fill('0-001BBH');
  await page.getByRole('button', { name: 'Buscar' }).click();
  const sugerencia = page.locator('[data-prueba="sugerencia-placa"]');
  await expect(sugerencia).toContainText('O-001BBH');
  // Nunca se corrige solo: el campo conserva lo escrito hasta que la persona elige la sugerencia.
  await expect(page.getByLabel('Placa (o su inicio)')).toHaveValue('0-001BBH');
  await sugerencia.click();
  const resultados = page.getByRole('region', { name: 'Resultados de la búsqueda' });
  await expect(resultados.getByRole('rowheader', { name: 'O-001BBH', exact: true })).toBeVisible();
  await expect(resultados).toContainText('1 vehículo en la búsqueda.');

  // Por inicio de placa: el total de la búsqueda, no solo los 25 de la página.
  await page.getByLabel('Placa (o su inicio)').fill('O-');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(resultados).toContainText(/vehículos en la búsqueda · página 1 \(25 en esta página\)\./);
});

test('Instituciones vehiculares: crear, editar y eliminar', async ({ page }) => {
  await entrarComo(page, opVehiculos);
  await page.goto('/vehiculos/instituciones/');
  await page.getByRole('button', { name: /Nueva institución/ }).click();
  const dialogo = page.getByRole('dialog');
  await expect(dialogo.getByRole('heading', { name: 'Nueva institución vehicular' })).toBeVisible();
  await dialogo.getByRole('textbox', { name: /^Nombre/ }).first().fill(INSTITUCION);
  await dialogo.getByLabel('Siglas').fill('E2E');
  await dialogo.getByLabel('Sector').fill('Pruebas');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText(`Institución «${INSTITUCION}» creada.`)).toBeVisible();

  await page.getByLabel('Filtrar por nombre, siglas o sector').fill(INSTITUCION);
  await page.getByRole('button', { name: `Editar ${INSTITUCION}` }).click();
  const edicion = page.getByRole('dialog', { name: `Editar ${INSTITUCION}` });
  await edicion.getByLabel('Sector').fill('Pruebas editadas');
  await edicion.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText(`Institución «${INSTITUCION}» actualizada.`)).toBeVisible();
  const guardada = await db.collection('pia_vehiculos_instituciones').where('nombre', '==', INSTITUCION).get();
  expect(guardada.docs[0]?.get('sector')).toBe('Pruebas editadas');

  await page.getByRole('button', { name: `Eliminar ${INSTITUCION}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByText(`Institución «${INSTITUCION}» eliminada.`)).toBeVisible();
  expect((await db.collection('pia_vehiculos_instituciones').where('nombre', '==', INSTITUCION).get()).size).toBe(0);
});

test('Usuarios: agregar un módulo a una cuenta se guarda y cambia su menú', async ({ page, browser }) => {
  await entrarComo(page, admin);
  await page.goto('/usuarios/');
  await page.getByRole('button', { name: `Editar ${opVehiculos}` }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByRole('group', { name: 'Módulos asignados' }).getByRole('checkbox', { name: 'Directorio Acceso al Ejecutivo' }).check();
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText(`Usuario ${opVehiculos} actualizado.`)).toBeVisible();
  const modulos = (await db.collection('pia_users_roles').where('email', '==', opVehiculos).get()).docs[0]?.get('modules') as string[];
  expect([...modulos].sort()).toEqual(['directorio', 'vehiculos']);

  const otra = await browser.newPage();
  await entrarComo(otra, opVehiculos);
  await expect(menu(otra).getByRole('link', { name: 'Directorio', exact: true })).toBeVisible();
  await expect(otra.locator('[data-prueba="tarjeta-directorio"]')).toBeVisible();
  await otra.close();
});

test('Usuarios: todo cambio de rol pide confirmación con su consecuencia y el aviso dice el rol nuevo', async ({ page }) => {
  const rolEnBase = async () => (await db.collection('pia_users_roles').where('email', '==', opRol).get()).docs[0]?.get('role') as string;
  await entrarComo(page, admin);
  await page.goto('/usuarios/');

  // Operador(a) con módulos → administración: se explica el acceso total; cancelar no guarda nada.
  await page.getByRole('button', { name: `Editar ${opRol}` }).click();
  let dialogo = page.getByRole('dialog', { name: /Editar/ });
  await dialogo.getByLabel('Rol').selectOption('admin');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  let pregunta = page.getByRole('dialog', { name: 'Dar la administración' });
  await expect(pregunta).toContainText('acceso total al panel');
  await expect(pregunta).toContainText('bitácora de auditoría');
  await pregunta.getByRole('button', { name: 'Cancelar' }).click();
  await expect(pregunta).toBeHidden();
  expect(await rolEnBase()).toBe('data_operator');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  pregunta = page.getByRole('dialog', { name: 'Dar la administración' });
  await pregunta.getByRole('button', { name: 'Hacer administrador(a)' }).click();
  await expect(page.getByText(`Rol de ${opRol} cambiado a Administrador(a).`)).toBeVisible();
  await expect.poll(rolEnBase).toBe('admin');

  // Administración → operador(a) con módulos elegidos: se listan los módulos que conservará.
  await page.getByRole('button', { name: `Editar ${opRol}` }).click();
  dialogo = page.getByRole('dialog', { name: /Editar/ });
  await dialogo.getByLabel('Rol').selectOption('data_operator');
  await dialogo.getByRole('group', { name: 'Módulos asignados' }).getByRole('checkbox', { name: 'Directorio Acceso al Ejecutivo' }).check();
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  pregunta = page.getByRole('dialog', { name: 'Quitar la administración' });
  await expect(pregunta).toContainText('solo estos módulos: Directorio Acceso al Ejecutivo');
  await expect(pregunta).toContainText('Perderá el acceso a «Usuarios»');
  await pregunta.getByRole('button', { name: 'Cambiar a operador(a)' }).click();
  await expect(page.getByText(`Rol de ${opRol} cambiado a Operador(a) de datos.`)).toBeVisible();
  await expect.poll(rolEnBase).toBe('data_operator');
});
