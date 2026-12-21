// Pruebas e2e de la tanda 1 de correcciones del panel (lo que las pruebas de usuarios rechazaron):
// confirmación anidada y Esc, mecanismo único de cambios sin guardar (menú, historial, recarga,
// cerrar sesión, pestañas), tablas en varios anchos, «Todos los módulos» explícito, foco de los
// diálogos, búsqueda sin tildes, sin conexión, cuenta desactivada con la sesión abierta, aviso de
// inactividad, límite de 12 horas, «Sesión cerrada», nombres de exportación y su bitácora, textos de
// Visibilidad y Usuarios, nombres accesibles, búsqueda de vehículos en el teléfono.
// Cuentas desechables (apoyo-admin.ts); nada se guarda en el directorio (los formularios se
// descartan) y la bitácora de las cuentas se borra en limpiar().
import { expect, test, type Page } from '@playwright/test';
import { crearCuenta, db, ingresar, limpiar } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

let admin = '';
let opDirectorio = '';
let opVehiculos = '';
let opDesactivar = '';

test.beforeAll(async () => {
  test.setTimeout(60_000);
  [admin, opDirectorio, opVehiculos, opDesactivar] = await Promise.all([
    crearCuenta('admin-correcciones', 'admin'),
    crearCuenta('op-dir-correcciones', 'data_operator', ['directorio']),
    crearCuenta('op-veh-correcciones', 'data_operator', ['vehiculos']),
    crearCuenta('op-baja-correcciones', 'data_operator', ['directorio'])
  ]);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  await limpiar();
});

const menu = (page: Page) => page.getByRole('navigation', { name: 'Secciones del panel' });
const confirmacion = (page: Page) => page.getByRole('dialog', { name: 'Hay cambios sin guardar' });

async function entrarComo(page: Page, email: string) {
  await ingresar(page, email);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
}

async function abrirNuevoDirectorio(page: Page) {
  await menu(page).getByRole('link', { name: 'Directorio', exact: true }).click();
  await expect(page.getByText(/de 67 registros\./)).toBeVisible();
  await page.getByRole('button', { name: 'Nuevo registro' }).click();
  const dialogo = page.getByRole('dialog', { name: /Nuevo registro/ });
  await expect(dialogo).toBeVisible();
  return dialogo;
}

