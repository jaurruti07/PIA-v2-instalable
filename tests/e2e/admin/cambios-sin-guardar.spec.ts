// Cambios sin guardar y el botón Atrás del navegador (CambiosPendientes.tsx): mientras algo está sin
// guardar, Atrás pregunta SIEMPRE, llegue como llegue la persona a la pantalla, y «Seguir editando»
// conserva lo escrito; un segundo Atrás vuelve a preguntar y «Descartar cambios» sale de verdad.
//
// 1. El recorrido exacto que falló en la prueba con usuarios (teléfono, cuenta solo de Vehículos).
// 2. La secuencia que dejaba una entrada vieja de la misma pantalla en el historial (escribir y borrar,
//    cambiar de pestaña con router.replace, volver, escribir, Atrás → Descartar se quedaba en la misma
//    pantalla y el siguiente Atrás salía sin preguntar).
// 3. Matriz: formas de llegar (desde Inicio recién ingresado, enlace directo, después de descartar) ×
//    pantallas con edición en línea (Textos, textos en pestaña, Diccionario, estado del ciclo de Riesgo,
//    imagen de sección del Portal, formulario en diálogo), más Excel importado pendiente y el botón Adelante.
//
// No guarda nada: todo se descarta. Cuentas desechables (limpiar()).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import writeXlsxFile from 'write-excel-file/node';
import { leerExcelTextos } from '../../../packages/datos/src/admin/traducciones-excel';
import { crearCuenta, ingresar, limpiar } from './apoyo-admin';

const { defaultBrowserType: _navegador, viewport: _vista, ...TELEFONO } = devices['iPhone 13'];

let admin = '';
let soloVehiculos = '';

test.beforeAll(async () => {
  test.setTimeout(60_000);
  admin = await crearCuenta('cambios-admin', 'admin');
  soloVehiculos = await crearCuenta('cambios-veh', 'data_operator', ['vehiculos']);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  await limpiar();
});

const pregunta = (page: Page) => page.getByRole('dialog', { name: 'Hay cambios sin guardar' });

async function entrar(page: Page, email: string) {
  await ingresar(page, email);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
}

/**
 * Con algo sin guardar en la pantalla actual: Atrás pregunta, «Seguir editando» deja todo igual,
 * un segundo Atrás vuelve a preguntar y «Descartar cambios» sale de la pantalla. En un diálogo,
 * «Descartar cambios» solo cierra el diálogo; el Atrás siguiente sale sin preguntar.
 */
async function atrasProtegido(page: Page, comprobar: () => Promise<void>, enDialogo = false) {
  const url = page.url();
  await page.goBack();
  await expect(pregunta(page)).toBeVisible();
  await pregunta(page).getByRole('button', { name: 'Seguir editando' }).click();
  await expect(pregunta(page)).toBeHidden();
  expect(page.url()).toBe(url);
  await comprobar();

  await page.goBack();
  await expect(pregunta(page)).toBeVisible();
  await pregunta(page).getByRole('button', { name: 'Descartar cambios' }).click();
  if (enDialogo) {
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(page.url()).toBe(url);
    await page.goBack();
  }
  await expect.poll(() => page.url()).not.toBe(url);
  await expect(pregunta(page)).toBeHidden();
  // Ya sin cambios: nada queda preguntando ni «autorizado» de más.
  await page.waitForTimeout(300);
  await expect(pregunta(page)).toBeHidden();
}

