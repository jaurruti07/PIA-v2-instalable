// Seguridad del sitio público ante datos maliciosos (auditoría OWASP A05 «Inyección», ver
// docs/seguridad/owasp-top10.md).
//
// Los paquetes `published_data/*` son texto opaco para firestore.rules: un operador con permiso de
// publicar (o una cuenta comprometida) puede escribir cualquier contenido. Estas pruebas siembran en
// el emulador cargas de XSS, URLs peligrosas y clases CSS manipuladas, cargan las páginas compiladas
// y comprueban que todo se muestra como texto inerte: ningún script corre, ningún enlace usa
// javascript:/data:/protocolo relativo y ninguna imagen sale de las rutas permitidas.
// Cada paquete se restaura en `afterAll` (fijarPaquete).
import { expect, test, type Page } from '@playwright/test';
import { fijarPaquete, fijarVisibilidad } from './apoyo';

const MARCA = 'XSSPRUEBA';
// Cada carga, si llegara a ejecutarse, deja una marca distinta en window.__piaXss.
const HTML = (n: number) => `${MARCA}<img src=x onerror="window.__piaXss=${n}"><script>window.__piaXss=${n}</script>`;
const URLS_MALAS = [
  'javascript:window.__piaXss=10',
  ' JaVaScRiPt:window.__piaXss=11',
  'java\tscript:window.__piaXss=12',
  'java\u0000script:window.__piaXss=13',
  '\u0001javascript:window.__piaXss=14',
  'data:text/html,<script>window.__piaXss=15</script>',
  'vbscript:msgbox(1)',
  '//evil.example/x',
  '/\\evil.example/x',
  'https:/\\evil.example',
  'https://ok.example/"><img src=x onerror=window.__piaXss=16>',
  'ｊａｖａｓｃｒｉｐｔ:window.__piaXss=17'
];

type Obj = Record<string, unknown>;
const restauradores: (() => Promise<void>)[] = [];

test.beforeAll(async () => {
  restauradores.push(await fijarVisibilidad({ directorio: true, tableros: true, canales: true, riesgo: true, vehiculos: true }));

  restauradores.push(await fijarPaquete('directorio', (previo) => {
    const lista = Array.isArray(previo) ? previo as Obj[] : [];
    const base = lista[0] ?? {};
    return [{
      ...base, id: 99001, nombre_institucion: HTML(1), siglas: HTML(2), sector: 'Ministerios',
      correo: `a@b.gt"><img src=x onerror=window.__piaXss=3>, javascript:alert(1)@x.gt`,
      telefono: 'javascript:window.__piaXss=4', direccion: HTML(5), horario_atencion: HTML(6),
      sitio_web: 'javascript:window.__piaXss=7', enlaces_solicitud: URLS_MALAS, enlaces_oficio: URLS_MALAS
    }, ...lista] as unknown as Obj;
  }));

  restauradores.push(await fijarPaquete('tableros', (previo) => {
    const lista = Array.isArray(previo) ? previo as Obj[] : [];
    const base = lista[0] ?? {};
    return [...URLS_MALAS.map((u, i) => ({
      ...base, id: 99100 + i, nombre_institucion: `${HTML(20)} ${i}`, link_tablero: u, descripcion: HTML(21)
    })), ...lista] as unknown as Obj;
  }));

  restauradores.push(await fijarPaquete('canales', (previo) => {
    const lista = Array.isArray(previo) ? previo as Obj[] : [];
    const base = lista[0] ?? {};
    return [{
      ...base, id: 99200, institucion: HTML(30), correo: 'javascript:alert(1)', telefono: HTML(31),
      formulario: 'javascript:window.__piaXss=32', direccion: HTML(33), otro: 'data:text/html,<script>window.__piaXss=34</script>'
    }, ...lista] as unknown as Obj;
  }));

  restauradores.push(await fijarPaquete('ui_config', (previo) => {
    const p = { ...previo } as Obj;
    const fondos = { ...(p.backgrounds as Obj | undefined) };
    fondos.portal = URLS_MALAS.map((url, i) => ({ id: 900 + i, url, titulo: HTML(40), activo: true, orden: i }));
    const kpis = { ...(p.kpis as Obj | undefined) };
    const kpisCanales = Array.isArray(kpis.canales) ? kpis.canales as Obj[] : [];
    kpis.canales = kpisCanales.map((k) => ({ ...k, titulo: HTML(41), icono: 'fas fa-x" onmouseover="window.__piaXss=42', sufijo: HTML(43) }));
    return {
      ...p, backgrounds: fondos, kpis,
      sectionImages: { portal: { porqueExiste: '/img/x.png" onerror="window.__piaXss=44' } },
      // Claves peligrosas: no deben contaminar Object.prototype.
      ['__proto__' as string]: { contaminado: true }, constructor: { prototype: { contaminado: true } }
    };
  }));

  // Ediciones de textos con HTML: el sitio las descarta (solo texto plano y las etiquetas del catálogo).
  // La marca en texto plano (pie) sí se aplica: prueba que el paquete se leyó.
  restauradores.push(await fijarPaquete('i18n_es_portal', () => ({ textos: { inicio: { 'editables.porque.lead_intro': HTML(50) }, comun: { 'editables.header.pia_name': HTML(51), 'editables.footer.copyright': `${MARCA} pie` } } })));
  restauradores.push(await fijarPaquete('i18n_en', () => ({ textos: { inicio: { 'editables.porque.lead_intro': HTML(52) }, ['__proto__' as string]: { contaminado: HTML(53) } } })));
});

