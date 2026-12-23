// Lo que el puerto público entrega a cualquiera, y lo que no: ni el panel ni su API existen ahí, la flota no
// se puede listar y, sin Google Analytics compilado, ninguna página pide nada a otro origen.
import { expect, test, type APIRequestContext } from '@playwright/test';
import { fijarVisibilidad } from './apoyo';
import { loteActual, sql } from './base';
import { origenPanel, origenPublico } from './lotes';

let restaurar: (() => Promise<void>) | null = null;
test.beforeAll(async () => {
  restaurar = await fijarVisibilidad({ vehiculos: true, directorio: true, canales: true, tableros: true, riesgo: true });
});
test.afterAll(async () => { await restaurar?.(); });

const PANTALLAS_PANEL = ['/ingresar/', '/usuarios/', '/bitacora/', '/definir-contrasena/', '/cuenta/contrasena/', '/admin/'];
const API_PANEL = [
  ['GET', '/api/admin/sesion'], ['POST', '/api/admin/sesion'], ['DELETE', '/api/admin/sesion'], ['POST', '/api/admin/contrasena/definir'],
  ['POST', '/api/admin/operaciones/paquetes'], ['POST', '/api/admin/operaciones/crearVehiculo'], ['GET', '/api/admin/visitas/eventos'], ['GET', '/api/admin']
] as const;

/** Una petición como la que mandaría el panel, con todos sus encabezados. */
const pedir = (request: APIRequestContext, metodo: string, direccion: string, origen: string) => request.fetch(direccion, {
  method: metodo, headers: { Origin: origen, 'X-PIA-Panel': '1', 'Content-Type': 'application/json' }, ...(metodo === 'GET' ? {} : { data: '{}' })
});

test('el puerto público no tiene ninguna ruta del panel', async ({ request }) => {
  for (const ruta of PANTALLAS_PANEL) expect((await request.get(ruta)).status(), ruta).toBe(404);
  for (const [metodo, ruta] of API_PANEL) {
    const r = await pedir(request, metodo, ruta, origenPanel(loteActual()));
    expect(r.status(), `${metodo} ${ruta}`).toBe(404);
    expect(r.headers()['set-cookie'], ruta).toBeUndefined();
  }
  // Control: en el puerto del panel esas mismas peticiones sí existen.
  const panel = origenPanel(loteActual());
  expect((await request.get(`${panel}/ingresar/`)).status()).toBe(200);
  const inexistente = await (await pedir(request, 'GET', `${panel}/api/admin`, panel)).text();
  for (const [metodo, ruta] of API_PANEL.slice(0, -1)) {
    expect(await (await pedir(request, metodo, `${panel}${ruta}`, panel)).text(), `${metodo} ${ruta}`).not.toBe(inexistente);
  }
  // Y el del panel no entrega la API pública.
  for (const ruta of ['/api/publico/vehiculos/O-001BBH', '/api/publico/paquetes/portal']) expect((await request.get(`${panel}${ruta}`)).status(), ruta).toBe(404);
});

test('la flota no se puede listar: solo una placa completa responde, y ningún paquete lleva placas', async ({ request }) => {
  const placas = (await sql<{ plate: string }>('SELECT plate FROM pia_vehiculos ORDER BY plate')).map((f) => f.plate);
  expect(placas.length).toBeGreaterThan(100);
  const sinPlacas = async (ruta: string, estado: number) => {
    const r = await request.get(ruta);
    expect(r.status(), ruta).toBe(estado);
    const texto = await r.text();
    expect(placas.filter((p) => texto.includes(p) || texto.includes(p.replace('-', ''))), ruta).toEqual([]);
  };
  for (const ruta of [
    '/api/publico/vehiculos', '/api/publico/vehiculos/', '/api/publico/vehiculos?limit=100', '/api/publico/vehiculos/O-', '/api/publico/vehiculos/O-90',
    '/api/publico/vehiculos/%25', '/api/publico/vehiculos/O-%25', '/api/publico/vehiculos/*', '/api/publico/vehiculos/O-___BBH',
    '/api/publico/vehiculos/O-001BBH,M-001BZD', '/api/publico/vehiculos/O-001BBH%20OR%201=1', '/api/publico/paquetes',
    '/api/publico/paquetes/vehiculos', '/api/publico/paquetes/pia_vehiculos', '/api/publico/paquetes/..%2Fvehiculos', '/api/publico', '/api/publico/visitas'
  ]) await sinPlacas(ruta, 404);
  const claves = (await sql<{ doc_id: string }>('SELECT doc_id FROM pia_paquetes_publicados')).map((f) => f.doc_id);
  expect(claves.length).toBeGreaterThan(5);
  for (const clave of claves) {
    const r = await request.get(`/api/publico/paquetes/${clave}`);
    const texto = await r.text();
    expect(placas.filter((p) => texto.includes(p)), clave).toEqual([]);
  }
  // Control: la placa completa sí responde, con los campos públicos y nada más.
  const uno = await request.get('/api/publico/vehiculos/O-001BBH');
  expect(uno.status()).toBe(200);
  expect(await uno.text()).not.toMatch(/chasis|motor|responsable|piloto|fk_|doc_id|updated/i);
});

test('sin Google Analytics compilado, nada sale del propio origen: ni al navegar, ni al buscar, ni al reportar', async ({ page, context }) => {
  const ajenas: string[] = [];
  let propias = 0;
  context.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol === 'data:' || u.protocol === 'blob:') return;
    if (u.origin === origenPublico(loteActual())) propias++;
    else ajenas.push(r.url());
  });
  for (const ruta of ['/es/', '/es/directorio/', '/es/gobierno_en_numeros/', '/es/riesgo/', '/en/', '/quc/vehiculos/', '/es/vehiculos/']) {
    await page.goto(ruta, { waitUntil: 'networkidle' });
    await expect(page.getByRole('region', { name: 'Medición con Google Analytics' })).toHaveCount(0);
  }
  await page.getByRole('textbox', { name: 'Número de placa' }).fill('O-001BBH');
  await page.getByRole('textbox', { name: 'Número de placa' }).press('Enter');
  await page.locator('article.result-card-modern .btn-report').click();
  await expect(page).toHaveURL(/\/es\/canales-por-la-integridad\//);
  await page.waitForLoadState('networkidle');
  expect(await page.content()).not.toMatch(/googletagmanager|google-analytics/);
  expect(propias).toBeGreaterThan(50);
  expect(ajenas).toEqual([]);
});
