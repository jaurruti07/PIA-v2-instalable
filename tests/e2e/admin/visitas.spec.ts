// Pantalla «Visitas» del panel: con eventos de prueba en el emulador de Realtime Database, una cuenta
// de administración (en la lista /visitas_acceso) ve totales, placas consultadas y placas con
// intención de denuncia, y el recorrido de la sesión. Una cuenta de operador sin el módulo no la ve.
// Deja el emulador como estaba (eventos y lista de lectores).
import { expect, test } from '@playwright/test';
import { cargarReglasVisitas, borrarEventos, darAccesoVisitas, escribirEvento, respaldarAcceso } from '../rtdb';
import { crearCuenta, db, ingresar, limpiar } from './apoyo-admin';

const SESION = 'E2eSesionVisitas000001';
const VISITANTE = 'E2eVisitanteVisitas001';
const PLACA = 'P-999ZZZ';
const ids: string[] = [];
let restaurarAcceso: (() => Promise<void>) | null = null;

test.beforeAll(async () => {
  await cargarReglasVisitas();
  restaurarAcceso = await respaldarAcceso();
  const base = { visitante: VISITANTE, sesion: SESION, idioma: 'es' };
  ids.push(
    await escribirEvento({ ...base, tipo: 'vista', n: 1, ruta: '/es/vehiculos/', nuevo: true, dispositivo: 'movil', navegador: 'chrome', sistema: 'android', referente: 'www.facebook.com' }),
    await escribirEvento({ ...base, tipo: 'busqueda', n: 2, ruta: '/es/vehiculos/', placa: PLACA, resultado: 'no_encontrada', origen: 'texto' }),
    await escribirEvento({ ...base, tipo: 'denuncia', n: 3, ruta: '/es/vehiculos/', placa: PLACA, resultado: 'no_encontrada' }),
    await escribirEvento({ ...base, tipo: 'canal', n: 4, ruta: '/es/canales-por-la-integridad/', detalle: 'telefono', placa: PLACA })
  );
});

test.afterAll(async () => {
  await borrarEventos(ids);
  await restaurarAcceso?.();
  await limpiar();
});

test('administración: totales, placas con intención de denuncia y recorrido de la sesión', async ({ page }, info) => {
  const correo = await crearCuenta('visitas-admin', 'admin');
  await darAccesoVisitas(await uidDe(correo), 'admin');
  await ingresar(page, correo);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Visitas', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Visitas del sitio público' })).toBeVisible();
  await expect(page.locator('[data-prueba="consulta-visitas"]')).toBeVisible({ timeout: 15_000 });
  await expect.poll(async () => Number((await page.locator('[data-prueba="busquedas"]').textContent())?.replace(/\D/g, '') ?? 0)).toBeGreaterThanOrEqual(1);

  await page.getByRole('tab', { name: 'Placas' }).click();
  const denuncia = page.getByRole('table', { name: 'Placas con intención de denuncia' });
  const fila = denuncia.getByRole('row').filter({ hasText: PLACA });
  await expect(fila).toBeVisible();
  await expect(fila).toContainText('No encontrada');
  await expect(page.getByRole('table', { name: 'Placas más consultadas' }).getByRole('row').filter({ hasText: PLACA })).toBeVisible();

  await page.getByRole('tab', { name: 'Sesiones' }).click();
  await page.getByLabel(/Filtrar por placa, procedencia/).fill(PLACA);
  await page.getByRole('button', { name: /Ver el recorrido de la sesión E2eSes/ }).click();
  const recorrido = page.locator('.recorrido-sesion');
  await expect(recorrido).toContainText('Buscó una placa');
  await expect(recorrido).toContainText('Abrió un canal de denuncia');

  const capturas = process.env.PIA_CAPTURAS_VISITAS;
  if (capturas) {
    for (const ancho of [1440, 390]) {
      await page.setViewportSize({ width: ancho, height: ancho > 800 ? 1000 : 844 });
      await page.getByRole('tab', { name: 'Resumen' }).click();
      await page.screenshot({ path: `${capturas}/visitas-resumen-${ancho}.png`, fullPage: true });
      await page.getByRole('tab', { name: 'Placas' }).click();
      await page.screenshot({ path: `${capturas}/visitas-placas-${ancho}.png`, fullPage: true });
    }
  }
  info.annotations.push({ type: 'visitas', description: 'pantalla verificada' });
});

test('operador sin el módulo «visits»: la pantalla no está en el menú', async ({ page }) => {
  await ingresar(page, await crearCuenta('visitas-operador', 'data_operator', ['vehiculos']));
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Visitas', exact: true })).toHaveCount(0);
});

/** uid de una cuenta desechable (crearCuenta guarda su rol en pia_users_roles/{uid}). */
async function uidDe(correo: string): Promise<string> {
  const q = await db.collection('pia_users_roles').where('email', '==', correo).limit(1).get();
  const uid = q.docs[0]?.id;
  if (!uid) throw new Error(`No se encontró la cuenta ${correo}`);
  return uid;
}
