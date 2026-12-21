// Panel en el teléfono (emulación móvil real: isMobile + táctil, 390 × 844 vertical y 844 × 390
// horizontal). Ninguna pantalla ni pestaña de módulo puede ensanchar la página (sin desplazamiento a lo
// ancho: las tablas pasan a tarjetas); los diálogos caben en la pantalla con sus botones a la vista;
// el foco vuelve a su sitio al cerrar confirmaciones; Atrás con un texto sin guardar pregunta antes.
// Cuentas desechables; lo que se cambia se restaura en afterAll.
//
// Con PIA_E2E_CAPTURAS=<carpeta> guarda una captura de cada pantalla (revisión visual).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { crearCuenta, db, ingresar, limpiar, registrarVehiculo, respaldar } from './apoyo-admin';

// Perfil de teléfono sin el navegador por omisión del dispositivo (el proyecto usa Chrome).
const { defaultBrowserType: _navegador, viewport: _vista, ...TELEFONO } = devices['iPhone 13'];

/** Pantallas del panel (apps/admin/src/lib/rutas.ts). */
const RUTAS = [
  '/', '/vehiculos/', '/vehiculos/instituciones/', '/directorio/', '/canales/', '/tableros/', '/riesgo/', '/metricas/',
  '/paginas/', '/textos/', '/apariencia/', '/guia-multilingue/', '/usuarios/', '/bitacora/', '/visitas/', '/ayuda/',
  '/guia-tecnica/', '/cuenta/contrasena/'
];
const MODULOS = ['canales', 'directorio', 'tableros', 'riesgo', 'vehiculos'];
const PESTANAS = ['textos', 'kpis', 'imagenes'];
const CAPTURAS = process.env.PIA_E2E_CAPTURAS;

let admin = '';
let operador = '';

test.beforeAll(async () => {
  test.setTimeout(90_000);
  await respaldar('published_data/vehiculos_instituciones');
  admin = await crearCuenta('movil-admin', 'admin');
  operador = await crearCuenta('movil-veh', 'data_operator', ['vehiculos']);
  if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  await limpiar();
});

async function entrar(page: Page, email: string) {
  await ingresar(page, email);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
}

/** Espera a que la pantalla termine de cargar (sin «Cargando…» ni esqueletos). */
async function listo(page: Page) {
  await page.waitForLoadState('networkidle');
  await expect(page.locator('main [role="status"]').filter({ hasText: /^Cargando…$/ })).toHaveCount(0);
  await expect(page.locator('.fila-esqueleto')).toHaveCount(0);
}

async function sinDesbordeLateral(page: Page, nombre: string) {
  const ancho = page.viewportSize()?.width ?? 0;
  const medida = await page.evaluate(() => ({
    pagina: document.documentElement.scrollWidth,
    interior: window.innerWidth,
    // Elementos más externos que se salen por la derecha (para el mensaje de error).
    culpables: [...document.querySelectorAll('body *')]
      .filter((e) => {
        const sale = (x: Element | null) => !!x && x.getBoundingClientRect().right > document.documentElement.clientWidth + 1;
        return sale(e) && !sale(e.parentElement);
      })
      .slice(0, 5)
      .map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')} (${Math.round(e.getBoundingClientRect().width)} px)`)
  }));
  expect.soft(medida.pagina, `${nombre}: la página no se desplaza a lo ancho (${medida.culpables.join(', ')})`).toBeLessThanOrEqual(ancho);
  expect.soft(medida.interior, `${nombre}: el navegador no aleja la vista`).toBeLessThanOrEqual(ancho);
}

async function capturar(page: Page, nombre: string) {
  if (!CAPTURAS) return;
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  await page.screenshot({ path: join(CAPTURAS, `${width}x${height}-${nombre}.png`), fullPage: true });
}

/** El elemento está entero dentro de la pantalla visible. */
async function dentroDeLaPantalla(page: Page, elemento: Locator, nombre: string) {
  const vista = page.viewportSize() ?? { width: 0, height: 0 };
  const caja = await elemento.boundingBox();
  expect(caja, `${nombre}: visible`).not.toBeNull();
  if (!caja) return;
  expect(caja.x, `${nombre}: no se sale por la izquierda`).toBeGreaterThanOrEqual(0);
  expect(caja.y, `${nombre}: no se sale por arriba`).toBeGreaterThanOrEqual(0);
  expect(caja.x + caja.width, `${nombre}: no se sale por la derecha`).toBeLessThanOrEqual(vista.width + 0.5);
  expect(caja.y + caja.height, `${nombre}: no se sale por abajo`).toBeLessThanOrEqual(vista.height + 0.5);
}

