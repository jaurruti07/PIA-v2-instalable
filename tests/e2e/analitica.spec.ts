// Google Analytics 4 en el sitio público (docs/google-analytics.md), con la compilación de las e2e
// (ID de prueba G-PRUEBAE2E0, package.json → test:e2e). NUNCA se sale a la red de Google: todo host de
// Google se intercepta; gtag.js se sustituye por un doble que procesa dataLayer como el real y, por cada
// `event`, hace un POST a region1.google-analytics.com/g/collect con TODO lo que recibió (así se puede
// buscar la placa en lo que habría salido hacia Google).
//
// Comprueba: nada hacia Google antes de decidir; page_view y eventos tras «Aceptar»; nada tras «Rechazar»
// (ni al recargar); retirar el permiso desde el aviso de privacidad apaga el envío y borra las cookies
// _ga; la placa y los identificadores propios no aparecen en ninguna petición a Google; la CSP lleva
// exactamente los orígenes de Google; el aviso pasa axe.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { fijarVisibilidad } from './apoyo';

const ID = 'G-PRUEBAE2E0';
const ORIGEN = 'http://127.0.0.1:3200';
const GOOGLE = /^https?:\/\/([a-z0-9-]+\.)*(googletagmanager\.com|google-analytics\.com|google\.com|doubleclick\.net|googlesyndication\.com|googleadservices\.com)(:\d+)?\//;
const PLACA = 'O-001BBH';

// La compilación de dist/publico debe llevar el ID de prueba (test:e2e lo hace). Con otra compilación
// (p. ej. la de `npm run emulators`) estas pruebas no aplican.
const portada = fileURLToPath(new URL('../../dist/publico/es/index.html', import.meta.url));
const conAnalitica = existsSync(portada) && readFileSync(portada, 'utf8').includes('https://www.googletagmanager.com');
test.skip(!conAnalitica, 'dist/publico se compiló sin el ID de Google Analytics de prueba (use npm run test:e2e)');

// Recorrido ya visto (no tapa la página); SIN decisión sobre Google Analytics.
const RECORRIDO_VISTO = ['portal', 'directorio', 'canales', 'tableros', 'riesgo', 'vehiculos']
  .map((p) => ({ name: `pia_tour_seen_v1_${p}`, value: '1' }));
test.use({ storageState: { cookies: [], origins: [{ origin: ORIGEN, localStorage: RECORRIDO_VISTO }] } });

const GTAG_FALSO = `(function () {
  var id = new URL(document.currentScript.src).searchParams.get('id');
  var dl = window.dataLayer = window.dataLayer || [];
  var pagina = {};
  function enviar(nombre, params) {
    if (window['ga-disable-' + id]) return;
    var q = new URLSearchParams({ v: '2', tid: id, en: nombre, dl: pagina.page_location || location.href });
    if (pagina.page_referrer) q.set('dr', pagina.page_referrer);
    for (var k in params) q.set('ep.' + k, String(params[k]));
    var todo = JSON.stringify(dl.map(function (a) { return Array.prototype.slice.call(a); }));
    fetch('https://region1.google-analytics.com/g/collect?' + q.toString(), { method: 'POST', mode: 'no-cors', body: todo });
  }
  function procesar(a) {
    if (!a || typeof a.length !== 'number') return;
    if (a[0] === 'set' && a[1] && typeof a[1] === 'object') for (var k in a[1]) pagina[k] = a[1][k];
    if (a[0] === 'event') enviar(a[1], a[2] || {});
  }
  for (var i = 0; i < dl.length; i++) procesar(dl[i]);
  var push = dl.push;
  dl.push = function (a) { procesar(a); return push.apply(dl, arguments); };
})();`;

interface PeticionGoogle { url: string; cuerpo: string }

