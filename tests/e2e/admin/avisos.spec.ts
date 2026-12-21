// Avisos (toasts) a cualquier ancho (Avisos.tsx): tras guardar, el aviso se ve (es el elemento de arriba
// en su propio centro y está dentro de la ventana), cabe en la franja reservada de la barra superior y no
// tapa ningún botón visible de la tabla ni de un diálogo. La página no se mueve: los controles están en
// el mismo lugar antes, durante y después del aviso. Si se abre un diálogo mientras se ve, el aviso pasa
// arriba dentro del diálogo.
// Con PIA_E2E_CAPTURAS=<carpeta> guarda una captura por ancho (revisión visual).
// Los registros creados se borran y el directorio se restaura en afterAll (la semilla queda igual).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { crearCuenta, db, ingresar, limpiar, respaldar } from './apoyo-admin';

const ANCHOS = [390, 768, 1024, 1366, 1920] as const;
const COLECCIONES = ['pia_directorio_acceso', 'pia_directorio_enlaces'];
const respaldo = new Map<string, Set<string>>();
const CAPTURAS = process.env.PIA_E2E_CAPTURAS;
const sufijo = Date.now().toString(36);

test.describe.configure({ mode: 'serial' });

let operador = '';

test.beforeAll(async () => {
  test.setTimeout(60_000);
  for (const c of COLECCIONES) respaldo.set(c, new Set((await db.collection(c).get()).docs.map((d) => d.id)));
  await respaldar('published_data/directorio');
  operador = await crearCuenta('avisos-dir', 'data_operator', ['directorio']);
  if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  for (const [c, ids] of respaldo) {
    for (const d of (await db.collection(c).get()).docs) if (!ids.has(d.id)) await d.ref.delete();
  }
  await limpiar();
});

/** El aviso: visible, dentro de la ventana, arriba de todo en su centro y sin tocar botones ajenos. */
async function avisoBienPuesto(aviso: Locator, ambito: Locator) {
  await expect(aviso).toBeVisible();
  const r = await aviso.evaluate((el, selectorBotones) => {
    const caja = el.getBoundingClientRect();
    const centro = document.elementFromPoint(caja.left + caja.width / 2, caja.top + caja.height / 2);
    // Con un diálogo modal abierto, lo de fuera queda inerte detrás del fondo: cuentan sus botones.
    const raiz = el.closest('dialog[open]') ?? document;
    const franja = el.closest('dialog[open]') ? null : el.closest('.barra-superior > .zona-avisos')?.getBoundingClientRect();
    const cortan = (o: DOMRect) => o.left < caja.right - 1 && o.right > caja.left + 1 && o.top < caja.bottom - 1 && o.bottom > caja.top + 1;
    // Un botón cuenta si el aviso lo cruza y, sin el aviso, se vería (su centro es suyo): los que pasan
    // por debajo de la barra superior fija al desplazarse no están a la vista de todos modos.
    const candidatos = [...raiz.querySelectorAll<HTMLElement>(selectorBotones)]
      .filter((b) => !el.contains(b) && b.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }))
      .filter((b) => { const o = b.getBoundingClientRect(); return o.width > 0 && o.height > 0 && cortan(o); });
    const antes = (el as HTMLElement).style.visibility;
    (el as HTMLElement).style.visibility = 'hidden';
    const cruces = candidatos.filter((b) => {
      const o = b.getBoundingClientRect();
      const c = document.elementFromPoint(o.left + o.width / 2, o.top + o.height / 2);
      return !!c && b.contains(c);
    }).map((b) => b.getAttribute('aria-label') ?? b.textContent?.trim() ?? b.tagName);
    (el as HTMLElement).style.visibility = antes;
    return {
      arriba: !!centro && el.contains(centro),
      dentro: caja.top >= 0 && caja.left >= 0 && caja.bottom <= window.innerHeight && caja.right <= window.innerWidth,
      enFranja: !franja || (caja.top >= franja.top - 1 && caja.bottom <= franja.bottom + 1 && caja.left >= franja.left - 1 && caja.right <= franja.right + 1),
      cruces
    };
  }, 'button, a.boton, [role="tab"], input, select');
  expect(r.arriba, 'el aviso es el elemento de arriba en su centro').toBe(true);
  expect(r.dentro, 'el aviso está dentro de la ventana').toBe(true);
  expect(r.enFranja, 'el aviso cabe en la franja reservada de la barra superior').toBe(true);
  expect(r.cruces, 'el aviso no tapa controles').toEqual([]);
  await expect(ambito).toBeVisible();
}

