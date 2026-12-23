// Recorrido guiado y aplicación instalable (PWA) del sitio público, portados del sitio de la CNC
// (commits 7a2d6a8 y 94fd931 de origin/main).
import { expect, test, type Page } from '@playwright/test';
import { fijarVisibilidad } from './apoyo';
import { LOTES, origenPublico } from './lotes';
import { revisarSeguimiento } from './seguimiento-recorrido';

const ORIGEN = origenPublico(LOTES.analitica);

let violacionesCsp: string[] = [];

test.beforeEach(({ page }) => {
  violacionesCsp = [];
  page.on('console', (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) violacionesCsp.push(m.text()); });
});

test.afterEach(() => {
  expect(violacionesCsp, 'violaciones de CSP en consola').toEqual([]);
});

const recorrido = (page: Page) => page.getByRole('dialog', { name: 'Recorrido guiado del portal' });

test.describe('recorrido guiado (primera visita)', () => {
  // Almacenamiento vacío: el recorrido aún no se vio en ninguna página (Google Analytics ya rechazado:
  // su aviso se prueba en analitica.spec.ts).
  test.use({ storageState: { cookies: [], origins: [{ origin: ORIGEN, localStorage: [{ name: 'pia_analitica_v1', value: 'rechazado' }] }] } });

  test('se abre solo, avanza con botones y flechas, Esc lo cierra y se recuerda', async ({ page }) => {
    await page.goto('/es/');
    const dialogo = recorrido(page);
    await expect(dialogo).toBeVisible();
    await expect(dialogo.getByText(/Paso 1 de \d+/)).toBeVisible();
    await expect(dialogo.getByRole('heading', { name: 'Menú de navegación' })).toBeVisible();
    // Se marca como visto al abrirse solo: recargar o cambiar de página sin cerrarlo no lo repite.
    expect(await page.evaluate(() => localStorage.getItem('pia_tour_seen_v1_portal'))).toBe('1');
    // El foco queda en el botón principal, dentro del diálogo.
    await expect(dialogo.getByRole('button', { name: 'Siguiente' })).toBeFocused();
    await dialogo.getByRole('button', { name: 'Siguiente' }).click();
    await expect(dialogo.getByRole('heading', { name: 'Acciones principales' })).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(dialogo.getByRole('heading', { name: 'Ecosistema en cifras' })).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(dialogo.getByRole('heading', { name: 'Acciones principales' })).toBeVisible();
    await expect(dialogo.getByRole('button', { name: 'Anterior' })).toBeVisible();
    // Sin asistente Lupita: ningún paso lo menciona.
    await expect(dialogo.getByText('Asistente virtual')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialogo).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('pia_tour_seen_v1_portal'))).toBe('1');

    // Ya visto: no se abre solo; el botón flotante lo abre y, al salir, el foco vuelve al botón.
    await page.reload();
    await page.waitForTimeout(1500);
    await expect(dialogo).toBeHidden();
    const boton = page.getByRole('button', { name: 'Iniciar recorrido guiado' });
    await boton.click();
    await expect(dialogo).toBeVisible();
    await dialogo.getByRole('button', { name: 'Salir del recorrido' }).click();
    await expect(dialogo).toBeHidden();
    await expect(boton).toBeFocused();
  });

  test('cada página tiene sus pasos; Finalizar cierra en el último', async ({ page }) => {
    const restaurar = await fijarVisibilidad({ vehiculos: true });
    try {
      await page.goto('/es/vehiculos/');
      const dialogo = recorrido(page);
      await expect(dialogo).toBeVisible();
      await expect(dialogo.getByRole('heading', { name: 'Consulta por número de placa' })).toBeVisible();
      const total = Number((await dialogo.getByText(/Paso 1 de \d+/).textContent())?.match(/de (\d+)/)?.[1]);
      expect(total).toBeGreaterThanOrEqual(3);
      for (let i = 1; i < total; i++) await dialogo.getByRole('button', { name: 'Siguiente' }).click();
      await dialogo.getByRole('button', { name: 'Finalizar' }).click();
      await expect(dialogo).toBeHidden();
      expect(await page.evaluate(() => localStorage.getItem('pia_tour_seen_v1_vehiculos'))).toBe('1');
      // Otra página sigue sin verse: se abre allí.
      await page.goto('/en/directorio/');
      await expect(page.getByRole('dialog', { name: 'Guided tour of the portal' })).toBeVisible();
      await expect(page.getByRole('dialog', { name: 'Guided tour of the portal' }).getByRole('button', { name: 'Next' })).toBeVisible();
    } finally {
      await restaurar();
    }
  });
});