/** Intercepta TODO host de Google del contexto: nada sale a la red. */
async function interceptarGoogle(context: BrowserContext): Promise<PeticionGoogle[]> {
  const lista: PeticionGoogle[] = [];
  await context.route(GOOGLE, (ruta) => {
    const q = ruta.request();
    lista.push({ url: q.url(), cuerpo: q.postData() ?? '' });
    if (q.url().startsWith('https://www.googletagmanager.com/gtag/js')) {
      return ruta.fulfill({ status: 200, contentType: 'text/javascript', body: GTAG_FALSO });
    }
    return ruta.fulfill({ status: 204, body: '' });
  });
  return lista;
}

const enviados = (lista: PeticionGoogle[]) => lista
  .filter((p) => p.url.startsWith('https://region1.google-analytics.com/g/collect'))
  .map((p) => Object.fromEntries(new URL(p.url).searchParams));

function vigilarCsp(page: Page): string[] {
  const violaciones: string[] = [];
  page.on('console', (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) violaciones.push(m.text()); });
  return violaciones;
}

const aviso = (page: Page) => page.getByRole('region', { name: 'Medición con Google Analytics' });

async function buscar(page: Page, placa: string): Promise<void> {
  const campo = page.getByRole('textbox', { name: 'Número de placa' });
  await campo.fill(placa);
  await campo.press('Enter');
  await expect(page.locator('article.result-card-modern').getByRole('heading', { name: new RegExp(placa) })).toBeVisible();
}

let restaurar: (() => Promise<void>) | null = null;
test.beforeAll(async () => { restaurar = await fijarVisibilidad({ vehiculos: true, canales: true }); });
test.afterAll(async () => { await restaurar?.(); });

test('sin decidir: aparece el aviso y no se pide nada a Google, ni al buscar una placa', async ({ page, context }) => {
  const google = await interceptarGoogle(context);
  await page.goto('/es/vehiculos/');
  await expect(aviso(page)).toBeVisible();
  await expect(aviso(page).getByRole('button', { name: 'Aceptar' })).toBeVisible();
  await expect(aviso(page).getByRole('button', { name: 'Rechazar' })).toBeVisible();
  await buscar(page, PLACA);
  await page.waitForTimeout(1500);
  expect(google).toEqual([]);
  expect((await context.cookies()).filter((c) => c.name.startsWith('_ga'))).toEqual([]);
  expect(await page.evaluate(() => 'dataLayer' in window)).toBe(false);
});

