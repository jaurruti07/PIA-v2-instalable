// Pantalla «Visitas» contra un guion de visitas REALES al sitio público (http://127.0.0.1:3200, compilado
// para el emulador), con cada cifra de la pantalla calculada a mano (docs/auditoria-de-visitas.md,
// «Cómo se calcula cada cifra»):
//
//   Visitante A (computadora), sesión A1: entra por un enlace de campaña a Vehículos; busca una placa de
//     ejemplo, una que no existe y una que sí; pulsa «Reportar» (recarga la página: Canales); abre el
//     teléfono de un canal; cambia a inglés.
//   Visitante A, sesión A2 (otra pestaña): vuelve a la portada.
//   Visitante B (teléfono), sesión B: entra al Directorio.
//
// Eventos esperados: A1 = vista, búsqueda ×3, denuncia, salida (en el clic de «Reportar»), vista, canal,
// idioma, salida, vista (11); A2 = vista; B = vista. Las pestañas quedan abiertas hasta comparar, para que
// ninguna salida dependa de lo que el navegador entrega al cerrar.
//
// Vacía las visitas del emulador al empezar y las restaura al terminar (y la lista de lectores).
import { devices, expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { fijarVisibilidad } from '../apoyo';
import { cargarReglasVisitas, darAccesoVisitas, eventosDeHoy, respaldarAcceso, vaciarVisitas, type EventoE2E } from '../rtdb';
import { crearCuenta, db, ingresar, limpiar } from './apoyo-admin';

const PUBLICO = 'http://127.0.0.1:3200';
const RECORRIDO_VISTO = ['portal', 'directorio', 'canales', 'tableros', 'riesgo', 'vehiculos'].map((p) => ({ name: `pia_tour_seen_v1_${p}`, value: '1' }));
const ENCONTRADA = 'O-001BBH';
const NO_EXISTE = 'P-999ZZZ';

let restaurarVisitas: (() => Promise<void>) | null = null;
let restaurarAcceso: (() => Promise<void>) | null = null;
let restaurarPaginas: (() => Promise<void>) | null = null;
const contextos: BrowserContext[] = [];

test.beforeAll(async () => {
  await cargarReglasVisitas();
  restaurarAcceso = await respaldarAcceso();
  restaurarVisitas = await vaciarVisitas();
  restaurarPaginas = await fijarVisibilidad({ vehiculos: true, canales: true, directorio: true });
});

test.afterAll(async () => {
  for (const c of contextos) await c.close();
  await restaurarVisitas?.();
  await restaurarAcceso?.();
  await restaurarPaginas?.();
  await limpiar();
});

async function contexto(browser: Browser, equipo: (typeof devices)[string]): Promise<BrowserContext> {
  const c = await browser.newContext({
    ...equipo, serviceWorkers: 'block', locale: 'es-GT',
    storageState: { cookies: [], origins: [{ origin: PUBLICO, localStorage: RECORRIDO_VISTO }] }
  });
  contextos.push(c);
  return c;
}

const visitanteDe = async (p: Page) => JSON.parse(await p.evaluate(() => localStorage.getItem('pia_visitante_v1') ?? '""')) as string;
const tipos = (l: EventoE2E[], sesion: string) => l.filter((e) => e.sesion === sesion).map((e) => e.tipo);

async function buscar(p: Page, placa: string) {
  const campo = p.getByRole('textbox', { name: 'Número de placa' });
  await campo.fill(placa);
  await campo.press('Enter');
}

/** Textos de las celdas de cada fila del cuerpo de una tabla. */
async function filas(tabla: Locator): Promise<string[][]> {
  const lista: string[][] = [];
  for (const fila of await tabla.locator('tbody tr').all()) lista.push((await fila.locator('td, th').allInnerTexts()).map((t) => t.trim()));
  return lista;
}

const tabla = (p: Page, nombre: string) => p.getByRole('table', { name: nombre, exact: true });
const tarjeta = (p: Page, clave: string) => p.locator(`[data-prueba="${clave}"]`);

test('cada cifra de la pantalla coincide con un guion de visitas reales', async ({ browser, page }) => {
  test.setTimeout(120_000);

  // --- Visitante A, sesión A1 (computadora; Playwright la presenta como Windows) ---
  const ctxA = await contexto(browser, devices['Desktop Chrome']);
  const a1 = await ctxA.newPage();
  await a1.goto(`${PUBLICO}/es/vehiculos/?utm_source=uat&utm_medium=correo&utm_campaign=guion`);
  await expect.poll(() => visitanteDe(a1)).toMatch(/^[A-Za-z0-9_-]{22}$/);
  const visitanteA = await visitanteDe(a1);
  const ejemplo = a1.locator('button.sample-plate').first();
  const placaEjemplo = ((await ejemplo.textContent()) ?? '').trim();
  await ejemplo.click();
  await expect.poll(async () => (await eventosDeHoy(visitanteA)).filter((e) => e.tipo === 'busqueda').length).toBe(1);
  await buscar(a1, NO_EXISTE);
  await expect.poll(async () => (await eventosDeHoy(visitanteA)).filter((e) => e.tipo === 'busqueda').length).toBe(2);
  await buscar(a1, ENCONTRADA);
  await expect(a1.locator('article.result-card-modern').getByRole('heading', { name: new RegExp(ENCONTRADA) })).toBeVisible();
  await a1.locator('article.result-card-modern .btn-report').click();
  await expect(a1).toHaveURL(/\/es\/canales-por-la-integridad\//);
  const telefono = a1.locator('a[data-visita-canal="telefono"]').first();
  await telefono.scrollIntoViewIfNeeded();
  // tel: no abre nada en el navegador de pruebas; el clic basta para el registro.
  await telefono.click();
  await a1.getByRole('combobox', { name: 'Cambiar idioma' }).selectOption('en');
  await expect(a1).toHaveURL(/\/en\/canales-por-la-integridad\//);

  // --- Visitante A, sesión A2 (otra pestaña del mismo navegador: vuelve) ---
  const a2 = await ctxA.newPage();
  await a2.goto(`${PUBLICO}/es/`);

  // --- Visitante B, sesión B (teléfono) ---
  const ctxB = await contexto(browser, devices['Pixel 7']);
  const b = await ctxB.newPage();
  await b.goto(`${PUBLICO}/es/directorio/`);
  await expect.poll(() => visitanteDe(b)).toMatch(/^[A-Za-z0-9_-]{22}$/);
  const visitanteB = await visitanteDe(b);

  // Los eventos guardados son exactamente los del guion.
  await expect.poll(async () => (await eventosDeHoy()).length, { timeout: 15_000 }).toBe(13);
  const todos = await eventosDeHoy();
  const sesiones = [...new Set(todos.filter((e) => e.visitante === visitanteA).map((e) => String(e.sesion)))];
  const sesionA1 = sesiones.find((s) => todos.some((e) => e.sesion === s && e.tipo === 'busqueda')) ?? '';
  const sesionA2 = sesiones.find((s) => s !== sesionA1) ?? '';
  const ordenados = [...todos].sort((x, y) => Number(x.n) - Number(y.n));
  expect(tipos(ordenados, sesionA1)).toEqual(['vista', 'busqueda', 'busqueda', 'busqueda', 'denuncia', 'salida', 'vista', 'canal', 'idioma', 'salida', 'vista']);
  expect(tipos(ordenados, sesionA2)).toEqual(['vista']);
  expect(todos.filter((e) => e.visitante === visitanteB).map((e) => e.tipo)).toEqual(['vista']);
  const busquedas = ordenados.filter((e) => e.tipo === 'busqueda');
  expect(busquedas.map((e) => [e.placa, e.origen])).toEqual([[placaEjemplo, 'ejemplo'], [NO_EXISTE, 'texto'], [ENCONTRADA, 'texto']]);
  expect(busquedas.map((e) => e.resultado).slice(1)).toEqual(['no_encontrada', 'encontrada']);
  expect(ordenados.find((e) => e.tipo === 'canal')).toMatchObject({ detalle: 'telefono', placa: ENCONTRADA });

  // --- Panel ---
  const correo = await crearCuenta('visitas-guion', 'admin');
  await darAccesoVisitas(await uidDe(correo), 'admin');
  await ingresar(page, correo);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Visitas', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Visitas del sitio público' })).toBeVisible();
  await expect(tarjeta(page, 'consulta-visitas')).toContainText(': 13 eventos', { timeout: 15_000 });

  // Tarjetas: 5 vistas; 3 sesiones; 2 visitantes; nuevos A y B; volvió A (sesión A2).
  await expect(tarjeta(page, 'vistas')).toHaveText('5');
  await expect(tarjeta(page, 'sesiones')).toHaveText('3');
  await expect(tarjeta(page, 'visitantes')).toHaveText('2');
  await expect(tarjeta(page, 'nuevos')).toHaveText('2');
  await expect(tarjeta(page, 'recurrentes')).toHaveText('1');
  await expect(tarjeta(page, 'vistas-hoy')).toHaveText('5');
  await expect(tarjeta(page, 'busquedas')).toHaveText(/^3/);
  await expect(tarjeta(page, 'busquedas-ejemplo')).toHaveText('(1 con placa de ejemplo)');
  await expect(tarjeta(page, 'denuncias')).toHaveText('1');

  // Resumen.
  const [porDia] = await filas(tabla(page, 'Visitas por día'));
  expect(porDia?.slice(1, 3)).toEqual(['5', '3']);
  await expect(page.getByText('1 día con visitas.')).toBeVisible();
  // Páginas: Canales 2 vistas (es y en) de 1 sesión, con tiempo la de español (salida al cambiar de
  // idioma); Vehículos con tiempo (salida en el clic de «Reportar»); portada y Directorio son la última
  // página de su sesión: sin tiempo.
  const paginas = await filas(tabla(page, 'Páginas más vistas'));
  expect(paginas.map((f) => [f[0], f[1], f[2], f[4]])).toEqual([
    ['/canales-por-la-integridad/', '2', '1', '1 de 2'],
    ['/', '1', '1', '0 de 1'],
    ['/directorio/', '1', '1', '0 de 1'],
    ['/vehiculos/', '1', '1', '1 de 1']
  ]);
  expect(paginas[0]?.[3]).toMatch(/^\d+ s$|min/);
  expect(paginas[1]?.[3]).toBe('—');
  expect(paginas[3]?.[3]).toMatch(/^\d+ s$|min/);
  expect((await filas(tabla(page, 'Otras acciones'))).map((f) => f.slice(0, 3))).toEqual([
    ['Abrió un canal de denuncia (teléfono)', '1', '1'],
    ['Pulsó «Reportar»', '1', '1'],
    ['Cambió el idioma (es:en)', '1', '1']
  ]);

  // Placas: sin las de ejemplo, luego con ellas.
  await page.getByRole('tab', { name: 'Placas' }).click();
  expect((await filas(tabla(page, 'Placas con intención de denuncia'))).map((f) => f.slice(0, 6)))
    .toEqual([[ENCONTRADA, '1', '1', '1', '0', 'Encontrada']]);
  const consultadas = (await filas(tabla(page, 'Placas más consultadas'))).map((f) => f.slice(0, 4)).sort();
  expect(consultadas).toEqual([[ENCONTRADA, '1', '1', 'escrita 1'], [NO_EXISTE, '1', '1', 'escrita 1']]);
  await page.getByLabel('Incluir las placas de ejemplo de la página').check();
  const conEjemplos = await filas(tabla(page, 'Placas más consultadas'));
  expect(conEjemplos.map((f) => f[0]).sort()).toEqual([ENCONTRADA, NO_EXISTE, placaEjemplo].sort());
  expect(conEjemplos.find((f) => f[0] === placaEjemplo)?.[3]).toBe('ejemplo 1');

  // Procedencia y equipos: [nombre, sesiones, páginas vistas].
  await page.getByRole('tab', { name: 'Procedencia y equipos' }).click();
  const tres = async (n: string) => (await filas(tabla(page, n))).map((f) => f.slice(0, 3));
  expect(await tres('Sitio de procedencia')).toEqual([['Directa o sin dato', '3', '5']]);
  expect(await tres('Campaña (utm fuente / medio / campaña)')).toEqual([['uat / correo / guion', '1', '3']]);
  expect(await tres('Tipo de equipo')).toEqual([['Computadora', '2', '4'], ['Teléfono', '1', '1']]);
  expect(await tres('Navegador')).toEqual([['chrome', '3', '5']]);
  expect(await tres('Sistema')).toEqual([['windows', '2', '4'], ['android', '1', '1']]);
  expect(await tres('Idioma del sitio')).toEqual([['es', '3', '4'], ['en', '1', '1']]);

  // Sesiones: filtros por campaña, por nombre del equipo y por placa.
  await page.getByRole('tab', { name: 'Sesiones' }).click();
  const filtro = page.getByLabel(/Filtrar por placa, procedencia, campaña/);
  await expect(page.getByText('Mostrando 3 de 3 sesiones.')).toBeVisible();
  await filtro.fill('guion');
  await expect(page.getByText('Mostrando 1 de 1 sesiones.')).toBeVisible();
  await filtro.fill('Teléfono');
  await expect(page.getByText('Mostrando 1 de 1 sesiones.')).toBeVisible();
  expect((await filas(tabla(page, 'Sesiones')))[0]?.join(' ')).toContain('Teléfono');
  await filtro.fill(ENCONTRADA);
  await expect(page.getByText('Mostrando 1 de 1 sesiones.')).toBeVisible();
  await page.getByRole('button', { name: /Ver el recorrido de la sesión/ }).click();
  await expect(page.locator('.recorrido-sesion li')).toHaveCount(11);
});

/** uid de una cuenta desechable (crearCuenta guarda su rol en pia_users_roles/{uid}). */
async function uidDe(correo: string): Promise<string> {
  const q = await db.collection('pia_users_roles').where('email', '==', correo).limit(1).get();
  const uid = q.docs[0]?.id;
  if (!uid) throw new Error(`No se encontró la cuenta ${correo}`);
  return uid;
}