// El recuadro sigue al elemento del paso al desplazarse (rueda y teclado, en los dos sentidos) y al
// cambiar el tamaño de la ventana, también con el navegador a 200 % y con zoom de pellizco. Antes se
// recortaba a la ventana y quedaba «pegado» arriba al desplazarse.
for (const v of [
  { nombre: '1366', viewport: { width: 1366, height: 768 }, escala: 1, pellizco: 1 },
  { nombre: '390', viewport: { width: 390, height: 844 }, escala: 3, pellizco: 1 },
  { nombre: 'zoom 200 %', viewport: { width: 760, height: 640 }, escala: 2, pellizco: 1 },
  { nombre: 'pellizco 150 %', viewport: { width: 1366, height: 768 }, escala: 1, pellizco: 1.5 }
] as const) {
  test(`recorrido: el recuadro sigue al elemento al desplazarse y al cambiar la ventana (${v.nombre})`, async ({ browser }) => {
    test.setTimeout(180_000);
    const contexto = await browser.newContext({
      viewport: v.viewport, deviceScaleFactor: v.escala, baseURL: ORIGEN,
      storageState: { cookies: [], origins: [{ origin: ORIGEN, localStorage: [
        { name: 'pia_analitica_v1', value: 'rechazado' },
        ...['portal', 'vehiculos'].map((p) => ({ name: `pia_tour_seen_v1_${p}`, value: '1' }))
      ] }] }
    });
    const page = await contexto.newPage();
    const restaurar = await fijarVisibilidad({ vehiculos: true });
    try {
      if (v.pellizco !== 1) {
        const cdp = await contexto.newCDPSession(page);
        await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: v.pellizco });
      }
      const fallas: string[] = [];
      for (const ruta of ['/es/', '/es/vehiculos/']) {
        await page.goto(ruta);
        for (const n of [1, 2, 3]) {
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.getByRole('button', { name: 'Iniciar recorrido guiado' }).click();
          const dialogo = recorrido(page);
          await expect(dialogo).toBeVisible();
          for (let i = 1; i < n; i++) await page.keyboard.press('ArrowRight');
          await expect(dialogo.getByText(new RegExp(`Paso ${n} de \\d+`))).toBeVisible();
          await page.waitForTimeout(450); // fin del desplazamiento suave del paso y de la transición
          fallas.push(...await revisarSeguimiento(page, `${ruta} paso ${n} (${v.nombre})`, { foco: '.recorrido .recorrido-foco', globo: '.recorrido .recorrido-globo' }));
          await page.keyboard.press('Escape');
          await expect(dialogo).toBeHidden();
        }
      }
      expect(fallas).toEqual([]);
    } finally {
      await restaurar();
      await contexto.close();
    }
  });
}