test('diálogo con cambios: Esc y «Seguir editando» conservan lo escrito; el foco va al campo', async ({ page }) => {
  await entrarComo(page, opDirectorio);
  const dialogo = await abrirNuevoDirectorio(page);
  const nombre = dialogo.getByLabel('Nombre de la institución');
  // Al abrir, el foco está en el primer campo.
  await expect(nombre).toBeFocused();

  // Guardar vacío: el foco va al primer campo con error (nunca al cuerpo de la página).
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(nombre).toHaveAttribute('aria-invalid', 'true');
  await expect(nombre).toBeFocused();

  await nombre.fill('Institución con cambios');
  // Un Esc: pregunta. Otro Esc cierra SOLO la pregunta; el formulario sigue abierto y con el texto.
  await page.keyboard.press('Escape');
  await expect(confirmacion(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(confirmacion(page)).toBeHidden();
  await expect(dialogo).toBeVisible();
  await expect(nombre).toHaveValue('Institución con cambios');

  // «Seguir editando» también vuelve al formulario intacto.
  await page.keyboard.press('Escape');
  await confirmacion(page).getByRole('button', { name: 'Seguir editando' }).click();
  await expect(dialogo).toBeVisible();
  await expect(nombre).toHaveValue('Institución con cambios');
  await expect(dialogo.locator(':focus')).toHaveCount(1);
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('BODY');

  // Descartar cierra el formulario sin guardar nada.
  await page.keyboard.press('Escape');
  await confirmacion(page).getByRole('button', { name: 'Descartar cambios' }).click();
  await expect(dialogo).toBeHidden();
  expect((await db.collection('pia_directorio_acceso').where('nombre', '==', 'Institución con cambios').get()).size).toBe(0);
});

test('sin conexión: el formulario dice que no se guardó y que lo escrito se conserva', async ({ page, context }) => {
  await entrarComo(page, opDirectorio);
  const dialogo = await abrirNuevoDirectorio(page);
  await dialogo.getByLabel('Nombre de la institución').fill('Institución sin red');
  await dialogo.getByLabel('Siglas').fill('ISR');
  await dialogo.getByLabel('Tipo de dependencia').selectOption('Secretarías');
  await context.setOffline(true);
  try {
    await dialogo.getByRole('button', { name: 'Guardar' }).click();
    await expect(dialogo.getByRole('alert')).toContainText('No hay conexión');
    await expect(dialogo.getByRole('alert')).toContainText('se conserva');
    await expect(dialogo.getByLabel('Nombre de la institución')).toHaveValue('Institución sin red');
  } finally {
    await context.setOffline(false);
  }
  await page.keyboard.press('Escape');
  await confirmacion(page).getByRole('button', { name: 'Descartar cambios' }).click();
  expect((await db.collection('pia_directorio_acceso').where('nombre', '==', 'Institución sin red').get()).size).toBe(0);
});

test('editor en línea: menú, historial, recarga y cerrar sesión preguntan antes de perder cambios', async ({ page }) => {
  await entrarComo(page, admin);
  await menu(page).getByRole('link', { name: 'Textos e idiomas' }).click();
  await expect(page.getByRole('heading', { name: 'Textos e idiomas', level: 1 })).toBeVisible();
  await expect(page.locator('[data-prueba="totales"]')).toBeVisible();
  const campo = page.locator('.lista-textos li').first().locator('input, textarea').first();
  const original = await campo.inputValue();
  await campo.fill(`${original} (cambio)`);

  // Menú: pregunta; «Seguir editando» se queda con el cambio.
  await menu(page).getByRole('link', { name: 'Directorio', exact: true }).click();
  await expect(confirmacion(page)).toBeVisible();
  await confirmacion(page).getByRole('button', { name: 'Seguir editando' }).click();
  await expect(page.getByRole('heading', { name: 'Textos e idiomas', level: 1 })).toBeVisible();
  await expect(campo).toHaveValue(`${original} (cambio)`);

  // Atrás del navegador: pregunta y se queda.
  await page.goBack();
  await expect(confirmacion(page)).toBeVisible();
  await confirmacion(page).getByRole('button', { name: 'Seguir editando' }).click();
  await expect(page.getByRole('heading', { name: 'Textos e idiomas', level: 1 })).toBeVisible();
  await expect(campo).toHaveValue(`${original} (cambio)`);

  // Recargar: el navegador muestra su aviso de salida.
  const aviso = page.waitForEvent('dialog');
  void page.reload().catch(() => undefined);
  const d = await aviso;
  expect(d.type()).toBe('beforeunload');
  await d.dismiss();
  await expect(campo).toHaveValue(`${original} (cambio)`);

  // Cambiar de página de la lista también lo descartaría: el filtro queda fijo mientras haya cambios.
  await expect(page.getByLabel('Buscar texto')).toBeDisabled();

  // Cerrar sesión desde «Mi cuenta»: pregunta.
  await page.locator('summary', { hasText: 'Mi cuenta' }).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(confirmacion(page)).toBeVisible();
  await confirmacion(page).getByRole('button', { name: 'Seguir editando' }).click();
  await expect(campo).toHaveValue(`${original} (cambio)`);

  // Descartar en el menú: navega.
  await menu(page).getByRole('link', { name: 'Directorio', exact: true }).click();
  await confirmacion(page).getByRole('button', { name: 'Descartar cambios' }).click();
  await expect(page.getByText(/de 67 registros\./)).toBeVisible();
});

test('tablas: acciones a la vista sin desplazamiento lateral (1366, 1024) y en tarjetas en el teléfono', async ({ page }) => {
  await entrarComo(page, opDirectorio);
  for (const [ancho, alto] of [[1440, 900], [1366, 768], [1024, 768], [768, 1024], [390, 844]] as const) {
    await page.setViewportSize({ width: ancho, height: alto });
    await page.goto('/directorio/');
    await expect(page.getByText(/de 67 registros\./)).toBeVisible();
    const fila = page.getByRole('row').nth(1);
    const editar = fila.getByRole('button', { name: /^Editar / });
    await editar.scrollIntoViewIfNeeded();
    const caja = await editar.boundingBox();
    expect(caja, `botón Editar a ${ancho}px`).not.toBeNull();
    // El botón entra completo en el ancho de la ventana, sin desplazar la tabla.
    expect(caja!.x + caja!.width, `Editar dentro de la ventana a ${ancho}px`).toBeLessThanOrEqual(ancho);
    expect(caja!.x).toBeGreaterThanOrEqual(0);
    // La página no se desplaza a lo ancho.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    if (ancho <= 390) {
      // Tarjeta: el nombre y las acciones del registro en la misma tarjeta, visibles juntos.
      const nombre = fila.getByRole('rowheader');
      const cajaNombre = await nombre.boundingBox();
      expect(cajaNombre!.width).toBeGreaterThan(200);
    }
  }
});

test('listas del panel: a 1024 px o más todas las columnas caben sin desplazar la tabla a lo ancho', async ({ page }) => {
  test.setTimeout(90_000);
  await entrarComo(page, admin);
  for (const ancho of [1024, 1366, 1440]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    for (const ruta of ['/vehiculos/', '/vehiculos/instituciones/', '/directorio/', '/canales/', '/tableros/', '/riesgo/', '/usuarios/']) {
      await page.goto(ruta);
      const contenedor = page.locator('.tabla-contenedor').first();
      await expect(contenedor.getByRole('row').nth(1)).toBeVisible();
      const sobra = await contenedor.evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(sobra, `${ruta} a ${ancho}px se desplaza ${sobra}px a lo ancho`).toBeLessThanOrEqual(1);
    }
  }
});

test('búsqueda sin tildes ni mayúsculas y con varias palabras (Directorio y Usuarios)', async ({ page }) => {
  await entrarComo(page, admin);
  await page.goto('/directorio/');
  await expect(page.getByText(/de 67 registros\./)).toBeVisible();
  const buscar = page.getByLabel('Buscar por nombre, siglas, tipo, contacto o enlace');
  await buscar.fill('EDUCACION');
  await expect(page.getByRole('row').filter({ hasText: 'Educación' }).first()).toBeVisible();
  await buscar.fill('educación ministerio');
  await expect(page.getByRole('row').filter({ hasText: 'Ministerio de Educación' }).first()).toBeVisible();

  await menu(page).getByRole('link', { name: 'Usuarios', exact: true }).click();
  await page.getByLabel(/Buscar por nombre, correo/).fill('OP-DIR-CORRECCIONES');
  await expect(page.getByRole('row').filter({ hasText: opDirectorio })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: opVehiculos })).toHaveCount(0);
});

