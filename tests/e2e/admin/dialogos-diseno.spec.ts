// Diseño de los diálogos de alta y edición de todos los módulos, a 1366×768, 390×844 y con el
// navegador a 200 % (760×640, deviceScaleFactor 2). Defecto que esto atrapa (Métricas, «Ícono»): la
// galería de íconos apilada en una franja de una fila (una clase CSS de las tarjetas del Inicio,
// `tarjeta-icono`, con position: absolute, pisaba la de las opciones), la casilla «Visible en la
// portada» estirada a todo el ancho sin su etiqueta y contadores de caracteres en campos numéricos.
// En cada diálogo:
// (a) ningún par de controles se encima (cajas que se cruzan);
// (b) cada opción de un selector (radiogroup) cabe entera en su contenedor al desplazarse hasta ella y
//     mide al menos 24×24;
// (c) cada control del formulario tiene una etiqueta visible dentro del diálogo;
// (d) el diálogo no es más ancho que la ventana y «Guardar» y «Cancelar» se ven enteros.
// No guarda nada: abre y cierra con «Cancelar». Con PIA_E2E_CAPTURAS=<carpeta> guarda el formulario
// de Métricas en los tres tamaños.
import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { loteActual } from '../base';
import { origenPanel } from '../lotes';
import { crearCuenta, ingresar, limpiar } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

const CAPTURAS = process.env.PIA_E2E_CAPTURAS;

const VISTAS = [
  { nombre: '1366', viewport: { width: 1366, height: 768 }, escala: 1 },
  { nombre: '390', viewport: { width: 390, height: 844 }, escala: 3 },
  { nombre: 'zoom 200 %', viewport: { width: 760, height: 640 }, escala: 2 }
] as const;

/** Pantalla, botón de alta (o null) y si se prueba también «Editar» de la primera fila. */
const FORMULARIOS: readonly { ruta: string; alta: RegExp | null; editar: boolean; antes?: (page: Page) => Promise<void> }[] = [
  { ruta: '/vehiculos/', alta: /^Nuevo vehículo/, editar: true, antes: async (page) => { await page.getByRole('button', { name: /^Buscar$/ }).click(); } },
  { ruta: '/vehiculos/instituciones/', alta: /^Nueva institución/, editar: true },
  { ruta: '/directorio/', alta: /^Nuevo registro/, editar: true },
  { ruta: '/canales/', alta: /^Nuevo registro/, editar: true },
  { ruta: '/tableros/', alta: /^Nuevo tablero/, editar: true },
  { ruta: '/riesgo/', alta: /^Nueva institución/, editar: true },
  { ruta: '/metricas/', alta: /^Nueva métrica/, editar: true },
  { ruta: '/usuarios/', alta: null, editar: true }
];

let email = '';

test.beforeAll(async () => {
  email = await crearCuenta('dialogos-diseno', 'admin', []);
});

test.afterAll(async () => {
  await limpiar();
});