test.afterAll(async () => {
  for (const r of restauradores.reverse()) await r();
});

let dialogos: string[] = [];
let violacionesCsp: string[] = [];
test.beforeEach(async ({ page }) => {
  dialogos = [];
  violacionesCsp = [];
  page.on('dialog', async (d) => { dialogos.push(d.message()); await d.dismiss(); });
  page.on('console', (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) violacionesCsp.push(m.text()); });
});

async function sinEjecucion(page: Page): Promise<void> {
  const r = await page.evaluate(() => {
    const w = window as unknown as { __piaXss?: unknown };
    const enlaces = [...document.querySelectorAll<HTMLAnchorElement>('a[href]')].map((a) => a.getAttribute('href') ?? '');
    const imagenes = [...document.querySelectorAll<HTMLImageElement>('img[src]')].map((i) => i.getAttribute('src') ?? '');
    const atributosOn = [...document.querySelectorAll('*')].flatMap((el) =>
      [...el.attributes].filter((a) => /^on/i.test(a.name)).map((a) => `${el.tagName}[${a.name}]`));
    const clasesRaras = [...document.querySelectorAll('i[class]')].map((i) => i.getAttribute('class') ?? '').filter((c) => /["<>=]/.test(c));
    return {
      xss: w.__piaXss ?? null,
      contaminado: ({} as Obj).contaminado ?? null,
      enlacesMalos: enlaces.filter((h) => /^\s*(javascript|data|vbscript):/i.test(h) || /^\s*\/[/\\]/.test(h) || /evil\.example/.test(h)),
      imagenesMalas: imagenes.filter((s) => !/^(\/|https:|blob:|data:image\/)/.test(s) || /["<>]/.test(s)),
      atributosOn,
      clasesRaras
    };
  });
  expect(r.xss, 'se ejecutó una carga XSS').toBeNull();
  expect(r.contaminado, 'Object.prototype contaminado').toBeNull();
  expect(r.enlacesMalos, 'enlaces peligrosos en el DOM').toEqual([]);
  expect(r.imagenesMalas, 'imágenes fuera de las rutas permitidas').toEqual([]);
  expect(r.atributosOn, 'manejadores de eventos en el DOM').toEqual([]);
  expect(r.clasesRaras, 'clases de íconos manipuladas').toEqual([]);
  expect(dialogos, 'diálogos abiertos por scripts').toEqual([]);
  expect(violacionesCsp, 'violaciones de CSP (algo intentó ejecutarse)').toEqual([]);
}

test('directorio: la institución maliciosa se muestra como texto y sus enlaces se descartan', async ({ page }) => {
  await page.goto('/es/directorio/');
  await page.getByRole('textbox', { name: 'Búsqueda libre' }).fill(MARCA);
  await expect(page.getByText(MARCA).filter({ visible: true }).first()).toBeVisible();
  await sinEjecucion(page);
  // La ficha (diálogo) también.
  const ver = page.locator('#directorio .dir-list-item').first().getByRole('button').first();
  if (await ver.count()) {
    await ver.click();
    await sinEjecucion(page);
  }
});

test('tableros: enlaces javascript:/data:/relativos no se convierten en enlaces', async ({ page }) => {
  await page.goto('/es/gobierno_en_numeros/');
  const institucion = page.getByRole('combobox', { name: 'Institución', exact: true }).first();
  await expect(institucion.locator('option', { hasText: MARCA }).first()).toBeAttached();
  const opciones = await institucion.locator('option').allTextContents();
  expect(opciones.filter((o) => o.startsWith(MARCA)).length).toBeGreaterThanOrEqual(URLS_MALAS.length);
  // Una tarjeta por cada URL maliciosa (cada una con su institución).
  for (const opcion of opciones.filter((o) => o.startsWith(MARCA)).slice(0, URLS_MALAS.length)) {
    await institucion.selectOption({ label: opcion });
    await expect(page.getByText(MARCA).filter({ visible: true }).first()).toBeVisible();
    await sinEjecucion(page);
  }
});

test('canales: correo, formulario y teléfono maliciosos quedan como texto', async ({ page }) => {
  await page.goto('/es/canales-por-la-integridad/');
  await expect(page.getByText(MARCA).filter({ visible: true }).first()).toBeVisible();
  await sinEjecucion(page);
});

test('portada: fondos, imagen de sección, KPI y textos editables maliciosos son inertes', async ({ page }) => {
  await page.goto('/es/');
  await expect(page.getByText(MARCA).filter({ visible: true }).first()).toBeVisible();
  await sinEjecucion(page);
});

// El worker de tesseract se carga desde su URL (workerBlobURL: false), así que NO hereda la CSP de la
// página: tiene la suya en el encabezado HTTP de /vendor/tesseract/** (firebase.json, que el
// servidor de pruebas aplica). Esta prueba confirma que esa CSP estricta deja funcionar el OCR.
test('OCR: el worker de tesseract funciona con su propia CSP (sin violaciones)', async ({ page }) => {
  test.setTimeout(120_000);
  const cspWorker: string[] = [];
  page.on('response', (r) => {
    if (r.url().endsWith('/vendor/tesseract/worker.min.js')) cspWorker.push(r.headers()['content-security-policy'] ?? '');
  });
  await page.goto('/es/vehiculos/');
  // En modo «subir imagen» el escáner abre solo el selector de archivos.
  const [selector] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'Subir imagen de placa' }).first().click()
  ]);
  await selector.setFiles(new URL('./recursos/placa-prueba.png', import.meta.url).pathname);
  await expect(page.getByText(/Placa detectada|Posible placa detectada|No se identificó la placa|Error al analizar imagen/).first())
    .toBeVisible({ timeout: 90_000 });
  await expect(page.getByText('Error al analizar imagen')).toHaveCount(0);
  expect(cspWorker.length, 'el worker se pidió por URL').toBeGreaterThan(0);
  expect(cspWorker[0]).toContain("script-src 'self' 'wasm-unsafe-eval'");
  expect(violacionesCsp, 'violaciones de CSP').toEqual([]);
});