test('Usuarios: quitar todos los módulos es un error; «Todos los módulos de datos» pide confirmación con el nombre', async ({ page }) => {
  await entrarComo(page, admin);
  await menu(page).getByRole('link', { name: 'Usuarios', exact: true }).click();
  // La compilación del emulador tiene la función de alta: el botón reemplaza la explicación del respaldo.
  await expect(page.getByRole('button', { name: 'Nuevo usuario' })).toBeVisible();
  await page.getByRole('button', { name: `Editar ${opVehiculos}` }).click();
  const dialogo = page.getByRole('dialog');
  const grupo = dialogo.getByRole('group', { name: 'Módulos asignados' });
  for (const casilla of await grupo.getByRole('checkbox', { checked: true }).all()) await casilla.uncheck();
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo.locator('.error-campo', { hasText: 'Marque al menos un módulo o elija «Todos los módulos».' })).toBeVisible();
  // El estado no cambió en la base.
  expect((await db.collection('pia_users_roles').where('email', '==', opVehiculos).get()).docs[0]?.get('modules')).toEqual(['vehiculos']);

  await grupo.getByRole('radio', { name: 'Todos los módulos de datos' }).check();
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  const pregunta = page.getByRole('dialog', { name: 'Dar todos los módulos' });
  await expect(pregunta).toContainText('E2E op-veh-correcciones');
  await pregunta.getByRole('button', { name: 'Cancelar' }).click();
  await expect(pregunta).toBeHidden();
  expect((await db.collection('pia_users_roles').where('email', '==', opVehiculos).get()).docs[0]?.get('modules')).toEqual(['vehiculos']);
});

test('cuenta desactivada con la sesión abierta: al fallar el permiso se cierra la sesión con el motivo', async ({ page }) => {
  await entrarComo(page, opDesactivar);
  const dialogo = await abrirNuevoDirectorio(page);
  await dialogo.getByLabel('Nombre de la institución').fill('Institución de cuenta dada de baja');
  await dialogo.getByLabel('Siglas').fill('IDB');
  await dialogo.getByLabel('Tipo de dependencia').selectOption('Secretarías');
  const rol = (await db.collection('pia_users_roles').where('email', '==', opDesactivar).get()).docs[0]!;
  await rol.ref.update({ status: 'inactive' });
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('heading', { name: 'Ingresar', level: 2 })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/un administrador desactivó su cuenta o le quitó el acceso al panel/)).toBeVisible();
  expect((await db.collection('pia_directorio_acceso').where('nombre', '==', 'Institución de cuenta dada de baja').get()).size).toBe(0);
});

test('sesión: aviso de inactividad fijo con «Seguir conectado», cierre a los 30 min y «Sesión cerrada»', async ({ page }) => {
  await page.clock.install();
  await entrarComo(page, opDirectorio);
  // 28 min 30 s sin actividad: aparece el aviso y se queda hasta que la persona responde.
  await page.clock.fastForward('28:30');
  const aviso = page.getByRole('dialog', { name: '¿Sigue trabajando?' });
  await expect(aviso).toBeVisible();
  await page.clock.fastForward('00:30');
  await expect(aviso).toBeVisible();
  await aviso.getByRole('button', { name: 'Seguir conectado' }).click();
  await expect(aviso).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();

  // Sin responder: a los 30 minutos se cierra con el motivo.
  await page.clock.fastForward('30:30');
  await expect(page.getByText('Su sesión se cerró después de 30 minutos sin actividad.')).toBeVisible();

  // Cerrar sesión a mano: el ingreso lo dice.
  await entrarComo(page, opDirectorio);
  await page.locator('summary', { hasText: 'Mi cuenta' }).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.getByText('Sesión cerrada. Para volver a entrar escriba su correo y contraseña.')).toBeVisible();
});

