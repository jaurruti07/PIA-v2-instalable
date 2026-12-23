// Con correo configurado en el servidor (PIA_SMTP_URL; solo el lote «panel-2», tests/e2e/servidores.ts): el
// enlace de la contraseña llega al buzón de la persona. El servidor de correo es de mentira y vive en esta
// prueba: recibe por SMTP en el puerto que el servidor tiene configurado. Sin él, el envío falla de verdad.
import { randomBytes } from 'node:crypto';
import { createServer, type Server } from 'node:net';
import { expect, test, type Page } from '@playwright/test';
import { MENSAJES_SESION } from '../../../packages/datos/src/admin/sesion';
import { LOTES, REMITENTE, origenPanel } from '../lotes';
import { crearCuenta, ingresar, limpiar } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

interface Mensaje { de: string; para: string; cuerpo: string }
const buzon: Mensaje[] = [];
let correo: Server | null = null;

/** Lo mínimo de SMTP para recibir mensajes. */
function escucharCorreo(): Promise<Server> {
  const s = createServer((c) => {
    let pendiente = '';
    let datos: string | null = null;
    let m: Mensaje = { de: '', para: '', cuerpo: '' };
    c.setEncoding('utf8');
    c.on('error', () => undefined);
    c.write('220 pruebas\r\n');
    c.on('data', (t: string) => {
      pendiente += t;
      for (let i = pendiente.indexOf('\r\n'); i >= 0; i = pendiente.indexOf('\r\n')) {
        const linea = pendiente.slice(0, i);
        pendiente = pendiente.slice(i + 2);
        if (datos !== null) {
          if (linea !== '.') { datos += `${linea}\n`; continue; }
          buzon.push({ ...m, cuerpo: datos });
          datos = null;
          m = { de: '', para: '', cuerpo: '' };
          c.write('250 recibido\r\n');
          continue;
        }
        const direccion = /<(.*)>/.exec(linea)?.[1] ?? '';
        if (/^MAIL FROM/i.test(linea)) m.de = direccion;
        if (/^RCPT TO/i.test(linea)) m.para = direccion;
        if (/^DATA/i.test(linea)) datos = '';
        c.write(/^DATA/i.test(linea) ? '354 siga\r\n' : /^QUIT/i.test(linea) ? '221 adios\r\n' : '250 bien\r\n');
      }
    });
  });
  return new Promise((listo, error) => {
    s.once('error', error);
    s.listen(LOTES.panel2.puertoCorreo, '127.0.0.1', () => { listo(s); });
  });
}

/** El cuerpo legible: sin la codificación «quoted-printable» del correo. */
const legible = (m: Mensaje) => Buffer.from(
  m.cuerpo.replace(/=\n/g, '').replace(/=([0-9A-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))), 'latin1'
).toString('utf8');
const enlaceDe = (m: Mensaje) => new RegExp(`${origenPanel(LOTES.panel2)}/definir-contrasena/#token=[A-Za-z0-9_-]+`).exec(legible(m))?.[0] ?? '';

let admin = '';
let persona = '';

test.beforeAll(async () => {
  correo = await escucharCorreo();
  [admin, persona] = await Promise.all([crearCuenta('correo-admin', 'admin'), crearCuenta('correo-persona', 'data_operator', ['directorio'])]);
});
const cerrarCorreo = () => new Promise<void>((listo) => { if (correo) correo.close(() => { listo(); }); else listo(); correo = null; });
test.afterAll(async () => {
  await cerrarCorreo();
  await limpiar();
});

const inicio = (page: Page) => page.getByRole('heading', { name: 'Mi trabajo', level: 1 });

async function pedirDesdeIngreso(page: Page, email: string) {
  await page.goto('/ingresar/');
  await page.getByRole('button', { name: '¿Olvidó su contraseña?' }).click();
  await page.getByLabel('Correo institucional').fill(email);
  await page.getByRole('button', { name: 'Enviar enlace' }).click();
  await expect(page.getByRole('status').filter({ hasText: MENSAJES_SESION.restablecer })).toBeVisible();
}

test('«¿Olvidó su contraseña?»: el enlace llega por correo y con él define una nueva', async ({ page }) => {
  await pedirDesdeIngreso(page, persona);
  await expect.poll(() => buzon.length).toBe(1);
  const [m] = buzon;
  expect(m).toMatchObject({ de: REMITENTE, para: persona });
  expect(legible(m!)).toContain('vence en 1 hora');
  await page.goto(enlaceDe(m!));
  const clave = `Correo-${randomBytes(9).toString('hex')}-3m`;
  await page.getByRole('textbox', { name: 'Nueva contraseña', exact: true }).fill(clave);
  await page.getByLabel('Confirmar nueva contraseña').fill(clave);
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(page.getByRole('heading', { name: 'Contraseña guardada' })).toBeVisible();
  await ingresar(page, persona, clave);
  await expect(inicio(page)).toBeVisible();
});

test('un correo que no es usuario: la misma respuesta en pantalla y ningún envío', async ({ page }) => {
  const antes = buzon.length;
  await pedirDesdeIngreso(page, `nadie-${Date.now()}@pruebas.invalid`);
  await page.waitForTimeout(1_000);
  expect(buzon.length).toBe(antes);
});

test('desde «Usuarios»: el enlace va por correo y no se muestra; si el correo falla, se muestra para entregarlo a mano', async ({ page }) => {
  await ingresar(page, admin);
  await expect(inicio(page)).toBeVisible();
  await page.goto('/usuarios/');
  const antes = buzon.length;
  const enviar = async () => {
    await page.getByRole('button', { name: `Restablecer contraseña de ${persona}` }).click();
    await page.getByRole('dialog', { name: 'Restablecer contraseña' }).getByRole('button', { name: 'Enviar enlace' }).click();
    return page.getByRole('dialog', { name: 'Enlace para restablecer la contraseña' });
  };
  let resultado = await enviar();
  await expect(resultado.locator('[data-prueba="correo-enviado"]')).toBeVisible();
  await expect(resultado.getByLabel('Enlace de un solo uso para definir la contraseña')).toHaveCount(0);
  expect(buzon.length).toBe(antes + 1);
  expect(buzon.at(-1)?.para).toBe(persona);
  expect(enlaceDe(buzon.at(-1)!)).not.toBe('');
  await resultado.getByRole('button', { name: 'Listo' }).click();

  await cerrarCorreo();
  resultado = await enviar();
  await expect(resultado.locator('[data-prueba="correo-no-enviado"]')).toBeVisible();
  await expect(resultado.getByLabel('Enlace de un solo uso para definir la contraseña')).toHaveValue(/#token=/);
});
