// Auditoría de visitas (docs/auditoria-de-visitas.md): el sitio público registra en la base la
// vista de cada página, la búsqueda de una placa y el clic en «Reportar», con un
// visitante y una sesión al azar y sin datos personales. Cada prueba borra sus eventos.
import { expect, test, type Page } from '@playwright/test';
import { fijarVisibilidad } from './apoyo';
import { borrarEventos, eventosDeHoy } from './visitas-bd';

let restaurar: (() => Promise<void>) | null = null;
test.beforeAll(async () => {
  restaurar = await fijarVisibilidad({ vehiculos: true, canales: true });
});
test.afterAll(async () => { await restaurar?.(); });

let visitante = '';
test.afterEach(async () => {
  if (visitante) await borrarEventos((await eventosDeHoy(visitante)).map((e) => e.id));
  visitante = '';
});

test('una vista, una búsqueda y «Reportar» quedan registradas con la placa y el resultado', async ({ page }) => {
  await page.goto('/es/vehiculos/');
  await expect.poll(() => leerVisitante(page)).toMatch(/^[A-Za-z0-9_-]{22}$/);
  visitante = await leerVisitante(page);

  const campo = page.getByRole('textbox', { name: 'Número de placa' });
  await campo.fill('o0-001bbh');
  await campo.press('Enter');
  await expect(page.locator('article.result-card-modern').getByRole('heading', { name: /O-001BBH/ })).toBeVisible();
  await page.locator('article.result-card-modern .btn-report').click();
  await expect(page).toHaveURL(/\/es\/canales-por-la-integridad\//);

  await expect.poll(async () => (await eventosDeHoy(visitante)).map((e) => e.tipo), { timeout: 10_000 })
    .toEqual(expect.arrayContaining(['vista', 'busqueda', 'denuncia', 'salida']));
  const eventos = await eventosDeHoy(visitante);
  const vista = eventos.find((e) => e.tipo === 'vista' && e.ruta === '/es/vehiculos/');
  expect(vista).toMatchObject({ idioma: 'es', n: 1, nuevo: true, navegador: 'chrome', dispositivo: 'escritorio' });
  expect(typeof vista?.ts).toBe('number');
  expect(eventos.find((e) => e.tipo === 'busqueda')).toMatchObject({ placa: 'O-001BBH', resultado: 'encontrada', origen: 'texto' });
  expect(eventos.find((e) => e.tipo === 'denuncia')).toMatchObject({ placa: 'O-001BBH', resultado: 'encontrada' });
  // Nada de IP, nombres ni texto libre: solo los campos del esquema.
  for (const e of eventos) expect(Object.keys(e).filter((k) => /^(ip|.*_ip|ip_.*|nombre|correo|email|texto|user_agent)$/i.test(k))).toEqual([]);
  // Todos los eventos de la pestaña comparten la sesión y van numerados.
  expect(new Set(eventos.map((e) => e.sesion)).size).toBe(1);
});

test('registro de visitas inalcanzable: sin errores de la página, sin demoras y sin insistir', async ({ page }) => {
  const intentos: string[] = [];
  await page.route('**/api/publico/visitas', (ruta) => { intentos.push(ruta.request().url()); return ruta.abort('connectionrefused'); });
  const erroresJs: string[] = [];
  const consola: string[] = [];
  page.on('pageerror', (e) => erroresJs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') consola.push(m.text()); });

  await page.goto('/es/');
  const inicio = Date.now();
  await page.goto('/es/vehiculos/');
  const campo = page.getByRole('textbox', { name: 'Número de placa' });
  await campo.fill('O-001BBH');
  await campo.press('Enter');
  await expect(page.locator('article.result-card-modern').getByRole('heading', { name: /O-001BBH/ })).toBeVisible();
  // Navegar y buscar no esperan al registro (envío sin await, keepalive/sendBeacon).
  expect(Date.now() - inicio).toBeLessThan(10_000);
  expect(erroresJs).toEqual([]);
  // El código no escribe nada en la consola; lo único posible es la línea de red del propio navegador.
  expect(consola.filter((t) => !/Failed to load resource|ERR_CONNECTION_REFUSED|ERR_FAILED/.test(t))).toEqual([]);
  // Un intento por evento (sin reintentar otros días) y se detiene tras 3 fallos.
  expect(intentos.length).toBeLessThanOrEqual(3);
});

test('el aviso de privacidad del pie explica lo que se registra', async ({ page }) => {
  await page.goto('/es/');
  await expect.poll(() => leerVisitante(page)).toMatch(/^[A-Za-z0-9_-]{22}$/);
  visitante = await leerVisitante(page);
  await page.getByRole('contentinfo').getByRole('button', { name: 'Privacidad y registro de visitas' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Privacidad y registro de visitas' });
  await expect(dialogo).toBeVisible();
  await expect(dialogo).toContainText('placas que se consultan');
  await expect(dialogo).toContainText('dirección de conexión (IP)');
  await expect(dialogo).toContainText('puede guardarla junto con este registro');
  await dialogo.getByRole('button', { name: 'Cerrar' }).first().click();
  await expect(dialogo).toBeHidden();
});

/** Identificador del visitante (guardado como JSON en localStorage por el registro). */
function leerVisitante(page: Page): Promise<string> {
  return page.evaluate(() => {
    try { return String(JSON.parse(localStorage.getItem('pia_visitante_v1') ?? '""')); } catch { return ''; }
  });
}