test('«Aceptar»: carga gtag.js con el ID, envía page_view y los eventos sin la placa ni los identificadores', async ({ page, context }) => {
  const google = await interceptarGoogle(context);
  const csp = vigilarCsp(page);
  await page.goto('/es/vehiculos/');
  await aviso(page).getByRole('button', { name: 'Aceptar' }).click();
  await expect(aviso(page)).toBeHidden();

  await expect.poll(() => google.some((p) => p.url === `https://www.googletagmanager.com/gtag/js?id=${ID}`)).toBe(true);
  await expect.poll(() => enviados(google).filter((e) => e.en === 'page_view').map((e) => e.dl))
    .toEqual([`${ORIGEN}/es/vehiculos/`]);

  await buscar(page, PLACA);
  await expect.poll(() => enviados(google).find((e) => e.en === 'buscar_placa'))
    .toMatchObject({ tid: ID, 'ep.resultado': 'encontrada', 'ep.origen': 'texto', dl: `${ORIGEN}/es/vehiculos/` });

  // Cambio de idioma: navegación sin recargar → cambiar_idioma y un page_view nuevo.
  await page.getByRole('combobox', { name: 'Cambiar idioma' }).selectOption('en');
  await expect(page).toHaveURL(/\/en\/vehiculos\//);
  await expect.poll(() => enviados(google).filter((e) => e.en === 'page_view').map((e) => e.dl))
    .toEqual([`${ORIGEN}/es/vehiculos/`, `${ORIGEN}/en/vehiculos/`]);
  expect(enviados(google).find((e) => e.en === 'cambiar_idioma'))
    .toMatchObject({ 'ep.idioma_origen': 'es', 'ep.idioma_destino': 'en' });
  expect(enviados(google).filter((e) => e.en === 'page_view')[1]).toMatchObject({ dr: `${ORIGEN}/es/vehiculos/` });

  // «Reportar» (navegación completa): la decisión se recuerda, sin aviso, y llega el page_view de Canales.
  await page.goto('/es/vehiculos/');
  await buscar(page, PLACA);
  await page.locator('article.result-card-modern .btn-report').click();
  await expect(page).toHaveURL(/\/canales-por-la-integridad\//);
  await expect(aviso(page)).toBeHidden();
  await expect.poll(() => enviados(google).some((e) => e.en === 'page_view' && (e.dl ?? '').includes('canales-por-la-integridad'))).toBe(true);

  // Lo que salió hacia Google: ni la placa (en ninguna forma) ni los identificadores propios.
  const visitante = await page.evaluate(() => JSON.parse(localStorage.getItem('pia_visitante_v1') ?? '""') as string);
  const sesion = await page.evaluate(() => (JSON.parse(sessionStorage.getItem('pia_visitas_sesion_v1') ?? '{}') as { id?: string }).id ?? '');
  expect(visitante).toMatch(/^[A-Za-z0-9_-]{22}$/);
  expect(sesion).toMatch(/^[A-Za-z0-9_-]{22}$/);
  expect(google.length).toBeGreaterThan(3);
  for (const p of google) {
    const todo = decodeURIComponent(`${p.url} ${p.cuerpo}`).toUpperCase();
    expect(todo).not.toContain('001BBH');
    expect(todo).not.toContain(visitante.toUpperCase());
    expect(todo).not.toContain(sesion.toUpperCase());
  }
  // Sin funciones publicitarias.
  expect(google.every((p) => !/doubleclick|googlesyndication|googleadservices/.test(p.url))).toBe(true);
  expect(google.some((p) => p.cuerpo.includes('"allow_google_signals":false'))).toBe(true);
  expect(csp).toEqual([]);
});

test('«Rechazar»: nada hacia Google, tampoco al recargar ni al buscar; la decisión se recuerda', async ({ page, context }) => {
  const google = await interceptarGoogle(context);
  await page.goto('/es/vehiculos/');
  await aviso(page).getByRole('button', { name: 'Rechazar' }).click();
  await expect(aviso(page)).toBeHidden();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Número de placa' })).toBeVisible();
  await expect(aviso(page)).toBeHidden();
  await buscar(page, PLACA);
  await page.goto('/es/canales-por-la-integridad/');
  await page.waitForTimeout(1500);
  expect(google).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('pia_analitica_v1'))).toBe('rechazado');
});