/** Fallas de diseño del diálogo abierto (a–d). */
async function revisarDialogo(page: Page, contexto: string): Promise<string[]> {
  // (b) primero: se desplaza hasta cada opción de los selectores.
  const fallasOpciones = await page.evaluate(async (ctx) => {
    const fallas: string[] = [];
    const d = document.querySelector('dialog[open]');
    if (!d) return [`${ctx}: no hay diálogo abierto`];
    for (const grupo of d.querySelectorAll('[role="radiogroup"]')) {
      for (const op of grupo.children) {
        op.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        await new Promise((r) => requestAnimationFrame(r));
        const r = op.getBoundingClientRect();
        const c = grupo.getBoundingClientRect();
        const nombre = (op.textContent ?? '').trim() || op.getAttribute('title') || '?';
        if (r.width < 24 || r.height < 24) fallas.push(`${ctx}: la opción «${nombre}» mide ${Math.round(r.width)}×${Math.round(r.height)}`);
        if (r.top < c.top - 1 || r.bottom > c.bottom + 1 || r.left < c.left - 1 || r.right > c.right + 1) fallas.push(`${ctx}: la opción «${nombre}» no cabe en su galería`);
      }
    }
    return fallas;
  }, contexto);
  const fallas = await page.evaluate((ctx) => {
    const fallas: string[] = [];
    const d = document.querySelector('dialog[open]');
    if (!d) return [`${ctx}: no hay diálogo abierto`];
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const caja = d.getBoundingClientRect();
    const visible = (e: Element) => e instanceof HTMLElement && e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && e.getBoundingClientRect().width > 0;
    const soloLectores = (e: Element) => e.closest('.solo-lectores') !== null;
    // (d) ancho y botones del pie.
    if (caja.right > vw + 1 || caja.left < -1) fallas.push(`${ctx}: el diálogo (${Math.round(caja.left)}–${Math.round(caja.right)}) es más ancho que la ventana (${vw})`);
    if (d.scrollWidth > d.clientWidth + 1) fallas.push(`${ctx}: el contenido del diálogo se sale por el costado`);
    for (const nombre of ['Guardar', 'Cancelar']) {
      const b = [...d.querySelectorAll('button')].find((x) => x.textContent?.trim() === nombre);
      if (!b) { if (nombre === 'Cancelar') fallas.push(`${ctx}: sin «${nombre}»`); continue; }
      const r = b.getBoundingClientRect();
      if (r.left < -1 || r.right > Math.min(vw, caja.right) + 1 || r.top < -1 || r.bottom > vh + 1) fallas.push(`${ctx}: «${nombre}» no se ve entero`);
    }
    // (a) controles que se enciman (el pie fijo se desplaza sobre el contenido: no se compara con él).
    const controles = [...d.querySelectorAll('input:not([type="hidden"]), select, textarea, button, a[href], [role="radiogroup"] > label')]
      .filter((e) => visible(e) && !soloLectores(e));
    // Caja a la vista: recortada por los contenedores con desplazamiento (la galería de íconos), así
    // una opción oculta por el desplazamiento no «se encima» con lo que está fuera de la galería.
    const recortada = (e: Element) => {
      const r = e.getBoundingClientRect();
      let { left, top, right, bottom } = r;
      for (let p = e.parentElement; p && p !== d; p = p.parentElement) {
        const o = getComputedStyle(p);
        if (o.overflowX === 'visible' && o.overflowY === 'visible') continue;
        const c = p.getBoundingClientRect();
        left = Math.max(left, c.left); top = Math.max(top, c.top); right = Math.min(right, c.right); bottom = Math.min(bottom, c.bottom);
      }
      return right - left > 1 && bottom - top > 1 ? { left, top, right, bottom } : null;
    };
    const nombre = (e: Element) => (e.getAttribute('aria-label') || e.textContent?.trim() || (e instanceof HTMLInputElement && e.labels?.[0]?.textContent?.trim()) || e.getAttribute('name') || e.tagName).slice(0, 40);
    for (let i = 0; i < controles.length; i++) {
      for (let j = i + 1; j < controles.length; j++) {
        const x = controles[i]!;
        const y = controles[j]!;
        if (x.contains(y) || y.contains(x)) continue;
        if (Boolean(x.closest('.dialogo-pie')) !== Boolean(y.closest('.dialogo-pie'))) continue;
        const a = recortada(x);
        const b = recortada(y);
        if (!a || !b) continue;
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) fallas.push(`${ctx}: se enciman «${nombre(x)}» y «${nombre(y)}»`);
      }
    }
    // (c) etiqueta visible dentro del diálogo.
    for (const c of d.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input:not([type="hidden"]), select, textarea')) {
      if (!visible(c) && !soloLectores(c)) continue;
      const etiquetas = [...(c.labels ?? [])];
      for (const id of (c.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean)) {
        const e = document.getElementById(id);
        if (e) etiquetas.push(e as HTMLLabelElement);
      }
      const ok = etiquetas.some((l) => {
        if (!visible(l) || soloLectores(l) || !(l.textContent ?? '').trim()) return false;
        const r = l.getBoundingClientRect();
        return r.left >= caja.left - 1 && r.right <= caja.right + 1;
      });
      if (!ok) fallas.push(`${ctx}: el control «${c.name || c.id || c.type}» no tiene etiqueta visible en el diálogo`);
    }
    return fallas;
  }, contexto);
  return [...fallasOpciones, ...fallas];
}