/** Posición (en la página) de cada control visible del contenido: para comprobar que nada se mueve. */
async function posiciones(page: Page): Promise<string[]> {
  return page.evaluate(() => [...document.querySelectorAll<HTMLElement>('main button, main a, main input, main select, main [role="tab"], main h1')]
    .filter((e) => e.checkVisibility())
    .map((e) => { const o = e.getBoundingClientRect(); return `${e.tagName}:${Math.round(o.top + window.scrollY)},${Math.round(o.left)}`; }));
}

for (const ancho of ANCHOS) {
  test(`aviso de guardado a ${ancho} px: visible, arriba y sin tapar botones (y se quita al abrir un diálogo)`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: ancho < 768 ? 844 : 900 });
    await ingresar(page, operador);
    await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
    await page.goto('/directorio/');
    await expect(page.getByRole('heading', { name: 'Directorio de Acceso al Ejecutivo' })).toBeVisible();

    const nombre = `Avisos E2E ${ancho} ${sufijo}`;
    await page.getByRole('button', { name: 'Nuevo registro' }).click();
    const dialogo = page.getByRole('dialog');
    await dialogo.getByLabel('Nombre de la institución').fill(nombre);
    await dialogo.getByLabel('Siglas').fill('AE2E');
    await dialogo.getByLabel('Tipo de dependencia').selectOption('Secretarías');
    await dialogo.getByLabel('Correo electrónico (UIP)').fill('uip@e2e.invalid');
    await dialogo.getByRole('button', { name: 'Guardar' }).click();
    await expect(dialogo).toBeHidden();

    const aviso = page.locator('.aviso').filter({ hasText: nombre });
    await expect(aviso).toBeVisible();
    if (CAPTURAS) await page.screenshot({ path: join(CAPTURAS, `aviso-${ancho}.png`) });
    await avisoBienPuesto(aviso, page.getByRole('main'));

    // Se abre un diálogo mientras el aviso de éxito se ve: el aviso se quita (ronda 6: quedaba sobre el
    // título del diálogo, que trata de otra cosa). Un aviso de error sí pasa al diálogo (Avisos.tsx).
    await page.getByRole('button', { name: 'Nuevo registro' }).click();
    await expect(dialogo).toBeVisible();
    await expect(page.locator('.aviso')).toHaveCount(0);
    if (CAPTURAS) await page.screenshot({ path: join(CAPTURAS, `aviso-${ancho}-dialogo.png`) });
    await dialogo.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialogo).toBeHidden();
    await expect(page.locator('.aviso')).toHaveCount(0);

    // Sin desplazamiento: los controles están en el mismo lugar antes, durante y después del aviso.
    await page.getByLabel(/^Buscar por/).fill(nombre);
    const editar = page.getByRole('button', { name: `Editar ${nombre}` });
    await expect(editar).toBeVisible();
    // La fila editada puede cambiar de alto con el teléfono nuevo: «antes» compara lo que está encima.
    const topeFila = await editar.evaluate((e) => (e.closest('tr, li, article') ?? e).getBoundingClientRect().top + scrollY);
    const encima = (p: string[]) => p.filter((x) => Number(x.split(':')[1]!.split(',')[0]) < topeFila);
    const antes = await posiciones(page);
    await editar.click();
    await dialogo.getByLabel('Teléfono').fill(`2222-${String(ancho).padStart(4, '0')}`);
    await dialogo.getByRole('button', { name: 'Guardar' }).click();
    await expect(dialogo).toBeHidden();
    const avisoEdicion = page.locator('.aviso').filter({ hasText: nombre });
    await expect(avisoEdicion).toBeVisible();
    // La lista se vuelve a leer tras guardar: esperar a que la fila muestre el teléfono nuevo antes de
    // medir (si no, el ancho de la columna cambiaba después y parecía que el aviso movía los botones).
    await expect(page.getByRole('main').getByText(`2222-${String(ancho).padStart(4, '0')}`)).toBeVisible();
    const durante = await posiciones(page);
    expect(encima(durante), 'nada se mueve al aparecer el aviso').toEqual(encima(antes));
    if (CAPTURAS) await page.screenshot({ path: join(CAPTURAS, `aviso-${ancho}-edicion.png`) });
    await avisoBienPuesto(avisoEdicion, page.getByRole('main'));
    await avisoEdicion.getByRole('button', { name: 'Cerrar aviso' }).click();
    await expect(avisoEdicion).toHaveCount(0);
    expect(await posiciones(page), 'nada se mueve al irse el aviso').toEqual(durante);
  });
}

