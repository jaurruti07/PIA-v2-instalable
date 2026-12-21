// Pruebas e2e de «Textos e idiomas» contra los emuladores (reglas reales): permisos por idioma,
// guardar una traducción con apóstrofos, verla en el sitio público SIN cerrar la pestaña (revalidación
// al volver a la pestaña y enlace «Ver en el sitio público» con ?actualizar=1), restaurar, y exportar
// / importar Excel con vista previa. Se restauran pia_textos_i18n y los paquetes i18n_* tocados.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import writeXlsxFile from 'write-excel-file/node';
import { leerExcelTextos } from '../../../packages/datos/src/admin/traducciones-excel';
import { crearCuenta, db, ingresar, limpiar } from './apoyo-admin';
import { paqueteJson, respaldarColecciones, restaurarColecciones } from './apoyo-contenido-sitio';

test.describe.configure({ mode: 'serial' });

// Sitio público de pruebas (servidor estático de playwright.config.ts). Con PIA_E2E_SOLO_ADMIN=1 no
// se arranca: las pruebas que lo necesitan se omiten.
const PUBLICO = 'http://127.0.0.1:3200';
const SIN_PUBLICO = process.env.PIA_E2E_SOLO_ADMIN === '1';
const sufijo = Date.now().toString(36);
const CLAVE_PIE = 'comun:editables.footer.brand_phrase';
const DOC_PIE = 'quc.comun.editables.footer.brand_phrase';

let guia = '';
let portal = '';

test.beforeAll(async () => {
  test.setTimeout(60_000);
  await respaldarColecciones(['pia_textos_i18n'], ['i18n_quc', 'i18n_en', 'i18n_es_portal']);
  guia = await crearCuenta('op-traduccion', 'data_operator', ['multilingual-guide']);
  portal = await crearCuenta('op-textos-portal', 'data_operator', ['portal']);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  await restaurarColecciones();
  await limpiar();
});

async function abrirTextos(page: Page, email: string, idioma: string): Promise<void> {
  await ingresar(page, email);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.getByRole('navigation', { name: 'Secciones del panel' }).getByRole('link', { name: 'Textos e idiomas' }).click();
  await expect(page.getByRole('heading', { name: 'Textos e idiomas', level: 1 })).toBeVisible();
  await page.getByLabel('Idioma', { exact: true }).selectOption(idioma);
  await expect(page.locator('[data-prueba="totales"]')).toBeVisible();
}

test('cada campo y botón de texto tiene su propio nombre accesible (clave e idioma), no el de la sección', async ({ page }) => {
  await abrirTextos(page, portal, 'es');
  const campos = page.locator('.lista-textos').getByRole('textbox');
  const n = Math.min(await campos.count(), 25);
  expect(n).toBeGreaterThan(1);
  const nombres: string[] = [];
  for (let i = 0; i < n; i++) {
    const campo = campos.nth(i);
    const clave = (await campo.locator('xpath=ancestor::li[1]').getAttribute('data-clave')) ?? '';
    await expect(campo).toHaveAccessibleName(new RegExp(`\\(${clave.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, Español\\)$`));
    nombres.push(await campo.evaluate((e) => e.getAttribute('aria-labelledby') ?? ''));
  }
  expect(new Set(nombres).size).toBe(n);
  // Botones de la fila: la acción visible y el texto al que se aplica.
  await page.getByLabel('Buscar texto').fill('footer.copyright');
  const fila = page.locator('[data-clave="comun:editables.footer.copyright"]');
  await fila.getByRole('textbox').fill('x');
  await expect(fila.getByRole('button', { name: 'Guardar: comun:editables.footer.copyright (Español)', exact: true })).toBeVisible();
  await expect(fila.getByRole('button', { name: 'Deshacer: comun:editables.footer.copyright (Español)', exact: true })).toBeVisible();
  await fila.getByRole('button', { name: /^Deshacer/ }).click();
});