async function cerrar(page: Page): Promise<void> {
  await page.locator('dialog[open]').getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
}

for (const v of VISTAS) {
  test(`diálogos de alta y edición sin controles encimados, con etiquetas y dentro de la ventana (${v.nombre})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const contexto = await browser.newContext({ viewport: v.viewport, deviceScaleFactor: v.escala, baseURL: origenPanel(loteActual()) });
    const page = await contexto.newPage();
    try {
      await ingresar(page, email);
      await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible({ timeout: 20_000 });
      const fallas: string[] = [];
      for (const f of FORMULARIOS) {
        await page.goto(f.ruta);
        await expect(page.getByRole('status').filter({ hasText: /^Cargando…$/ })).toHaveCount(0, { timeout: 20_000 });
        if (f.alta) {
          await page.locator('main').getByRole('button', { name: f.alta }).first().click();
          await expect(page.locator('dialog[open]')).toBeVisible();
          fallas.push(...await revisarDialogo(page, `${f.ruta} alta (${v.nombre})`));
          if (CAPTURAS && f.ruta === '/metricas/') {
            fs.mkdirSync(CAPTURAS, { recursive: true });
            await page.locator('dialog[open] .galeria-iconos').scrollIntoViewIfNeeded();
            await page.screenshot({ path: path.join(CAPTURAS, `metrica-alta-${v.nombre.replace(/\W+/g, '')}.png`) });
          }
          await cerrar(page);
        }
        if (f.editar) {
          await f.antes?.(page);
          const editar = page.locator('main').getByRole('button', { name: /^Editar/ }).first();
          await expect(editar, `${f.ruta}: sin «Editar»`).toBeVisible({ timeout: 10_000 });
          await editar.click();
          await expect(page.locator('dialog[open]')).toBeVisible();
          fallas.push(...await revisarDialogo(page, `${f.ruta} edición (${v.nombre})`));
          await cerrar(page);
        }
      }
      expect(fallas).toEqual([]);
    } finally {
      await contexto.close();
    }
  });
}

test('Métricas: los campos numéricos no llevan contador de caracteres; la casilla «Visible en la portada» tiene su etiqueta', async ({ page }) => {
  await ingresar(page, email);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible({ timeout: 20_000 });
  await page.goto('/metricas/');
  await page.locator('main').getByRole('button', { name: /^Nueva métrica/ }).click();
  const d = page.locator('dialog[open]');
  for (const etiqueta of ['Valor', 'Posición']) {
    const campo = d.getByLabel(etiqueta, { exact: false }).first();
    const descrito = (await campo.getAttribute('aria-describedby')) ?? '';
    expect(descrito, etiqueta).not.toMatch(/-cuenta/);
  }
  await expect(d.getByRole('checkbox', { name: 'Visible en la portada' })).toBeVisible();
  const caja = await d.getByRole('checkbox', { name: 'Visible en la portada' }).boundingBox();
  expect(caja!.width).toBeLessThan(40);
  await expect(d.getByRole('radiogroup')).toBeVisible();
  // Con teclado: las flechas cambian el ícono elegido (radios nativos).
  await d.getByRole('radio').first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(d.getByRole('radio').nth(1)).toBeChecked();
  await d.getByRole('button', { name: 'Cancelar', exact: true }).click();
  const descartar = page.getByRole('button', { name: 'Descartar cambios' });
  if (await descartar.isVisible().catch(() => false)) await descartar.click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});
