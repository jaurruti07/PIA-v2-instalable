// Portada (sitio Next) contra los emuladores con los datos de desarrollo (npm run seed).
// La síntesis de voz se reemplaza por un registro (addInitScript): en CI no hay audio y así se
// puede afirmar qué se pidió leer, en qué voz y a qué velocidad.
import { expect, test, type Page } from '@playwright/test';
import { fijarVisibilidad, registrarFirestore, type Lectura } from './apoyo';

const PAGINA = '/es/';

let lecturas: Lectura[] = [];
let violacionesCsp: string[] = [];

test.beforeEach(async ({ page }) => {
  lecturas = registrarFirestore(page);
  violacionesCsp = [];
  page.on('console', (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) violacionesCsp.push(m.text()); });
  await page.addInitScript(() => {
    const w = window as unknown as { __habladas: { text: string; lang: string; rate: number }[] };
    w.__habladas = [];
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speak: (u: SpeechSynthesisUtterance) => { w.__habladas.push({ text: u.text, lang: u.lang, rate: u.rate }); },
        cancel: () => undefined,
        getVoices: () => [],
        speaking: false,
        pending: false
      }
    });
  });
});

test.afterEach(() => {
  expect(violacionesCsp, 'violaciones de CSP en consola').toEqual([]);
  // La portada nunca toca la colección de vehículos.
  expect(lecturas.some((l) => l.url.includes('pia_vehiculos') || l.cuerpo.includes('pia_vehiculos'))).toBe(false);
});

const habladas = (page: Page) => page.evaluate(() => (window as unknown as { __habladas: { text: string; lang: string; rate: number }[] }).__habladas);

test('muestra todas las secciones de la portada', async ({ page }) => {
  await page.goto(PAGINA);
  await expect(page.getByRole('heading', { level: 1, name: /Portal de\s*Integridad Activa/ })).toBeVisible();
  for (const titulo of ['El ecosistema en cifras', '¿Por qué existe?', 'Todo comienza aquí', '¿Qué obtienes?', 'Nuestras plataformas', 'Así funciona PIA', 'Principios y metodología', 'Accede a nuestras plataformas']) {
    await expect(page.getByRole('heading', { level: 2, name: titulo, exact: true })).toBeVisible();
  }
  // Cuatro métricas (paquete `portal` o valores por defecto) y el valor completo para lectores de pantalla.
  await expect(page.locator('.stat-cell')).toHaveCount(4);
  await expect(page.getByText('Instancias de Asuntos de Probidad')).toBeVisible();
  // La semilla trae una edición heredada en `texts_portal`, que el sitio ya no lee (se migra con
  // `npm run migrar:textos`, ver docs/traducciones.md): sin migrar, se ve el catálogo.
  await expect(page.locator('.portal-band-text .lead')).toContainText('al servicio del Organismo Ejecutivo');
  // El enlace de denuncia es externo, en otra ventana y sin opener.
  const denuncia = page.getByRole('link', { name: /Presentar denuncia administrativa/ });
  await expect(denuncia).toHaveAttribute('href', 'https://vigilando.pia.gob.gt/#/inicio');
  await expect(denuncia).toHaveAttribute('rel', 'noopener noreferrer');
});

test('las plataformas siguen la visibilidad de páginas', async ({ page }) => {
  const restaurar = await fijarVisibilidad({ directorio: true, tableros: true, canales: true, vehiculos: false, riesgo: false });
  try {
    await page.goto(PAGINA);
    const plataformas = page.locator('#plataformas');
    await expect(plataformas.getByRole('heading', { name: 'Directorio Acceso al Ejecutivo' })).toBeAttached();
    await expect(plataformas.getByRole('heading', { name: 'Transparencia Vehicular' })).toHaveCount(0);
    await expect(plataformas.getByRole('heading', { name: 'Riesgo en la Mira' })).toHaveCount(0);
    await expect(page.locator('.depth-carousel__card')).toHaveCount(7);
  } finally {
    await restaurar();
  }

  const restaurar2 = await fijarVisibilidad({ directorio: true, tableros: true, canales: true, vehiculos: true, riesgo: true });
  try {
    // Los paquetes se guardan 5 minutos en sessionStorage: se descarta la copia anterior.
    await page.evaluate(() => sessionStorage.clear());
    await page.goto(PAGINA);
    await expect(page.locator('#plataformas').getByRole('heading', { name: 'Transparencia Vehicular' })).toBeAttached();
    await expect(page.locator('.depth-carousel__card')).toHaveCount(9);
  } finally {
    await restaurar2();
  }
});