test('operador del portal: edita el español de su página y solo lee los demás idiomas', async ({ page }) => {
  await abrirTextos(page, portal, 'es');
  await page.getByLabel('Buscar texto').fill('footer.copyright');
  const campo = page.locator('[data-clave="comun:editables.footer.copyright"]').getByRole('textbox');
  await campo.fill('Hola <b>mundo</b>');
  await expect(page.getByRole('alert').filter({ hasText: /HTML|etiqueta|texto plano/i })).toBeVisible();
  await campo.fill(`© Prueba e2e ${sufijo}`);
  await page.getByRole('button', { name: /^Guardar: / }).click();
  await expect(page.getByText(/Texto guardado\./)).toBeVisible();
  await expect(page.getByText(/sitio público/).first()).toBeVisible();
  const paquete = await paqueteJson<{ textos: Record<string, Record<string, string>> }>('i18n_es_portal');
  expect(paquete.textos.comun?.['editables.footer.copyright']).toBe(`© Prueba e2e ${sufijo}`);
  const doc = (await db.doc('pia_textos_i18n/es.comun.editables.footer.copyright').get()).data();
  expect(doc?.estado).toBe('revisado');
  expect(String(doc?.updated_by)).toContain('pruebas.invalid');

  // K'iche': solo lectura para este operador (las traducciones son del módulo «Guía multilingüe»).
  await page.getByLabel('Idioma', { exact: true }).selectOption('quc');
  await expect(page.getByText(/Su cuenta puede ver estos textos pero no editarlos en este idioma/)).toBeVisible();
  await page.getByLabel('Buscar texto').fill('footer.brand_phrase');
  await expect(page.locator(`[data-clave="${CLAVE_PIE}"]`).getByRole('textbox')).toBeDisabled();

  // Restaurar deja el texto del catálogo.
  await page.getByLabel('Idioma', { exact: true }).selectOption('es');
  await page.getByLabel('Buscar texto').fill('footer.copyright');
  await page.getByRole('button', { name: /^Restaurar: / }).click();
  await expect(page.getByText(/Texto restaurado al del catálogo\./)).toBeVisible();
  await expect.poll(async () => (await paqueteJson<{ textos: Record<string, Record<string, string>> }>('i18n_es_portal')).textos.comun?.['editables.footer.copyright']).toBeUndefined();
});

test('traducción al K\'iche\' visible en el sitio público sin cerrar la pestaña', async ({ page, context }) => {
  test.skip(SIN_PUBLICO, 'Necesita el sitio público (npm run test:e2e).');
  test.setTimeout(60_000);
  const nuevo = `Tzij K'iche' e2e ${sufijo}`;

  // Visitante con el sitio ya abierto (y en caché) antes de la edición.
  const sitio = await context.newPage();
  await sitio.goto(`${PUBLICO}/quc/`);
  const pie = sitio.getByRole('contentinfo');
  await expect(pie).toBeVisible();
  await expect(pie).not.toContainText(nuevo);

  await abrirTextos(page, guia, 'quc');
  await page.getByLabel('Buscar texto').fill('footer.brand_phrase');
  const campo = page.locator(`[data-clave="${CLAVE_PIE}"]`).getByRole('textbox');
  await campo.fill(nuevo);
  await page.getByRole('button', { name: /^Guardar: / }).click();
  await expect(page.getByText(/Texto guardado\./)).toBeVisible();
  // Apóstrofos naturales: se guardan escapados para ICU y se ven tal cual.
  const doc = (await db.doc(`pia_textos_i18n/${DOC_PIE}`).get()).data();
  expect(doc?.valor).toBe(`Tzij K''iche'' e2e ${sufijo}`);
  expect(doc?.estado).toBe('revisado');
  await expect(page.locator(`[data-clave="${CLAVE_PIE}"] [data-prueba="estado"]`)).toHaveText('Revisado');

  // La pestaña del visitante: dentro de los 60 s de frescura sigue la copia; al volver a la pestaña
  // pasado ese tiempo, se revalida y aparece el cambio (sin recargar).
  await sitio.clock.setFixedTime(Date.now() + 61_000);
  await sitio.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(pie).toContainText(nuevo);

  // Restaurar y abrir el enlace del panel: ?actualizar=1 descarta la copia aunque esté fresca.
  await page.getByRole('button', { name: /^Restaurar: / }).click();
  await expect(page.getByText(/Texto restaurado al del catálogo\./)).toBeVisible();
  const enlace = page.locator('[data-prueba="ver-sitio-publico"]');
  const href = await enlace.getAttribute('href');
  expect(href).toMatch(/^http:\/\/127\.0\.0\.1:5050\/quc\/\?actualizar=1$/);
  expect(await enlace.getAttribute('rel')).toContain('noopener');
  const url = new URL(href ?? '');
  await sitio.goto(`${PUBLICO}${url.pathname}${url.search}`);
  await expect(sitio.getByRole('contentinfo')).not.toContainText(nuevo);
  await expect(sitio).toHaveURL(`${PUBLICO}/quc/`);
  await sitio.close();
});