test('retirar el permiso desde el aviso de privacidad: no se envía nada más y se borran las cookies _ga', async ({ page, context }) => {
  const google = await interceptarGoogle(context);
  await page.goto('/es/vehiculos/');
  await aviso(page).getByRole('button', { name: 'Aceptar' }).click();
  await expect.poll(() => enviados(google).some((e) => e.en === 'page_view')).toBe(true);
  // El doble de gtag.js no pone cookies: se simulan las de Google Analytics para ver que se borran.
  await context.addCookies([
    { name: '_ga', value: 'GA1.1.123.456', domain: '127.0.0.1', path: '/' },
    { name: '_ga_PRUEBAE2E0', value: 'GS1.1.1.1.1.1', domain: '127.0.0.1', path: '/' }
  ]);

  await page.getByRole('button', { name: 'Privacidad y registro de visitas' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Privacidad y registro de visitas' });
  await expect(dialogo.getByText('Su decisión: permitido.', { exact: false })).toBeVisible();
  await dialogo.getByRole('button', { name: 'No permitir' }).click();
  await expect(dialogo.getByText('Su decisión: no permitido.', { exact: false })).toBeVisible();
  await expect(dialogo.getByRole('button', { name: 'No permitir' })).toHaveAttribute('aria-pressed', 'true');
  await dialogo.getByRole('button', { name: 'Cerrar' }).first().click();

  const antes = enviados(google).length;
  await buscar(page, PLACA);
  await page.getByRole('combobox', { name: 'Cambiar idioma' }).selectOption('en');
  await expect(page).toHaveURL(/\/en\/vehiculos\//);
  await page.waitForTimeout(1500);
  expect(enviados(google).length).toBe(antes);
  expect((await context.cookies()).filter((c) => c.name.startsWith('_ga'))).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('pia_analitica_v1'))).toBe('rechazado');
});

test('CSP: exactamente los orígenes de Google Analytics en script-src y connect-src', async ({ page }) => {
  await page.goto('/es/');
  const csp = (await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')) ?? '';
  const directiva = (n: string) => new RegExp(`(?:^|; )${n} ([^;]+)`).exec(csp)?.[1]?.trim();
  expect(directiva('connect-src')).toBe(
    "'self' http://127.0.0.1:8085 http://127.0.0.1:9000 https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com");
  expect(directiva('script-src')).toMatch(/^'self' 'wasm-unsafe-eval' https:\/\/www\.googletagmanager\.com( 'sha256-[A-Za-z0-9+/=]+')*$/);
  expect(csp).not.toContain('unsafe-inline');
});

test('el aviso: accesible (axe), no modal, y «Más información» abre el aviso de privacidad', async ({ page, context }) => {
  await interceptarGoogle(context);
  await page.goto('/es/');
  await expect(aviso(page)).toBeVisible();
  const r = await new AxeBuilder({ page }).include('.aviso-analitica')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  // No bloquea: el resto de la página sigue usable con el aviso abierto.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await aviso(page).getByRole('button', { name: 'Más información' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Privacidad y registro de visitas' });
  await expect(dialogo.getByRole('heading', { name: 'Google Analytics (solo si lo acepta)' })).toBeVisible();
  await expect(dialogo.getByText('Aún no ha decidido.', { exact: false })).toBeVisible();
  await dialogo.getByRole('button', { name: 'Permitir Google Analytics' }).click();
  await expect(dialogo.getByText('Su decisión: permitido.', { exact: false })).toBeVisible();
  await dialogo.getByRole('button', { name: 'Cerrar' }).first().click();
  await expect(aviso(page)).toBeHidden();
});

// Ronda 5 (Carlos): la barra no debe tapar la búsqueda de placas ni los botones flotantes, y debe ser
// compacta. Cuatro tamaños: teléfono vertical y girado, tableta y escritorio.
const TAMANOS = [
  { nombre: '390×844', width: 390, height: 844, maxFraccion: 0.25 },
  { nombre: '844×390', width: 844, height: 390, maxFraccion: 0.3 },
  { nombre: '768×1024', width: 768, height: 1024, maxFraccion: 0.25 },
  { nombre: '1366×768', width: 1366, height: 768, maxFraccion: 0.25 }
] as const;

interface Caja { x: number; y: number; width: number; height: number }
/** Caja del elemento cuando deja de moverse (la portada hace aparecer el contenido con una transición). */
async function cajaEstable(o: ReturnType<Page['locator']>): Promise<Caja> {
  let previa = '';
  let caja: Caja | null = null;
  await expect.poll(async () => {
    caja = await o.boundingBox();
    const actual = JSON.stringify(caja);
    const quieta = actual === previa;
    previa = actual;
    return quieta;
  }, { intervals: [150, 150, 250, 250, 500] }).toBe(true);
  return caja!;
}
const seCruzan = (a: Caja, b: Caja) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const CAPTURAS = process.env.PIA_CAPTURAS_GA ?? '';

/** Lo que la barra nunca debe tapar, por página (ronda 5: Carlos en Vehículos, María en la portada). */
const OBJETIVOS: Record<string, (page: Page) => ReturnType<Page['locator']>[]> = {
  '/es/vehiculos/': (page) => [
    page.getByRole('textbox', { name: 'Número de placa' }),
    page.getByRole('button', { name: 'Consultar' }),
    page.locator('.search-actions .btn-icon').first(),
    page.locator('.sample-plate').first()
  ],
  '/es/': (page) => [
    page.getByRole('link', { name: 'Explorar plataformas' }).or(page.getByRole('button', { name: 'Explorar plataformas' })).first(),
    page.getByRole('link', { name: /Presentar denuncia administrativa/ }).or(page.getByRole('button', { name: /Presentar denuncia administrativa/ })).first(),
    page.getByRole('button', { name: /Instalar aplicación PIA/ }).first()
  ]
};

for (const tam of TAMANOS) {
  for (const ruta of Object.keys(OBJETIVOS)) {
    test(`barra de consentimiento ${tam.nombre} en ${ruta}: pegada abajo, compacta, botones en una fila, sin tapar nada`, async ({ page, context }) => {
      await interceptarGoogle(context);
      await page.setViewportSize({ width: tam.width, height: tam.height });
      await page.goto(ruta);
      const barra = page.locator('.aviso-analitica');
      await expect(barra).toBeVisible();
      // Ronda 6: primera pantalla tal como carga, SIN desplazarse. Cada control está entero por encima
      // de la barra o entero por debajo del borde de la ventana; nunca a medias bajo la barra.
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      const inicial = (await barra.boundingBox())!;
      // Los ejemplos de placa son secundarios: en el teléfono girado pueden asomar bajo la barra como
      // bajo el borde de la ventana; se comprueban abajo, al desplazarse.
      for (const o of OBJETIVOS[ruta]!(page).filter((_, i) => !(ruta === '/es/vehiculos/' && i === 3))) {
        const c = await cajaEstable(o);
        const debajo = c.y >= tam.height;
        expect(debajo || !seCruzan(c, inicial),
          `${await o.evaluate((el) => el.outerHTML.slice(0, 80))} queda bajo la barra en la primera pantalla (y ${Math.round(c.y)}–${Math.round(c.y + c.height)}, barra desde ${Math.round(inicial.y)})`).toBe(true);
      }
      if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/barra-${ruta.replace(/\//g, '_')}-${tam.width}x${tam.height}.png` });
      const b = (await barra.boundingBox())!;
      // Pegada al borde inferior, a todo el ancho y de alto acotado.
      expect(Math.round(b.y + b.height)).toBe(tam.height);
      expect(Math.round(b.width)).toBe(tam.width);
      expect(b.height / tam.height).toBeLessThanOrEqual(tam.maxFraccion);
      // «Aceptar» y «Rechazar» en la misma fila.
      const aceptar = (await barra.getByRole('button', { name: 'Aceptar' }).boundingBox())!;
      const rechazar = (await barra.getByRole('button', { name: 'Rechazar' }).boundingBox())!;
      expect(Math.abs(aceptar.y - rechazar.y)).toBeLessThan(2);
      // El cuerpo reserva su alto: todo el contenido puede desplazarse fuera de la barra.
      const reserva = await page.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom));
      expect(Math.abs(reserva - b.height)).toBeLessThanOrEqual(1);

      for (const o of OBJETIVOS[ruta]!(page)) {
        await expect(o).toBeVisible();
        await o.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        const c = await cajaEstable(o);
        const bb = (await barra.boundingBox())!;
        expect(seCruzan(c, bb), `${await o.evaluate((el) => el.outerHTML.slice(0, 80))} cruza la barra`).toBe(false);
        await o.click({ trial: true }); // nada encima: recibe el clic
      }

      // Botón flotante del recorrido: por encima de la barra.
      const boton = page.locator('.recorrido-boton');
      if (await boton.isVisible()) expect(seCruzan((await boton.boundingBox())!, (await barra.boundingBox())!)).toBe(false);

      // Al decidir, la barra y la reserva desaparecen.
      await barra.getByRole('button', { name: 'Rechazar' }).click();
      await expect(barra).toBeHidden();
      expect(await page.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom))).toBe(0);
    });
  }
}