for (const vista of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  const nombreVista = `${vista.width}×${vista.height}`;
  test.describe(`teléfono ${nombreVista}`, () => {
    test.use({ ...TELEFONO, viewport: vista });

    test('ninguna pantalla del panel se desplaza a lo ancho', async ({ page }) => {
      test.setTimeout(180_000);
      await entrar(page, admin);
      for (const ruta of RUTAS) {
        await page.goto(ruta);
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
        await listo(page);
        await sinDesbordeLateral(page, ruta);
        await capturar(page, ruta === '/' ? 'inicio' : ruta.replace(/^\/|\/$/g, '').replaceAll('/', '-'));
      }
    });

    test('ninguna pestaña de módulo se desplaza a lo ancho y las cuatro pestañas se ven', async ({ page }) => {
      test.setTimeout(180_000);
      await entrar(page, admin);
      for (const modulo of MODULOS) {
        for (const pestana of PESTANAS) {
          await page.goto(`/${modulo}/?pestana=${pestana}`);
          await expect(page.getByRole('tabpanel')).toBeVisible();
          await listo(page);
          await sinDesbordeLateral(page, `/${modulo}/?pestana=${pestana}`);
          await capturar(page, `${modulo}-${pestana}`);
        }
        // Las cuatro pestañas caben (sin desplazamiento oculto de la barra).
        const barra = page.getByRole('tablist', { name: 'Partes de la página' });
        const medida = await barra.evaluate((b) => ({ visible: b.clientWidth, contenido: b.scrollWidth }));
        expect(medida.contenido, `${modulo}: la barra de pestañas no se desplaza`).toBeLessThanOrEqual(medida.visible);
        await barra.scrollIntoViewIfNeeded();
        for (const nombre of ['Registros', 'Textos de la página', 'KPIs', 'Imágenes de fondo']) {
          await dentroDeLaPantalla(page, barra.getByRole('tab', { name: nombre }), `${modulo}: pestaña «${nombre}»`);
        }
      }
    });

    test('los diálogos caben en la pantalla con sus botones a la vista', async ({ page }) => {
      await entrar(page, admin);
      // «Agregar imagen» (formulario con galería).
      await page.goto('/vehiculos/?pestana=imagenes');
      await listo(page);
      await page.getByRole('button', { name: 'Agregar imagen' }).click();
      const dialogo = page.getByRole('dialog', { name: 'Agregar imagen de fondo' });
      await expect(dialogo).toBeVisible();
      await sinDesbordeLateral(page, 'Agregar imagen');
      await dentroDeLaPantalla(page, dialogo.getByRole('heading', { name: 'Agregar imagen de fondo' }), 'Agregar imagen: título');
      await dentroDeLaPantalla(page, dialogo.getByRole('button', { name: 'Guardar' }), 'Agregar imagen: Guardar');
      await dentroDeLaPantalla(page, dialogo.getByRole('button', { name: 'Cancelar' }), 'Agregar imagen: Cancelar');
      await capturar(page, 'dialogo-agregar-imagen');
      await dialogo.getByRole('button', { name: 'Cancelar' }).click();
      await expect(dialogo).toBeHidden();

      // Confirmación («Restaurar predeterminadas»): se cancela, nada cambia.
      await page.getByRole('button', { name: 'Restaurar predeterminadas' }).click();
      const confirmacion = page.getByRole('dialog', { name: 'Restaurar valores predeterminados' });
      await expect(confirmacion).toBeVisible();
      await dentroDeLaPantalla(page, confirmacion.getByRole('button', { name: 'Restaurar' }), 'Confirmación: Restaurar');
      await dentroDeLaPantalla(page, confirmacion.getByRole('button', { name: 'Cancelar' }), 'Confirmación: Cancelar');
      await capturar(page, 'dialogo-confirmar');
      await confirmacion.getByRole('button', { name: 'Cancelar' }).click();
      await expect(confirmacion).toBeHidden();

      // «Nuevo vehículo» (formulario largo con encabezado y pie fijos).
      await page.goto('/vehiculos/');
      await listo(page);
      await page.getByRole('button', { name: 'Nuevo vehículo' }).click();
      const nuevo = page.getByRole('dialog');
      await expect(nuevo).toBeVisible();
      await sinDesbordeLateral(page, 'Nuevo vehículo');
      await dentroDeLaPantalla(page, nuevo.getByRole('button', { name: 'Guardar' }), 'Nuevo vehículo: Guardar');
      await dentroDeLaPantalla(page, nuevo.getByRole('button', { name: 'Cancelar' }), 'Nuevo vehículo: Cancelar');
      await dentroDeLaPantalla(page, nuevo.getByRole('button', { name: 'Cerrar ventana' }), 'Nuevo vehículo: Cerrar ventana');
      await capturar(page, 'dialogo-nuevo-vehiculo');
    });
  });
}