test('módulo de inclusión: idiomas, módulos, lectura por voz y detener', async ({ page }) => {
  await page.goto(PAGINA);
  const alternar = page.getByRole('button', { name: 'Inclusión universal y guiada' });
  await expect(alternar).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#accesibilidad-multilingue')).toBeHidden();
  await alternar.click();
  await expect(page.getByRole('button', { name: 'Ocultar Inclusión Universal' })).toHaveAttribute('aria-expanded', 'true');

  const guia = page.locator('#accesibilidad-multilingue');
  await expect(guia.getByRole('heading', { name: 'Explicación del Portal en Idiomas Originarios e Inglés' })).toBeVisible();
  await guia.getByRole('button', { name: "K'iche'", exact: true }).click();
  await expect(guia.getByRole('button', { name: "K'iche'", exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(guia.locator('.a11y-badge-lang')).toContainText("K'iche'");

  // Elegir un módulo lo lee de inmediato (como el sitio heredado).
  await guia.getByRole('button', { name: 'ACADETI' }).click();
  await expect(guia.getByRole('status').filter({ hasText: 'Escuchando' })).toContainText('ACADETI');
  const leidas = await habladas(page);
  expect(leidas).toHaveLength(1);
  expect(leidas[0]?.lang).toBe('es-GT');
  expect(leidas[0]?.text.length).toBeGreaterThan(20);

  // Cambiar la velocidad mientras se lee vuelve a leer a la nueva velocidad.
  await guia.getByRole('button', { name: /1\.2x/ }).click();
  expect((await habladas(page)).at(-1)?.rate).toBeCloseTo(1.2);

  await guia.getByRole('button', { name: 'Detener' }).click();
  await expect(guia.getByText(/Escuchando/)).toHaveCount(0);

  await guia.getByRole('button', { name: 'Ocultar recurso' }).click();
  await expect(guia).toBeHidden();
});

test('herramientas de accesibilidad: alto contraste y tamaño de texto se recuerdan', async ({ page }) => {
  await page.goto(PAGINA);
  await page.getByRole('button', { name: 'Inclusión universal y guiada' }).click();
  await page.getByRole('button', { name: 'Alto Contraste' }).click();
  await page.getByRole('button', { name: 'Aumentar tamaño de texto' }).click();
  await expect(page.locator('html')).toHaveClass(/alto-contraste/);
  await expect(page.locator('html')).toHaveAttribute('data-tamano-texto', '110');

  await page.goto('/en/');
  await expect(page.locator('html')).toHaveClass(/alto-contraste/);
  await expect(page.locator('html')).toHaveAttribute('data-tamano-texto', '110');
  await page.evaluate(() => localStorage.removeItem('pia_accesibilidad'));
});

test('cambio de idioma: inglés completo; un idioma maya se sirve con su atributo lang', async ({ page }) => {
  await page.goto(PAGINA);
  await page.getByRole('combobox', { name: 'Cambiar idioma' }).selectOption('en');
  await expect(page).toHaveURL(/\/en\/$/);
  await expect(page.getByRole('heading', { level: 1, name: /Active\s*Integrity Portal/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Our platforms', exact: true })).toBeVisible();

  // Sin depender del contenido de los catálogos mayas (borradores que cambian): el idioma, el selector
  // y la estructura. El orden de respaldo (idioma → español) lo prueban test/textos-i18n.test.ts y
  // tests/e2e/textos-idiomas.spec.ts con ediciones propias.
  await page.goto('/quc/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'quc');
  await expect(page.locator('.selector-idioma select')).toHaveValue('quc');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.cta-item h3').first()).not.toBeEmpty();
});

test('carrusel en profundidad: flechas y teclado cambian la tarjeta activa', async ({ page }) => {
  await page.goto(PAGINA);
  const carrusel = page.getByRole('region', { name: 'Plataformas de Integridad' });
  await carrusel.scrollIntoViewIfNeeded();
  const activa = carrusel.locator('.depth-carousel__card.is-active .logo-card-name');
  await expect(activa).toHaveText('Directorio Acceso al Ejecutivo');
  await carrusel.getByRole('button', { name: 'Pausar el movimiento automático' }).click();
  await carrusel.getByRole('button', { name: 'Siguiente plataforma' }).click();
  await expect(activa).toHaveText('Transparencia CODEDE');
  await carrusel.locator('.depth-carousel__card.is-active').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(activa).toHaveText('Directorio Acceso al Ejecutivo');
  await expect(carrusel.locator('.depth-carousel__card.is-active')).toBeFocused();
});

test('la raíz / es una página puente hacia /es/', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/es\/$/);
});