test('botón «Instalar aplicación PIA» en la portada y el pie: abre la guía de instalación', async ({ page }) => {
  await page.goto('/es/');
  // Manifiesto enlazado y servido.
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBe('/manifest.webmanifest');
  const manifiesto = await (await page.request.get(href ?? '')).json() as { short_name: string; start_url: string; icons: unknown[] };
  expect(manifiesto.short_name).toBe('PIA');
  expect(manifiesto.start_url).toBe('/');
  expect(manifiesto.icons.length).toBe(4);

  const portada = page.locator('#inicio').getByRole('button', { name: 'Instalar aplicación PIA' });
  const pie = page.locator('footer').getByRole('button', { name: 'Instalar aplicación PIA' });
  await expect(portada).toBeVisible();
  await expect(pie).toBeVisible();
  // Sin el diálogo nativo del navegador (beforeinstallprompt), se muestra la guía por plataforma.
  await pie.click();
  const guia = page.getByRole('dialog', { name: /Instalar aplicación PIA/ });
  await expect(guia).toBeVisible();
  await expect(guia.getByRole('listitem')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await expect(guia).toBeHidden();
  await expect(pie).toBeFocused();
  // El pie no enlaza al panel de administración.
  await expect(page.locator('footer').getByRole('link', { name: /Admin/i })).toHaveCount(0);
});

test.describe('service worker', () => {
  test.use({ serviceWorkers: 'allow' });

  test('se registra, no intercepta la API y sin red muestra la página «Sin conexión» del idioma', async ({ page, context }) => {
    await page.goto('/es/');
    const registro = await page.evaluate(async () => {
      const r = await navigator.serviceWorker.ready;
      return { alcance: r.scope, script: r.active?.scriptURL ?? '' };
    });
    expect(registro.alcance).toBe(`${ORIGEN}/`);
    expect(registro.script).toBe(`${ORIGEN}/sw.js`);
    await page.reload();
    expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    // Las lecturas de la API van directo a la red (el worker no las responde).
    const api = page.waitForResponse((r) => r.url().includes('/api/publico/paquetes/'));
    await page.goto('/es/directorio/');
    expect((await api).fromServiceWorker()).toBe(false);
    // La caché del worker solo guarda el cascarón: nada de HTML de páginas ni de la API.
    const guardadas = await page.evaluate(async () => {
      const urls: string[] = [];
      for (const nombre of await caches.keys()) {
        for (const req of await (await caches.open(nombre)).keys()) urls.push(new URL(req.url).pathname);
      }
      return urls;
    });
    expect(guardadas).toContain('/sin-conexion/es.html');
    expect(guardadas.filter((u) => /^\/(es|en)\//.test(u) || u.startsWith('/api/'))).toEqual([]);

    await context.setOffline(true);
    try {
      await page.goto('/en/riesgo/');
      await expect(page.getByRole('heading', { level: 1, name: 'No internet connection' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/en/');
    } finally {
      await context.setOffline(false);
    }
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { level: 1 }).first()).not.toHaveText('No internet connection');
  });
});

// Rondas 6-7: con la barra de Google Analytics abierta, en el teléfono (vertical y apaisado) el botón
// flotante del recorrido espera a la decisión (tapaba «Instalar aplicación PIA» o rozaba la caja de la
// placa en la primera pantalla); vuelve al aceptar o rechazar.
test.describe('botón flotante y barra de Google Analytics', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  const GOOGLE = /^https?:\/\/([a-z0-9-]+\.)*(googletagmanager\.com|google-analytics\.com|google\.com|doubleclick\.net)(:\d+)?\//;
  for (const [ancho, alto] of [[390, 844], [844, 390]] as const) {
    test(`${ancho}×${alto}: oculto mientras la barra espera, visible después`, async ({ page, context }) => {
      await context.route(GOOGLE, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
      await page.setViewportSize({ width: ancho, height: alto });
      await page.goto('/es/vehiculos/');
      const barra = page.getByRole('region', { name: 'Medición con Google Analytics' });
      await expect(barra).toBeVisible();
      await expect(page.locator('.recorrido-boton')).toBeHidden();
      await barra.getByRole('button', { name: 'Rechazar' }).click();
      await expect(barra).toBeHidden();
      // Tras decidir se abre solo el recorrido (primera visita): al cerrarlo, el botón está.
      await page.getByRole('dialog', { name: 'Recorrido guiado del portal' }).getByRole('button', { name: 'Salir', exact: true }).click();
      await expect(page.locator('.recorrido-boton')).toBeVisible();
    });
  }
});