test.describe('teléfono 390×844: foco, avisos y Atrás', () => {
  test.use({ ...TELEFONO, viewport: { width: 390, height: 844 } });

  test('el foco vuelve a su sitio: «Seguir editando», «Descartar cambios» y «Volver al formulario»', async ({ page }) => {
    test.setTimeout(60_000);
    // Moto M ya registrada: registrar la MO del mismo número pregunta «¿Es el mismo vehículo?».
    const numero = `${100 + Math.floor(Math.random() * 900)}Q${String.fromCharCode(65 + Math.floor(Math.random() * 26))}M`;
    const placaM = `M-${numero}`;
    registrarVehiculo(placaM);
    registrarVehiculo(`MO-${numero}`);
    await db.doc(`pia_vehiculos/veh_${placaM}`).set({
      docId: `veh_${placaM}`, fk_institucion_doc_id: '', plate: placaM, plate_type: 'M', department: 'Institución E2E móvil', tipo_inst: '',
      brand: 'E2E', model: '', color: '', year: 0, authorized_use: '', last_update: '', updatedAt: new Date()
    });

    await entrar(page, operador);
    await page.goto('/vehiculos/');
    await listo(page);
    const abrir = page.getByRole('button', { name: 'Nuevo vehículo' });
    await abrir.click();
    const dialogo = page.getByRole('dialog');
    const placa = dialogo.getByRole('textbox', { name: 'Placa', exact: true });
    await placa.click();
    await page.keyboard.type(`MO-${numero}`);

    // Cerrar con la X y «Seguir editando»: el foco vuelve a la placa.
    await dialogo.getByRole('button', { name: 'Cerrar ventana' }).click();
    const pregunta = page.getByRole('dialog', { name: 'Hay cambios sin guardar' });
    await pregunta.getByRole('button', { name: 'Seguir editando' }).click();
    await expect(pregunta).toBeHidden();
    await expect(placa).toBeFocused();

    // «¿Es el mismo vehículo?» → «Volver al formulario»: el formulario no queda en «Guardando…» y el
    // foco vuelve al formulario (nunca al <body>).
    await dialogo.getByLabel('Marca').fill('E2E');
    await dialogo.getByRole('button', { name: 'Guardar' }).click();
    const mismo = page.getByRole('dialog', { name: '¿Es el mismo vehículo?' });
    await expect(mismo).toBeVisible();
    await expect(page.getByText('Guardando…')).toHaveCount(0);
    await mismo.getByRole('button', { name: 'Volver al formulario' }).click();
    await expect(mismo).toBeHidden();
    await expect.poll(() => page.evaluate(() => document.activeElement?.closest('dialog')?.open === true)).toBe(true);
    expect((await db.doc(`pia_vehiculos/veh_MO-${numero}`).get()).exists).toBe(false);

    // Cerrar con la X y «Descartar cambios»: el foco vuelve a «Nuevo vehículo».
    await dialogo.getByRole('button', { name: 'Cerrar ventana' }).click();
    await pregunta.getByRole('button', { name: 'Descartar cambios' }).click();
    await expect(dialogo).toBeHidden();
    await expect(abrir).toBeFocused();
  });

  // Dos formas de llegar y escribir: pestaña tocada + teclado, y enlace directo + texto pegado (sin teclado).
  for (const modo of ['pestaña y teclado', 'enlace directo y texto pegado'] as const) {
    test(`Atrás con un texto sin guardar en «Textos de la página» pregunta antes de salir (${modo})`, async ({ page }) => {
      await entrar(page, admin);
      if (modo === 'pestaña y teclado') {
        await page.goto('/canales/');
        await listo(page);
        await page.getByRole('tab', { name: 'Textos de la página' }).tap();
      } else {
        await page.goto('/canales/?pestana=textos');
      }
      await expect(page).toHaveURL(/pestana=textos/);
      const campo = page.getByRole('tabpanel').getByRole('textbox').first();
      if (modo === 'pestaña y teclado') {
        await campo.tap();
        await page.keyboard.type(' (cambio E2E)');
      } else {
        await campo.fill(`${await campo.inputValue()} (cambio E2E)`);
      }
      await page.goBack();
      const pregunta = page.getByRole('dialog', { name: 'Hay cambios sin guardar' });
      await expect(pregunta).toBeVisible();
      await pregunta.getByRole('button', { name: 'Seguir editando' }).click();
      await expect(page).toHaveURL(/\/canales\/\?pestana=textos$/);
      await expect(campo).toHaveValue(/\(cambio E2E\)/);
      // Descartar: Atrás sale de verdad a la pantalla anterior.
      await page.goBack();
      await page.getByRole('dialog', { name: 'Hay cambios sin guardar' }).getByRole('button', { name: 'Descartar cambios' }).click();
      await expect(page).not.toHaveURL(/\/canales\//);
    });
  }
});
