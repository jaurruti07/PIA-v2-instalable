// Bitácora, sesiones, reautenticación y publicación pendiente contra el servidor real.
// Cuentas desechables; las cuentas y las entradas de bitácora que dejan se borran en limpiar().
import fs from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { sql } from '../base';
import { crearCuenta, db, ingresar, limpiar, operacionDirecta, respaldar, uidDe, CLAVE } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

const CAPTURAS = process.env.PIA_CAPTURAS_BITACORA ?? '';

let admin = '';
let auditor = '';
let operadorDir = '';
let victima = '';

const logsDe = async (email: string) => (await db.collection('pia_audit_logs').where('user_email', '==', email).get()).docs.map((d) => d.data() ?? {});
/** Como si la cuenta hubiera escrito su contraseña hace esos minutos más. */
const envejecerContrasena = async (email: string, minutos: number) =>
  sql('UPDATE pia_sesiones SET autenticada = autenticada - make_interval(mins => $2) WHERE uid = $1', [await uidDe(email), minutos]);

test.beforeAll(async () => {
  test.setTimeout(60_000);
  await respaldar('pia_publicacion_pendiente/directorio');
  await respaldar('published_data/directorio');
  [admin, auditor, operadorDir, victima] = await Promise.all([
    crearCuenta('bit-admin', 'admin'),
    crearCuenta('bit-auditor', 'data_operator', ['audit']),
    crearCuenta('bit-dir', 'data_operator', ['directorio']),
    crearCuenta('bit-victima', 'data_operator', ['riesgo'])
  ]);
  // Entradas conocidas de la cuenta de directorio, con antes y después (como las escribe el panel).
  const uid = await uidDe(operadorDir);
  const base = {
    user_oid: uid, user_email: operadorDir, user_role: 'data_operator', module: 'directorio', record_id: '901',
    target: 'Ministerio E2E (ME2E)', timestamp_iso: new Date().toISOString(), rutas: ['pia_directorio_acceso/dir_901'], valores: {}, updatedAt: new Date()
  };
  await db.doc('pia_audit_logs/audit_e2e_bit_1').set({
    ...base, docId: 'audit_e2e_bit_1', log_id: 'e2e_bit_1', action: 'ACTUALIZACIÓN', details: 'Registro #901 actualizado.',
    cambios: { siglas: ['ME', 'ME2E'], correo: ['', 'uip@me2e.invalid'] }
  });
  await db.doc('pia_audit_logs/audit_e2e_bit_2').set({
    ...base, docId: 'audit_e2e_bit_2', log_id: 'e2e_bit_2', action: 'ELIMINACIÓN', details: 'Registro #901 eliminado.',
    cambios: { nombre_institucion: ['Ministerio E2E', null] }, updatedAt: new Date(Date.now() - 1000)
  });
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  await limpiar();
});

async function entrarComo(page: Page, email: string) {
  await ingresar(page, email);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
}

test('ingreso y cierre de sesión quedan en la bitácora; el aviso del ingreso lo dice', async ({ page }) => {
  await page.goto('/ingresar/');
  await expect(page.getByText('Uso exclusivo de personal autorizado. Los ingresos y cierres de sesión quedan registrados.')).toBeVisible();
  await entrarComo(page, victima);
  await expect.poll(async () => (await logsDe(victima)).map((l) => l.action)).toContain('INICIO DE SESIÓN');
  await page.getByText('Mi cuenta', { exact: true }).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/ingresar\/$/);
  await expect.poll(async () => (await logsDe(victima)).map((l) => l.action)).toContain('CIERRE DE SESIÓN');
  const inicio = (await logsDe(victima)).find((l) => l.action === 'INICIO DE SESIÓN');
  expect(inicio?.module).toBe('sesion');
});