test('ronda 5 (Luis): placas en utm, en la ruta y en la procedencia nunca llegan a Google; page_title nunca vacío', async ({ page, context }) => {
  const google = await interceptarGoogle(context);
  await page.goto('/es/vehiculos/?utm_source=prueba&utm_medium=P-999ZZZ&utm_campaign=C-145BJN');
  await aviso(page).getByRole('button', { name: 'Aceptar' }).click();
  await expect.poll(() => enviados(google).find((e) => e.en === 'page_view')?.dl)
    .toBe(`${ORIGEN}/es/vehiculos/?utm_source=prueba&utm_medium=%28otro%29&utm_campaign=%28otro%29`);
  await buscar(page, PLACA);
  await page.getByRole('combobox', { name: 'Cambiar idioma' }).selectOption('en');
  await expect(page).toHaveURL(/\/en\/vehiculos\//);
  await expect.poll(() => enviados(google).filter((e) => e.en === 'page_view').length).toBe(2);
  // Ruta inexistente con placa: si esa página registra la vista, va como /en/(otro)/.
  await page.goto('/en/vehiculos/C-145BJN/');
  await page.waitForTimeout(1500);
  // Procedencia del propio sitio con placa en la ruta y en un utm.
  await page.goto('/es/', { referer: `${ORIGEN}/en/vehiculos/C-145BJN/?utm_campaign=o0-648bcb` });
  await expect.poll(() => enviados(google).filter((e) => e.en === 'page_view').some((e) => e.dl === `${ORIGEN}/es/`)).toBe(true);

  const vistas = enviados(google).filter((e) => e.en === 'page_view');
  expect(vistas.slice(0, 2).map((v) => v.dl)).toEqual([
    `${ORIGEN}/es/vehiculos/?utm_source=prueba&utm_medium=%28otro%29&utm_campaign=%28otro%29`,
    `${ORIGEN}/en/vehiculos/`
  ]);
  for (const v of vistas.slice(2, -1)) expect(v.dl).toBe(`${ORIGEN}/en/(otro)/`);
  expect(vistas.at(-1)).toMatchObject({ dl: `${ORIGEN}/es/`, dr: `${ORIGEN}/en/(otro)/` });
  expect(vistas[1]?.dr).toBe(`${ORIGEN}/es/vehiculos/?utm_source=prueba&utm_medium=%28otro%29&utm_campaign=%28otro%29`);
  for (const v of vistas) expect(v['ep.page_title'] ?? '').not.toBe('');
  expect(vistas[1]?.['ep.page_title']).toBe('Vehicle Transparency | Active Integrity Portal');
  for (const p of google) {
    let t = `${p.url} ${p.cuerpo}`;
    for (let i = 0; i < 3; i++) { try { t = decodeURIComponent(t); } catch { break; } }
    const limpio = t.toUpperCase().replace(/[^A-Z0-9]/g, '');
    for (const huella of ['999ZZZ', '145BJN', '001BBH', '648BCB']) expect(limpio).not.toContain(huella);
  }
});

test.describe('primera visita: el recorrido guiado espera la decisión sobre Google Analytics', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('mientras la barra está pendiente el recorrido no se abre; tras «Rechazar» se abre solo', async ({ page, context }) => {
    await interceptarGoogle(context);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/es/vehiculos/');
    await expect(aviso(page)).toBeVisible();
    await page.waitForTimeout(2500); // más que la espera del inicio automático (900 ms)
    await expect(page.getByRole('dialog', { name: 'Recorrido guiado del portal' })).toHaveCount(0);
    // Los botones de la barra se pueden pulsar (nada los tapa).
    await aviso(page).getByRole('button', { name: 'Aceptar' }).click({ trial: true });
    await aviso(page).getByRole('button', { name: 'Rechazar' }).click();
    await expect(page.getByRole('dialog', { name: 'Recorrido guiado del portal' })).toBeVisible({ timeout: 5000 });
  });
});