test('sesión: a las 12 horas se vuelve a pedir la contraseña aunque haya actividad', async ({ page }) => {
  await page.clock.install();
  await entrarComo(page, opDirectorio);
  // Actividad cada 20 minutos durante 12 horas (no llega a la inactividad).
  for (let i = 0; i < 36; i++) {
    await page.clock.fastForward('20:00');
    await page.mouse.move(10 + (i % 5), 10);
    await page.keyboard.press('Shift');
  }
  await page.clock.fastForward('01:00');
  await expect(page.getByText(/pasaron 12 horas desde que ingresó/)).toBeVisible();
});

test('exportaciones: nombre según el menú y la fecha; «Exportar todo» lista su contenido y queda en la bitácora', async ({ page }) => {
  await entrarComo(page, admin);
  await page.goto('/directorio/');
  await expect(page.getByText(/de 67 registros\./)).toBeVisible();
  await page.locator('summary', { hasText: 'Más acciones' }).click();
  const csv = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar los 67 registros (CSV)' }).click();
  expect((await csv).suggestedFilename()).toMatch(/^directorio_\d{4}-\d{2}-\d{2}\.csv$/);

  await menu(page).getByRole('link', { name: 'Inicio', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.locator('summary', { hasText: 'Más acciones' }).click();
  await page.getByRole('button', { name: 'Exportar todo (.json)' }).click();
  const pregunta = page.getByRole('dialog', { name: 'Exportar todo' });
  await expect(pregunta).toContainText('Directorio');
  await expect(pregunta).toContainText('cuentas del panel');
  await expect(pregunta).toContainText('bitácora');
  const json = page.waitForEvent('download');
  await pregunta.getByRole('button', { name: 'Descargar' }).click();
  expect((await json).suggestedFilename()).toMatch(/^pia_respaldo_completo_\d{4}-\d{2}-\d{2}\.json$/);

  await expect.poll(async () => {
    const logs = await db.collection('pia_audit_logs').where('user_email', '==', admin).get();
    return logs.docs.map((d) => `${String(d.get('action'))}|${String(d.get('target'))}`);
  }, { timeout: 15_000 }).toContain('EXPORTACIÓN|Exportar todo (respaldo JSON)');
});

test('Visibilidad dice que una página oculta lleva a la portada; botones con nombre que empieza por su texto', async ({ page }) => {
  await entrarComo(page, admin);
  await menu(page).getByRole('link', { name: 'Visibilidad de páginas' }).click();
  await expect(page.getByText(/quien abra su dirección es llevado a la portada/)).toBeVisible();

  // WCAG 2.5.3: el nombre accesible de «Editar» empieza por el texto visible.
  await page.goto('/directorio/');
  await expect(page.getByText(/de 67 registros\./)).toBeVisible();
  const editar = page.getByRole('row').nth(1).getByRole('button', { name: /^Editar / });
  // Texto visible (sin la parte solo para lectores de pantalla) y sin aria-label que lo reemplace.
  const visible = await editar.evaluate((el) => Array.from(el.childNodes)
    .filter((n) => !(n instanceof Element && n.classList.contains('solo-lectores')))
    .map((n) => n.textContent ?? '').join('').trim());
  expect(visible).toBe('Editar');
  expect(await editar.getAttribute('aria-label')).toBeNull();
});

test('teléfono: el título no se corta y «Buscar» lleva a los resultados', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await entrarComo(page, opVehiculos);
  await page.goto('/vehiculos/instituciones/');
  const titulo = page.locator('.barra-titulo');
  await expect(titulo).toContainText('Instituciones');
  // Ni el título ni las migas se cortan con «…»: el texto completo cabe (se parte en líneas).
  expect(await titulo.evaluate((el) => [el, ...Array.from(el.querySelectorAll('*'))]
    .every((n) => n.scrollWidth <= n.clientWidth + 1 && getComputedStyle(n).textOverflow !== 'ellipsis'))).toBe(true);

  await page.goto('/vehiculos/');
  await page.getByLabel('Placa (o su inicio)').fill('O-');
  await page.getByRole('button', { name: 'Buscar' }).click();
  const resultados = page.getByRole('region', { name: 'Resultados de la búsqueda' });
  await expect(resultados).toBeFocused();
  await expect(resultados).toBeInViewport();

  // Inicio de un operador sin bitácora: no promete actividad que no puede ver.
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Actividad reciente' })).toHaveCount(0);
});