test('bitácora: filtros que consultan la base, «Ver cambios», conteo por tipo y exportación del rango', async ({ page }) => {
  await entrarComo(page, auditor);
  await page.goto('/bitacora/');
  await expect(page.getByRole('heading', { name: 'Bitácora de auditoría', level: 1 })).toBeVisible();

  await page.getByLabel('Pantalla').selectOption({ label: 'Directorio' });
  await page.getByLabel('Cuenta (correo exacto)').fill(operadorDir);
  await page.getByRole('button', { name: 'Filtrar' }).click();
  const tabla = page.getByRole('table', { name: 'Entradas de la bitácora' });
  await expect(tabla.getByRole('row')).toHaveCount(3); // encabezado + 2 entradas
  await expect(page.getByText(/2 entradas cargadas/)).toBeVisible();

  // Solo eliminaciones.
  await page.getByLabel('Tipo de acción').selectOption('Eliminaciones');
  await page.getByRole('button', { name: 'Filtrar' }).click();
  await expect(tabla.getByRole('row')).toHaveCount(2);
  await page.getByLabel('Tipo de acción').selectOption('');
  await page.getByRole('button', { name: 'Filtrar' }).click();
  await expect(tabla.getByRole('row')).toHaveCount(3);

  // Ver cambios: antes → después con nombres de campo en palabras.
  await page.getByRole('button', { name: /^Ver cambios de ACTUALIZACIÓN/ }).click();
  const dialogo = page.getByRole('dialog');
  await expect(dialogo.getByRole('heading', { name: 'Cambios: ACTUALIZACIÓN' })).toBeVisible();
  const filaSiglas = dialogo.getByRole('row').filter({ hasText: 'Siglas' });
  await expect(filaSiglas).toContainText('ME2E');
  await expect(filaSiglas).toContainText('ME');
  await expect(dialogo.getByRole('row').filter({ hasText: 'uip@me2e.invalid' })).toContainText('(vacío)');
  await dialogo.getByRole('button', { name: 'Cerrar' }).click();
  await page.getByRole('button', { name: /^Ver cambios de ELIMINACIÓN/ }).click();
  await expect(page.getByRole('dialog').getByText('(eliminado)')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();

  // Conteo por tipo del rango filtrado.
  await page.getByRole('button', { name: 'Contar entradas por tipo' }).click();
  const tarjetas = page.getByRole('list', { name: /Entradas por tipo/ });
  await expect(tarjetas.getByRole('listitem').filter({ hasText: 'Eliminaciones' })).toContainText('1');
  await expect(tarjetas.getByRole('listitem').filter({ hasText: 'Actualizaciones' })).toContainText('1');

  if (CAPTURAS) {
    fs.mkdirSync(CAPTURAS, { recursive: true });
    for (const ancho of [1440, 390]) {
      await page.setViewportSize({ width: ancho, height: ancho === 390 ? 844 : 900 });
      await page.screenshot({ path: `${CAPTURAS}/bitacora-${ancho}.png`, fullPage: true });
    }
    await page.setViewportSize({ width: 1280, height: 720 });
  }

  // Exportar: todo el rango filtrado, anotado en la bitácora.
  await page.locator('summary', { hasText: 'Más acciones' }).click();
  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar el rango filtrado (CSV)' }).click()]);
  const texto = fs.readFileSync(await csv.path(), 'utf8');
  expect(texto).toContain('Ministerio E2E (ME2E)');
  await expect.poll(async () => (await logsDe(auditor)).some((l) => l.action === 'EXPORTACIÓN' && l.module === 'bitacora')).toBe(true);
});

test('reautenticación: cambiar una cuenta pide la contraseña si pasaron más de 4 minutos', async ({ page }) => {
  await entrarComo(page, admin);
  // La contraseña ya no es «reciente». El tiempo lo cuenta el servidor, no el reloj del equipo.
  await envejecerContrasena(admin, 5);
  await page.goto('/usuarios/');
  await page.getByRole('button', { name: `Desactivar ${victima}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Desactivar' }).click();
  const reaut = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Confirme su contraseña' }) });
  await expect(reaut).toBeVisible();
  await expect(reaut).toContainText(`Desactivar a ${victima}`);
  await reaut.getByLabel('Contraseña').fill('Incorrecta-999999');
  await reaut.getByRole('button', { name: 'Continuar' }).click();
  await expect(reaut.getByRole('alert')).toContainText('La contraseña no es correcta.');
  await reaut.getByLabel('Contraseña').fill(CLAVE);
  await reaut.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('status').filter({ hasText: `Usuario ${victima} desactivado.` })).toBeVisible({ timeout: 15_000 });
  const uid = await uidDe(victima);
  expect((await db.doc(`pia_users_roles/${uid}`).get()).get('status')).toBe('inactive');
  // Cancelar la reautenticación no cambia nada.
  await envejecerContrasena(admin, 5);
  await page.goto('/usuarios/');
  await page.getByRole('button', { name: `Activar ${victima}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Activar' }).click();
  await page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Confirme su contraseña' }) }).getByRole('button', { name: 'Cancelar' }).click();
  expect((await db.doc(`pia_users_roles/${uid}`).get()).get('status')).toBe('inactive');
  // Ni saltándose el panel: el servidor tampoco acepta el cambio sin la contraseña reciente.
  const version = String((await db.doc(`pia_users_roles/${uid}`).get()).get('updatedAt'));
  for (const [metodo, args] of [
    ['actualizarUsuario', [uid, { estado: 'active' }, version]], ['enviarRestablecimiento', [uid]], ['eliminarUsuario', [uid]],
    ['crearUsuario', [{ email: 'e2e-sin-reautenticar@pruebas.invalid', nombre: 'Sin reautenticar', rol: 'admin', modulos: [] }]]
  ] as const) expect(await operacionDirecta(page, metodo, args), metodo).toBe(403);
  expect((await db.doc(`pia_users_roles/${uid}`).get()).get('status')).toBe('inactive');
  expect((await db.collection('pia_users_roles').where('email', '==', 'e2e-sin-reautenticar@pruebas.invalid').get()).size).toBe(0);
});

test('publicación pendiente guardada: la ve el operador del módulo y desaparece al publicar', async ({ page }) => {
  await db.doc('pia_publicacion_pendiente/directorio').set({ docId: 'directorio', marcado_por: 'otra-cuenta@pruebas.invalid', updatedAt: new Date() });
  await entrarComo(page, operadorDir);
  const aviso = page.locator('[data-prueba="publicacion-pendiente"]');
  await expect(aviso).toContainText('Directorio');
  await expect(aviso).toContainText('otra-cuenta@pruebas.invalid');
  await aviso.getByRole('button', { name: 'Reintentar publicación' }).click();
  await expect(aviso).toHaveCount(0, { timeout: 15_000 });
  expect((await db.doc('pia_publicacion_pendiente/directorio').get()).exists).toBe(false);
});