test('aviso de traducción automática: visible y se puede cerrar en maya; nunca en español ni inglés', async ({ page }) => {
  test.skip(SIN_PUBLICO, 'Necesita el sitio público (npm run test:e2e).');
  await page.goto(`${PUBLICO}/kek/`);
  const aviso = page.locator('[data-prueba="aviso-traduccion"]');
  await expect(aviso).toBeVisible();
  await expect(aviso).toHaveAttribute('role', 'note');
  await expect(aviso.locator('[lang="es-GT"]')).toHaveText(/Traducción preliminar automática/);
  await aviso.getByRole('button', { name: /Cerrar aviso/ }).click();
  await expect(aviso).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-prueba="aviso-traduccion"]')).toHaveCount(0);
  // Cerrar en un idioma no lo cierra en otro.
  await page.goto(`${PUBLICO}/mam/`);
  await expect(page.locator('[data-prueba="aviso-traduccion"]')).toBeVisible();
  for (const idioma of ['es', 'en']) {
    await page.goto(`${PUBLICO}/${idioma}/`);
    await expect(page.getByRole('contentinfo')).toBeVisible();
    await expect(page.locator('[data-prueba="aviso-traduccion"]')).toHaveCount(0);
  }
  // El selector dice cuánto está traducido en los idiomas parciales.
  await page.goto(`${PUBLICO}/kek/`);
  await expect(page.locator('.selector-idioma')).toContainText(/\d+ %/);
});