test('el aviso dura unos 5 s y se puede cerrar', async ({ page }) => {
  await ingresar(page, operador);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.goto('/directorio/');
  const nombre = `Avisos E2E duración ${sufijo}`;
  await page.getByRole('button', { name: 'Nuevo registro' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByLabel('Nombre de la institución').fill(nombre);
  await dialogo.getByLabel('Siglas').fill('AE2D');
  await dialogo.getByLabel('Tipo de dependencia').selectOption('Secretarías');
  await dialogo.getByLabel('Correo electrónico (UIP)').fill('uip@e2e.invalid');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  const aviso = page.locator('.aviso').filter({ hasText: nombre });
  await expect(aviso).toBeVisible();
  await page.waitForTimeout(3500);
  await expect(aviso).toBeVisible();
  await aviso.getByRole('button', { name: 'Cerrar aviso' }).click();
  await expect(aviso).toHaveCount(0);
  expect((await db.collection('pia_directorio_acceso').where('nombre_institucion', '==', nombre).get()).size).toBe(1);
});

test('a 390 px con la página desplazada, el aviso no mueve el contenido ni tapa la fila editada', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ingresar(page, operador);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.goto('/directorio/');
  const nombre = `Avisos E2E 390 ${sufijo}`;
  await page.getByLabel(/^Buscar por/).fill(nombre);
  const editar = page.getByRole('button', { name: `Editar ${nombre}` });
  // La fila queda justo bajo la barra superior (con su franja de avisos).
  await editar.evaluate((b) => {
    const barra = document.querySelector('.barra-superior')?.getBoundingClientRect().bottom ?? 0;
    window.scrollBy(0, b.getBoundingClientRect().top - barra - 4);
  });
  const antes = await posiciones(page);
  await editar.click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByLabel('Teléfono').fill('2222-0000');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  const aviso = page.locator('.aviso').filter({ hasText: nombre });
  await expect(aviso).toBeVisible();
  if (CAPTURAS) await page.screenshot({ path: join(CAPTURAS, 'aviso-390-desplazado.png') });
  await avisoBienPuesto(aviso, page.getByRole('main'));
  expect(await posiciones(page), 'nada se mueve al aparecer el aviso').toEqual(antes);
  await expect(editar).toBeInViewport();
});

// Ronda 7: un aviso de ERROR sigue al abrir un formulario; ocupa su lugar arriba del diálogo y empuja
// el título hacia abajo (superpuesto lo tapaba). El error se provoca borrando el registro mientras se edita
// (por eso va al final: las pruebas anteriores usan ese registro).
test('un aviso de error que sigue al abrir un formulario no tapa su título (390 px)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ingresar(page, operador);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.goto('/directorio/');
  const nombre = `Avisos E2E 390 ${sufijo}`;
  await page.getByLabel(/^Buscar por/).fill(nombre);
  await page.getByRole('button', { name: `Editar ${nombre}` }).click();
  const dialogo = page.getByRole('dialog');
  await expect(dialogo).toBeVisible();
  await dialogo.getByLabel('Teléfono').fill('2222-0007');
  for (const d of (await db.collection('pia_directorio_acceso').where('nombre_institucion', '==', nombre).get()).docs) await d.ref.delete();
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.locator('.aviso-error')).toBeVisible();

  await page.getByRole('button', { name: 'Nuevo registro' }).click();
  await expect(dialogo).toBeVisible();
  const aviso = dialogo.locator('.aviso-error');
  await expect(aviso).toBeVisible();
  const titulo = dialogo.getByRole('heading', { level: 2 }).first();
  await expect(titulo).toBeVisible();
  const a = (await aviso.boundingBox())!;
  const t = (await titulo.boundingBox())!;
  expect(a.y + a.height, 'el aviso termina antes del título').toBeLessThanOrEqual(t.y + 1);
  await avisoBienPuesto(aviso, dialogo);
  if (CAPTURAS) await page.screenshot({ path: join(CAPTURAS, 'aviso-error-390-dialogo.png') });
  await aviso.getByRole('button', { name: 'Cerrar aviso' }).click();
  await expect(aviso).toHaveCount(0);
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
});