test.describe('en el teléfono', () => {
  test.use({ ...TELEFONO });

  test('recorrido de la prueba: Inicio → «Abrir» Vehículos → «Textos de la página» → «QQ» → Atrás', async ({ page }) => {
    await entrar(page, soloVehiculos);
    await page.getByRole('link', { name: /^Abrir / }).first().tap();
    await expect(page).toHaveURL(/\/vehiculos\/$/);
    await page.getByRole('tab', { name: 'Textos de la página' }).tap();
    const insignia = page.locator('#t-vehiculos-heroe_insignia');
    await insignia.tap();
    await page.keyboard.press('End');
    await page.keyboard.type('QQ');
    await expect(insignia).toHaveValue(/QQ$/);
    await atrasProtegido(page, async () => {
      await expect(page).toHaveURL(/\/vehiculos\/\?pestana=textos$/);
      await expect(insignia).toHaveValue(/QQ$/);
    });
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  });

  test('una entrada vieja de la misma pantalla no deja salir sin preguntar', async ({ page }) => {
    await entrar(page, soloVehiculos);
    await page.goto('/vehiculos/?pestana=textos');
    const insignia = page.locator('#t-vehiculos-heroe_insignia');
    const original = await insignia.inputValue();
    // Escribir y borrar (vuelve a quedar limpio), cambiar de pestaña y volver.
    await insignia.fill(`${original}X`);
    await insignia.fill(original);
    await page.getByRole('tab', { name: 'KPIs' }).tap();
    await page.getByRole('tab', { name: 'Textos de la página' }).tap();
    await insignia.fill(`${original}QQ`);
    await atrasProtegido(page, async () => { await expect(insignia).toHaveValue(`${original}QQ`); });
    await expect(page).not.toHaveURL(/\/vehiculos\//);

    // Volver a la pantalla y escribir otra vez: Atrás vuelve a preguntar.
    await page.goto('/vehiculos/?pestana=textos');
    await insignia.fill(`${original}RR`);
    await atrasProtegido(page, async () => { await expect(insignia).toHaveValue(`${original}RR`); });
  });
});

/** Una pantalla con edición en línea: cómo llegar desde Inicio, dejarla «sucia» y comprobar lo escrito. */
interface Pantalla {
  nombre: string;
  ruta: string;
  /** Desde la pantalla ya cargada, llega al editor (pestaña o diálogo). */
  preparar?: (page: Page) => Promise<void>;
  /** El editor es un diálogo: Atrás lo cierra sin salir de la pantalla. */
  dialogo?: boolean;
  ensuciar: (page: Page) => Promise<() => Promise<void>>;
}

async function escribir(campo: Locator, extra: string): Promise<() => Promise<void>> {
  await expect(campo).toBeVisible();
  const valor = `${await campo.inputValue()}${extra}`;
  await campo.fill(valor);
  return async () => { await expect(campo).toHaveValue(valor); };
}

const PANTALLAS: Pantalla[] = [
  {
    nombre: 'Textos e idiomas',
    ruta: '/textos/',
    ensuciar: async (page) => {
      await expect(page.locator('[data-prueba="totales"]')).toBeVisible();
      return escribir(page.locator('main [data-clave] textarea').first(), ' (E2E)');
    }
  },
  {
    nombre: 'textos en la pestaña de un módulo',
    ruta: '/vehiculos/',
    preparar: (page) => page.getByRole('tab', { name: 'Textos de la página' }).click(),
    ensuciar: (page) => escribir(page.locator('#t-vehiculos-heroe_insignia'), 'QQ')
  },
  {
    nombre: 'Diccionario de la guía multilingüe',
    ruta: '/guia-multilingue/',
    ensuciar: (page) => escribir(page.locator('#dic-termino'), 'Término E2E')
  },
  {
    nombre: 'estado del ciclo de Riesgo',
    ruta: '/riesgo/',
    ensuciar: async (page) => {
      const sel = page.getByLabel('Estado de recolección del ciclo');
      await expect(sel).toBeVisible();
      const actual = await sel.inputValue();
      const otra = await sel.locator('option').evaluateAll((os, a) => os.map((o) => (o as HTMLOptionElement).value).find((v) => v !== a) ?? '', actual);
      await sel.selectOption(otra);
      return async () => { await expect(sel).toHaveValue(otra); };
    }
  },
  {
    // «KPIs e imágenes» → Portal Principal: imagen de la sección «¿Por qué existe?» elegida sin guardar.
    nombre: 'imagen de sección elegida',
    ruta: '/apariencia/',
    preparar: async (page) => {
      await page.locator('#ui-modulo').selectOption('portal');
    },
    ensuciar: async (page) => {
      const opcion = page.locator('.galeria-imagenes input[type="radio"]:not(:checked)').first();
      await expect(opcion).toBeAttached();
      const valor = await opcion.getAttribute('value');
      await opcion.dispatchEvent('click');
      const elegida = page.locator(`.galeria-imagenes input[type="radio"][value="${valor}"]`).first();
      await expect(elegida).toBeChecked();
      return async () => { await expect(elegida).toBeChecked(); };
    }
  },
  {
    nombre: 'formulario en diálogo (Nuevo registro de Directorio)',
    dialogo: true,
    ruta: '/directorio/',
    preparar: (page) => page.getByRole('button', { name: 'Nuevo registro' }).click(),
    ensuciar: (page) => escribir(page.getByRole('dialog').getByRole('textbox').first(), 'Institución E2E')
  }
];

/** Formas de llegar a la pantalla (ya con la sesión iniciada en Inicio). */
const LLEGADAS = {
  'desde Inicio recién ingresado': async (page: Page, p: Pantalla) => {
    await page.locator(`a[href="${p.ruta}"]`).first().click();
    await expect(page).toHaveURL(new RegExp(`${p.ruta}$`));
    await p.preparar?.(page);
  },
  'con enlace directo': async (page: Page, p: Pantalla) => {
    await page.goto(p.ruta);
    await p.preparar?.(page);
  },
  'después de descartar una vez': async (page: Page, p: Pantalla) => {
    await page.locator(`a[href="${p.ruta}"]`).first().click();
    await p.preparar?.(page);
    await p.ensuciar(page);
    await page.goBack();
    await pregunta(page).getByRole('button', { name: 'Descartar cambios' }).click();
    // En un diálogo, descartar solo lo cierra: un Atrás más sale de la pantalla.
    if (p.dialogo) {
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await page.goBack();
    }
    await expect(page).toHaveURL(/\/$/);
    await page.locator(`a[href="${p.ruta}"]`).first().click();
    await expect(page).toHaveURL(new RegExp(`${p.ruta}$`));
    await p.preparar?.(page);
  }
} as const;

// Escribir y borrar con teclas reales (no fill) deja el campo como estaba: no hay cambios y Atrás sale
// sin preguntar. Los casos exactos de la prueba con usuarios (ronda 4).
for (const [ancho, alto, teclas, tactil] of [[844, 390, 'ab', true], [1366, 768, 'ab', false], [390, 844, 'q', true]] as const) {
  test.describe(`escribir y borrar a ${ancho}×${alto}`, () => {
    if (tactil) test.use({ ...TELEFONO, viewport: { width: ancho, height: alto } });
    else test.use({ viewport: { width: ancho, height: alto } });

    test(`«${teclas}» y ${teclas.length} retrocesos en la insignia de Vehículos: Atrás no pregunta`, async ({ page }) => {
      await entrar(page, soloVehiculos);
      await page.getByRole('link', { name: /^Abrir / }).first().click();
      await expect(page).toHaveURL(/\/vehiculos\/$/);
      await page.getByRole('tab', { name: 'Textos de la página' }).click();
      const insignia = page.locator('#t-vehiculos-heroe_insignia');
      const original = await insignia.inputValue();
      if (tactil) await insignia.tap();
      else await insignia.click();
      await page.keyboard.type(teclas);
      await expect(page.locator('.insignia.ambar')).toHaveCount(1);
      for (const _tecla of teclas) await page.keyboard.press('Backspace');
      await expect(insignia).toHaveValue(original);
      await expect(page.locator('.insignia.ambar')).toHaveCount(0);
      await page.goBack();
      await expect(page).not.toHaveURL(/\/vehiculos\//);
      await page.waitForTimeout(300);
      await expect(pregunta(page)).toHaveCount(0);
    });
  });
}

test.describe('matriz: forma de llegar × pantalla', () => {
  for (const p of PANTALLAS) {
    for (const [llegada, llegar] of Object.entries(LLEGADAS)) {
      test(`${p.nombre}, ${llegada}`, async ({ page }) => {
        await entrar(page, admin);
        await llegar(page, p);
        const comprobar = await p.ensuciar(page);
        await atrasProtegido(page, comprobar, p.dialogo);
      });
    }
  }

  test('«Nuevo registro» desde la tarjeta de Inicio (?nuevo=1)', async ({ page }) => {
    await entrar(page, admin);
    await page.locator('a[href="/directorio/?nuevo=1"]').first().click();
    const comprobar = await escribir(page.getByRole('dialog').getByRole('textbox').first(), 'Institución E2E');
    await atrasProtegido(page, comprobar, true);
  });

  test('Atrás con un diálogo abierto y sin tocar solo lo cierra', async ({ page }) => {
    await entrar(page, admin);
    await page.locator('a[href="/directorio/"]').first().click();
    await expect(page).toHaveURL(/\/directorio\/$/);
    await page.getByRole('button', { name: 'Nuevo registro' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(pregunta(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/directorio\/$/);
    // Ya cerrado, Atrás sale de la pantalla.
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
  });

  test('Adelante con cambios sin guardar no sale de la pantalla', async ({ page }) => {
    await entrar(page, admin);
    await page.locator('a[href="/vehiculos/"]').first().click();
    await page.getByRole('tab', { name: 'Textos de la página' }).click();
    await page.locator('a[href="/textos/"]').first().click();
    await expect(page).toHaveURL(/\/textos\/$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/vehiculos\/\?pestana=textos$/);
    const comprobar = await escribir(page.locator('#t-vehiculos-heroe_insignia'), 'QQ');
    await page.goForward();
    await page.waitForTimeout(300);
    if (await pregunta(page).isVisible()) await pregunta(page).getByRole('button', { name: 'Seguir editando' }).click();
    await expect(page).toHaveURL(/\/vehiculos\/\?pestana=textos$/);
    await comprobar();
    await atrasProtegido(page, comprobar);
  });

  test('Excel de textos importado y sin aplicar', async ({ page }) => {
    test.setTimeout(90_000);
    await entrar(page, admin);
    await page.locator('a[href="/textos/"]').first().click();
    await page.getByLabel('Idioma', { exact: true }).selectOption('quc');
    await expect(page.locator('[data-prueba="totales"]')).toBeVisible();
    const [descarga] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Exportar Excel (todos los idiomas)' }).click()
    ]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pia-e2e-cambios-'));
    const original = path.join(dir, 'original.xlsx');
    await descarga.saveAs(original);
    const hojas = await leerExcelTextos(new Uint8Array(fs.readFileSync(original)));
    const comun = hojas.find((h) => h.filas[1]?.[0] === 'comun');
    const cab = (comun?.filas[0] ?? []).map(String);
    const filas = (comun?.filas ?? []).map((r) => [...r]);
    const fila = filas.find((r) => r[cab.indexOf('Clave')] === 'editables.footer.brand_phrase');
    fila![cab.indexOf("K'iche' (quc)")] = `Tzij E2E ${Date.now()}`;
    const editado = path.join(dir, 'editado.xlsx');
    await writeXlsxFile([{
      sheet: comun!.hoja,
      data: filas.map((r) => r.map((v) => ({ type: String, value: typeof v === 'string' ? v : v == null ? '' : JSON.stringify(v) })))
    }]).toFile(editado);
    await page.locator('[data-prueba="importar-excel"]').setInputFiles(editado);
    const vista = page.locator('[data-prueba="vista-previa"]');
    await expect(vista.getByRole('button', { name: 'Aplicar 1 cambio' })).toBeVisible();
    // La vista previa es un diálogo: Atrás pregunta y «Descartar» la cierra sin salir de la pantalla.
    await atrasProtegido(page, async () => { await expect(vista.getByRole('button', { name: 'Aplicar 1 cambio' })).toBeVisible(); }, true);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