test('Excel: exportar, editar, importar con vista previa (rechazos incluidos) y aplicar', async ({ page }) => {
  test.setTimeout(90_000);
  await abrirTextos(page, guia, 'quc');
  const [descarga] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar Excel (todos los idiomas)' }).click()
  ]);
  expect(descarga.suggestedFilename()).toMatch(/^textos-sitio-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pia-e2e-excel-'));
  const original = path.join(dir, 'original.xlsx');
  await descarga.saveAs(original);

  const hojas = await leerExcelTextos(new Uint8Array(fs.readFileSync(original)));
  expect(hojas[0]?.hoja).toBe('Instrucciones');
  const comun = hojas.find((h) => h.filas[1]?.[0] === 'comun');
  expect(comun).toBeTruthy();
  const cab = (comun?.filas[0] ?? []).map(String);
  const iClave = cab.indexOf('Clave');
  const iQuc = cab.indexOf("K'iche' (quc)");
  expect(iQuc).toBeGreaterThan(3);
  const nuevo = `Ri' tzij {e2e} ${sufijo}`;
  const filas = (comun?.filas ?? []).map((r) => [...r]);
  const fila = (clave: string) => filas.find((r) => r[iClave] === clave);
  fila('editables.footer.brand_phrase')![iQuc] = nuevo;
  fila('editables.footer.copyright')![iQuc] = '=HYPERLINK("https://example.invalid","x")';
  const editado = path.join(dir, 'editado.xlsx');
  await writeXlsxFile([{
    sheet: comun!.hoja,
    data: filas.map((r) => r.map((v) => ({ type: String, value: typeof v === 'string' ? v : v == null ? '' : JSON.stringify(v) })))
  }]).toFile(editado);

  await page.locator('[data-prueba="importar-excel"]').setInputFiles(editado);
  const vista = page.locator('[data-prueba="vista-previa"]');
  await expect(vista.getByRole('heading', { name: 'Vista previa de la importación' })).toBeVisible();
  // Resumen de K'iche' (celdas: nuevos, cambiados, sin cambio, rechazados): 1 nuevo (no había
  // sobrescritura en el panel), 1 rechazado.
  const resumen = vista.getByRole('row', { name: /K'iche'/ }).getByRole('cell');
  await expect(resumen.nth(0)).toHaveText('1');
  await expect(resumen.nth(1)).toHaveText('0');
  await expect(resumen.nth(3)).toHaveText('1');
  await expect(vista.getByText(/1 texto rechazado/)).toBeVisible();
  const [informe] = await Promise.all([
    page.waitForEvent('download'),
    vista.getByRole('button', { name: 'Descargar el informe de errores' }).click()
  ]);
  const csv = fs.readFileSync(await informe.path(), 'utf8');
  expect(csv).toContain('editables.footer.copyright');
  expect(csv).toMatch(/f[óo]rmula/i);
  await expect(vista.getByRole('cell', { name: nuevo })).toBeVisible();

  await vista.getByRole('button', { name: 'Aplicar 1 cambio' }).click();
  await expect(vista.getByRole('heading', { name: 'Importación aplicada' })).toBeVisible();
  await expect(vista.getByText(/1 texto aplicado\./)).toBeVisible();
  const doc = (await db.doc(`pia_textos_i18n/${DOC_PIE}`).get()).data();
  expect(doc?.valor).toBe(`Ri'' tzij '{'e2e'}' ${sufijo}`);
  const paquete = await paqueteJson<{ textos: Record<string, Record<string, string>>; resumen?: Record<string, number> }>('i18n_quc');
  expect(paquete.textos.comun?.['editables.footer.brand_phrase']).toBe(`Ri'' tzij '{'e2e'}' ${sufijo}`);
  expect(paquete.textos.comun?.['editables.footer.copyright']).toBeUndefined();
  expect(paquete.resumen?.total).toBeGreaterThan(0);
  const bitacora = await db.collection('pia_audit_logs').where('user_email', '==', guia).get();
  expect(bitacora.docs.some((d) => String(d.get('action')) === 'IMPORTACIÓN')).toBe(true);
  await vista.getByRole('button', { name: 'Cerrar' }).click();

  // Reimportar el mismo archivo: ya aplicado, no hay cambios nuevos.
  await page.locator('[data-prueba="importar-excel"]').setInputFiles(editado);
  await expect(vista.getByText('No hay cambios que aplicar.')).toBeVisible();
  await vista.getByRole('button', { name: 'Cerrar' }).click();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('cuenta con Canales y Directorio: «Página o parte» y la lista solo traen las partes que edita', async ({ page }) => {
  const cuenta = await crearCuenta('op-textos-canales-directorio', 'data_operator', ['canales', 'directorio']);
  await abrirTextos(page, cuenta, 'es');
  const opciones = (await page.locator('#textos-espacio option').allTextContents()).filter((t) => t !== 'Todas');
  expect(opciones.length).toBeGreaterThan(0);
  for (const ajena of ['Común', 'Vehículos', 'Escáner', 'Exportaciones', 'Tableros', 'Riesgo', 'Portada']) expect(opciones, ajena).not.toContain(ajena);
  for (const propia of opciones) expect(['Canales', 'Directorio']).toContain(propia);
  // Ninguna fila de la lista es de solo lectura.
  await expect(page.locator('[data-prueba="textos-solo-lectura"]')).toHaveCount(0);
  await expect(page.locator('.lista-textos textarea:disabled, .lista-textos input:disabled')).toHaveCount(0);
});
