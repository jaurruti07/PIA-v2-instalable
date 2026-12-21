// Recorridos guiados del panel («Cómo funciona esta pantalla», components/Recorrido.tsx), contra los
// emuladores:
// - se abre solo la primera vez que la cuenta entra a una pantalla, y nunca más (aunque se recargue);
//   si la persona ya empezó a trabajar (clic o tecla), no se abre: el botón lleva la marca «Nuevo»;
// - se reabre con el botón del encabezado y desde la Ayuda (?recorrido=1), cuantas veces se quiera;
//   «Todas las opciones» (botón al lado, ?recorrido=completo o el último paso del esencial) abre el
//   recorrido completo; el esencial tiene como máximo 8 pasos;
// - el foco queda atrapado en el globo (Tab y Mayús+Tab), vuelve al botón que lo abrió (o al botón del
//   recorrido si se abrió solo) y Atrás del navegador solo cierra el recorrido;
// - en cada paso de cada pantalla, a 390×844, 768×1024, 844×390 y 1366×768, el control señalado queda
//   al menos 80 % a la vista, bajo la barra superior fija y sin el globo encima; los pasos sin control
//   son explicaciones centradas sin recuadro;
// - con teclado se llega a todos los pasos (Siguiente enfocado, Enter, ←/→, Esc), el progreso dice
//   «N de M» y el contenido es el de apps/admin/src/lib/ayuda.ts para el rol y los módulos de la cuenta;
// - el control que señala cada paso existe en la pantalla (salvo los pasos marcados `opcional`), para
//   administración y para un operador limitado;
// - axe sin hallazgos graves con el recorrido abierto; no se abre con cambios sin guardar.
// Las demás pruebas del panel entran con los recorridos ya vistos (playwright.config.ts e ingresar()).
// Con PIA_E2E_CAPTURAS=<carpeta> guarda capturas de los recorridos de Inicio, Vehículos, Directorio y
// Visitas a 1366 y 390 px (revisión visual).
import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import type { Pantalla, PerfilOperador } from '../../../packages/datos/src/admin/permisos';
import { puedeVerPantalla } from '../../../packages/datos/src/admin/permisos';
import { AYUDA_PANTALLAS, recorridoVisible, type ModoRecorrido } from '../../../apps/admin/src/lib/ayuda';
import { cargarReglasVisitas, darAccesoVisitas, respaldarAcceso } from '../rtdb';
import { revisarSeguimiento } from '../seguimiento-recorrido';
import { CLAVE_RECORRIDOS_AUTOMATICOS, crearCuenta, db, ingresar, limpiar } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

const CAPTURAS = process.env.PIA_E2E_CAPTURAS;
const TELEFONO = { width: 390, height: 844 };
/** Tamaños en que cada paso debe dejar su control a la vista (teléfono, tableta, teléfono apaisado, escritorio). */
const VISTAS_UBICACION = [TELEFONO, { width: 768, height: 1024 }, { width: 844, height: 390 }, { width: 1366, height: 768 }] as const;
const MODOS: readonly ModoRecorrido[] = ['esencial', 'completo'];

/** Ruta de cada pantalla (las mismas de apps/admin/src/lib/rutas.ts). */
const RUTA: Readonly<Partial<Record<Pantalla, string>>> = {
  tablero: '/', vehiculos: '/vehiculos/', 'vehiculos-instituciones': '/vehiculos/instituciones/', directorio: '/directorio/',
  canales: '/canales/', tableros: '/tableros/', riesgo: '/riesgo/', metricas: '/metricas/', paginas: '/paginas/', textos: '/textos/',
  apariencia: '/apariencia/', 'guia-multilingue': '/guia-multilingue/', usuarios: '/usuarios/', bitacora: '/bitacora/',
  visitas: '/visitas/', 'guia-tecnica': '/guia-tecnica/', cuenta: '/cuenta/contrasena/'
};

interface Cuenta { email: string; perfil: PerfilOperador }
const cuentas: Record<'admin' | 'operador', Cuenta> = {} as Record<'admin' | 'operador', Cuenta>;
let restaurarAcceso: (() => Promise<void>) | null = null;

test.beforeAll(async () => {
  test.setTimeout(60_000);
  for (const [clave, rol, modulos] of [['admin', 'admin', []], ['operador', 'data_operator', ['vehiculos', 'directorio']]] as const) {
    const email = await crearCuenta(`recorrido-${clave}`, rol, [...modulos]);
    const q = await db.collection('pia_users_roles').where('email', '==', email).limit(1).get();
    const uid = q.docs[0]!.id;
    cuentas[clave] = { email, perfil: { uid, email, nombre: clave, rol, modulos: [...modulos], estado: 'active', indiceOperador: 1 } };
  }
  await cargarReglasVisitas();
  restaurarAcceso = await respaldarAcceso();
  await darAccesoVisitas(cuentas.admin.perfil.uid, 'admin');
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  await restaurarAcceso?.();
  await limpiar();
});

/** Entra con los recorridos automáticos encendidos (como una cuenta nueva en un navegador nuevo). */
async function entrar(page: Page, cuenta: Cuenta, automaticos = true): Promise<void> {
  // El storageState del proyecto los apaga ('no'): aquí se encienden en cada carga.
  if (automaticos) await page.addInitScript((k) => { localStorage.setItem(k, 'si'); }, CLAVE_RECORRIDOS_AUTOMATICOS);
  await ingresar(page, cuenta.email);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
}

const recorrido = (page: Page) => page.locator('[data-prueba="recorrido"]');

async function sinCargando(page: Page) {
  await expect(page.getByRole('status').filter({ hasText: /^Cargando…$/ })).toHaveCount(0, { timeout: 20_000 });
}

/** Espera a que el paso actual termine de buscar su control y devuelve el estado (encontrada/opcional/falta). */
async function estadoPaso(dlg: Locator): Promise<string> {
  await expect(dlg).not.toHaveAttribute('data-ancla', 'buscando', { timeout: 6_000 });
  return (await dlg.getAttribute('data-ancla')) ?? '';
}

/** Espera a que el desplazamiento y el foco del recorrido dejen de moverse. */
async function quieto(page: Page): Promise<void> {
  const foto = () => page.evaluate(() => `${scrollY}|${JSON.stringify(document.querySelector('.recorrido-foco')?.getBoundingClientRect())}`);
  let antes = '';
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(150);
    const ahora = await foto();
    if (ahora === antes) return;
    antes = ahora;
  }
}

/**
 * Ubicación del paso: el control señalado queda al menos 80 % a la vista dentro de la zona útil (bajo
 * la barra superior fija), el recuadro no queda bajo la barra ni bajo el globo, el globo cabe en la
 * ventana y la página no se ensancha. Un control más alto que la zona libre (una tabla entera) debe
 * ocupar al menos el 80 % de esa zona. Sin control: explicación centrada, sin recuadro.
 */
async function revisarUbicacion(page: Page, contexto: string): Promise<string[]> {
  return page.evaluate((ctx) => {
    const fallas: string[] = [];
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const foco = document.querySelector('.recorrido-foco');
    const globo = document.querySelector('.recorrido-globo');
    const objetivo = document.querySelector('[data-recorrido-objetivo]');
    const barra = document.querySelector('.barra-superior');
    // Un control dentro de la barra fija (la ruta de navegación en el teléfono) no queda «bajo» ella.
    const tope = barra && getComputedStyle(barra).position === 'sticky' && !(objetivo && barra.contains(objetivo)) ? barra.getBoundingClientRect().bottom : 0;
    if (document.documentElement.scrollWidth > vw + 1) fallas.push(`${ctx}: la página se ensancha (${document.documentElement.scrollWidth}px)`);
    if (!foco || !globo) return [...fallas, `${ctx}: sin recuadro o sin globo`];
    const b = globo.getBoundingClientRect();
    if (b.left < -1 || b.right > vw + 1 || b.top < -1 || b.bottom > vh + 1) fallas.push(`${ctx}: el globo se sale de la ventana`);
    if (!objetivo) {
      if (!foco.classList.contains('sin-objetivo')) fallas.push(`${ctx}: paso sin control con recuadro`);
      // Sin «hueco» iluminado que quede del paso anterior (ronda 6: la franja o un botón seguían resaltados).
      const h = foco.getBoundingClientRect();
      if (h.width > 1 || h.height > 1) fallas.push(`${ctx}: explicación con un recuadro de ${Math.round(h.width)}×${Math.round(h.height)} del paso anterior`);
      if (!document.querySelector('[data-prueba="recorrido-explicacion"]')) fallas.push(`${ctx}: paso sin control no marcado «Explicación»`);
      return fallas;
    }
    const a = foco.getBoundingClientRect();
    const o = objetivo.getBoundingClientRect();
    const cruza = (x: DOMRect, y: DOMRect) => x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1;
    if (cruza(a, b)) fallas.push(`${ctx}: el globo tapa el recuadro (recuadro ${Math.round(a.top)}–${Math.round(a.bottom)}, globo ${Math.round(b.top)}–${Math.round(b.bottom)})`);
    if (a.top < tope - 1) fallas.push(`${ctx}: el recuadro queda bajo la barra superior (${Math.round(a.top)} < ${Math.round(tope)})`);
    // Parte del control a la vista: dentro de la ventana, bajo la barra y fuera del globo.
    const enColumna = b.left < o.right && o.left < b.right;
    let visibleAlto = Math.max(0, Math.min(o.bottom, vh) - Math.max(o.top, tope));
    if (enColumna) visibleAlto -= Math.max(0, Math.min(o.bottom, b.bottom, vh) - Math.max(o.top, b.top, tope));
    const ancho = Math.max(0, Math.min(o.right, vw) - Math.max(o.left, 0));
    const area = o.width * o.height;
    const libre = vh - tope - (enColumna ? b.height : 0);
    const exigido = o.height > libre ? 0.8 * libre * Math.min(o.width, vw) : 0.8 * area;
    const visto = Math.max(0, visibleAlto) * ancho;
    if (area > 0 && visto < exigido - 1) {
      fallas.push(`${ctx}: el control se ve ${Math.round((100 * visto) / area)} % (control ${Math.round(o.top)}–${Math.round(o.bottom)}, barra ${Math.round(tope)}, globo ${Math.round(b.top)}–${Math.round(b.bottom)})`);
    }
    return fallas;
  }, contexto);
}

/**
 * Recorre con el teclado todos los pasos del recorrido abierto, comprobando contenido, progreso y
 * foco. Devuelve los pasos cuyo control no está (y no son opcionales).
 */
async function recorrerConTeclado(
  page: Page, pantalla: Pantalla, perfil: PerfilOperador,
  opciones: { ubicacion?: boolean; capturas?: string; modo?: ModoRecorrido } = {}
): Promise<string[]> {
  const ayuda = AYUDA_PANTALLAS[pantalla];
  if (!ayuda) throw new Error(`Sin ayuda para ${pantalla}`);
  const esperados = recorridoVisible(ayuda, perfil, opciones.modo ?? 'esencial');
  const dlg = recorrido(page);
  await expect(dlg).toBeVisible();
  const fallas: string[] = [];
  for (let i = 0; i < esperados.length; i++) {
    const paso = esperados[i]!;
    await expect(dlg.locator('[data-prueba="recorrido-progreso"]')).toHaveText(`${i + 1} de ${esperados.length}`);
    await expect(dlg.getByRole('heading', { level: 2 })).toHaveText(paso.titulo);
    const estado = await estadoPaso(dlg);
    if (estado === 'falta') fallas.push(`${pantalla} · paso ${i + 1} «${paso.titulo}»: no está ${paso.ancla ?? ''}`);
    const ultimo = i === esperados.length - 1;
    const boton = dlg.getByRole('button', { name: ultimo ? 'Terminar' : 'Siguiente', exact: true });
    await expect(boton).toBeFocused();
    if (opciones.ubicacion) {
      await quieto(page); // fin del desplazamiento suave y de la transición del foco
      fallas.push(...await revisarUbicacion(page, `${pantalla} (${opciones.modo ?? 'esencial'}) · paso ${i + 1} «${paso.titulo}»`));
    }
    if (opciones.capturas && i <= 2) {
      await quieto(page);
      await page.screenshot({ path: `${opciones.capturas}-p${i + 1}.png` });
    }
    await page.keyboard.press('Enter');
  }
  await expect(dlg).toHaveCount(0);
  return fallas;
}

test('se abre solo la primera vez por cuenta y pantalla; se reabre con el botón; Esc, ← y → funcionan', async ({ page }) => {
  test.setTimeout(90_000);
  const { perfil } = cuentas.operador;
  await entrar(page, cuentas.operador);
  // Inicio («Mi trabajo»): primera visita → se abre solo.
  await expect(recorrido(page)).toBeVisible({ timeout: 5_000 });
  await page.keyboard.press('Escape');
  await expect(recorrido(page)).toHaveCount(0);
  // Se abrió solo: el foco va al botón que lo repite (no a «Saltar al contenido»).
  await expect(page.locator('[data-prueba="abrir-recorrido"]')).toBeFocused();

  await page.goto('/directorio/');
  await expect(recorrido(page)).toBeVisible({ timeout: 5_000 });
  const dlg = recorrido(page);
  await expect(dlg.locator('[data-prueba="recorrido-progreso"]')).toHaveText(/^1 de \d+$/);
  await page.keyboard.press('ArrowRight');
  await expect(dlg.locator('[data-prueba="recorrido-progreso"]')).toHaveText(/^2 de \d+$/);
  await expect(dlg.getByRole('button', { name: 'Anterior' })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(dlg.locator('[data-prueba="recorrido-progreso"]')).toHaveText(/^1 de \d+$/);
  await dlg.getByRole('button', { name: 'Salir', exact: true }).click();
  await expect(dlg).toHaveCount(0);
  // El foco vuelve a la página (no se pierde en el <body> de un diálogo cerrado).
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  // Ya visto: recargar o volver no lo abre otra vez.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await page.waitForTimeout(2_000);
  await expect(recorrido(page)).toHaveCount(0);

  // El botón del encabezado lo reabre las veces que se quiera, completo.
  const abrir = page.locator('[data-prueba="abrir-recorrido"]');
  await expect(abrir).toHaveText(/Cómo funciona esta pantalla/);
  for (let vez = 0; vez < 2; vez++) {
    await abrir.click();
    expect(await recorrerConTeclado(page, 'directorio', perfil)).toEqual([]);
    await expect(abrir).toBeFocused();
  }
});

test('desde la Ayuda: «Ver el recorrido de …» abre el de esa pantalla y limpia la dirección', async ({ page }) => {
  await entrar(page, cuentas.operador, false);
  await page.goto('/ayuda/');
  await page.getByRole('link', { name: /^Ver el recorrido de Vehículos/ }).first().click();
  await expect(page).toHaveURL(/\/vehiculos\/?$/);
  await expect(recorrido(page)).toBeVisible({ timeout: 5_000 });
  await expect(page).not.toHaveURL(/recorrido=/);
  await expect(recorrido(page).locator('[data-prueba="recorrido-progreso"]')).toHaveText(/^1 de [2-8]$/);
  await page.keyboard.press('Escape');
  await page.goto('/ayuda/');
  await page.getByRole('link', { name: /^Todas las opciones de Vehículos/ }).first().click();
  await expect(page).toHaveURL(/\/vehiculos\/?$/);
  await expect(recorrido(page).getByRole('heading', { level: 2 })).toHaveText('Todas las opciones de Vehículos', { timeout: 5_000 });
  await page.keyboard.press('Escape');
});

test('«Todas las opciones»: botón del encabezado y último paso del esencial; el esencial tiene ≤ 8 pasos', async ({ page }) => {
  test.setTimeout(120_000);
  const { perfil } = cuentas.admin;
  await entrar(page, cuentas.admin, false);
  await page.goto('/vehiculos/');
  await sinCargando(page);
  const esencial = recorridoVisible(AYUDA_PANTALLAS.vehiculos!, perfil, 'esencial');
  expect(esencial.length).toBeLessThanOrEqual(8);
  await page.locator('[data-prueba="abrir-recorrido"]').click();
  const dlg = recorrido(page);
  for (let i = 1; i < esencial.length; i++) await page.keyboard.press('ArrowRight');
  await expect(dlg.locator('[data-prueba="recorrido-progreso"]')).toHaveText(`${esencial.length} de ${esencial.length}`);
  await expect(dlg.getByRole('heading', { level: 2 })).toHaveText('Todas las opciones');
  await dlg.locator('[data-prueba="recorrido-ver-completo"]').click();
  await expect(dlg.getByRole('heading', { level: 2 })).toHaveText('Todas las opciones de Vehículos');
  await page.keyboard.press('Escape');
  await expect(dlg).toHaveCount(0);
  await page.locator('[data-prueba="abrir-recorrido-completo"]').click();
  expect(await recorrerConTeclado(page, 'vehiculos', perfil, { modo: 'completo' })).toEqual([]);
  await expect(page.locator('[data-prueba="abrir-recorrido-completo"]')).toBeFocused();
});

test('foco atrapado en el globo (Tab y Mayús+Tab) y devuelto al botón que lo abrió', async ({ page }) => {
  await entrar(page, cuentas.admin, false);
  await page.goto('/directorio/');
  await sinCargando(page);
  const abrir = page.locator('[data-prueba="abrir-recorrido"]');
  await abrir.click();
  const dlg = recorrido(page);
  await page.keyboard.press('ArrowRight'); // con «Anterior»: más controles en el globo
  await estadoPaso(dlg);
  const dentro = () => page.evaluate(() => Boolean(document.activeElement?.closest('.recorrido-admin')));
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    expect(await dentro(), `Tab ${i + 1}`).toBe(true);
  }
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Shift+Tab');
    expect(await dentro(), `Mayús+Tab ${i + 1}`).toBe(true);
  }
  await dlg.getByRole('button', { name: 'Salir', exact: true }).click();
  await expect(dlg).toHaveCount(0);
  await expect(abrir).toBeFocused();
});

test('Atrás del navegador con el recorrido abierto solo lo cierra (no sale de la pantalla)', async ({ page }) => {
  await entrar(page, cuentas.admin, false);
  await page.goto('/directorio/');
  await sinCargando(page);
  await page.locator('[data-prueba="abrir-recorrido"]').click();
  await expect(recorrido(page)).toBeVisible();
  await page.goBack();
  await expect(recorrido(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/directorio\/?$/);
  await page.locator('[data-prueba="abrir-recorrido"]').click();
  await expect(recorrido(page)).toBeVisible();
  await page.keyboard.press('Escape');
});

test('no se abre solo encima de quien ya está trabajando: el botón lo ofrece con «Nuevo»', async ({ page }) => {
  await entrar(page, cuentas.admin);
  await expect(recorrido(page)).toBeVisible({ timeout: 5_000 });
  await page.keyboard.press('Escape');
  // Vehículos sin ver: se trabaja (clics) antes de que se abra.
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.endsWith(':vehiculos')) localStorage.removeItem(k); });
  await page.goto('/vehiculos/');
  const fin = Date.now() + 2_500;
  while (Date.now() < fin) {
    await page.mouse.click(5, 300).catch(() => undefined);
    await page.waitForTimeout(100);
  }
  await page.waitForTimeout(1_500);
  await expect(recorrido(page)).toHaveCount(0);
  const abrir = page.locator('[data-prueba="abrir-recorrido"]');
  await expect(abrir.locator('[data-prueba="recorrido-sugerido"]')).toBeVisible();
  await abrir.click();
  await expect(recorrido(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(abrir.locator('[data-prueba="recorrido-sugerido"]')).toHaveCount(0);
});


test('no se abre con cambios sin guardar (y lo dice)', async ({ page }) => {
  await entrar(page, cuentas.admin, false);
  await page.goto('/textos/');
  await sinCargando(page);
  const campo = page.locator('.lista-textos').getByRole('textbox').first();
  await campo.fill(`${await campo.inputValue()} (cambio)`);
  await page.locator('[data-prueba="abrir-recorrido"]').click();
  await expect(page.getByText('Guarde o descarte los cambios de la pantalla antes de ver el recorrido.')).toBeVisible();
  await expect(recorrido(page)).toHaveCount(0);
  await page.getByRole('button', { name: /^Deshacer/ }).first().click();
});

for (const clave of ['admin', 'operador'] as const) {
  test(`cada paso señala un control real y se recorre con teclado (${clave === 'admin' ? 'administración' : 'operador limitado'})`, async ({ page }) => {
    test.setTimeout(300_000);
    const { perfil } = cuentas[clave];
    await entrar(page, cuentas[clave], false);
    const fallas: string[] = [];
    let vistas = 0;
    for (const [pantalla, ruta] of Object.entries(RUTA) as [Pantalla, string][]) {
      if (!AYUDA_PANTALLAS[pantalla] || !puedeVerPantalla(perfil, pantalla)) continue;
      await page.goto(ruta);
      await expect(page.locator('h1').first()).toBeVisible();
      await sinCargando(page);
      for (const modo of MODOS) {
        if (recorridoVisible(AYUDA_PANTALLAS[pantalla], perfil, modo).length < 2) continue;
        const abrir = page.locator(modo === 'esencial' ? '[data-prueba="abrir-recorrido"]' : '[data-prueba="abrir-recorrido-completo"]');
        await expect(abrir, `${pantalla} ${modo}`).toBeVisible();
        await abrir.click();
        fallas.push(...await recorrerConTeclado(page, pantalla, perfil, { modo }));
      }
      vistas++;
    }
    expect(vistas).toBeGreaterThan(clave === 'admin' ? 12 : 3);
    expect(fallas).toEqual([]);
  });
}

for (const vista of VISTAS_UBICACION) {
  test(`${vista.width}×${vista.height}: cada paso deja su control ≥ 80 % a la vista, bajo la barra y sin el globo encima`, async ({ page }) => {
    test.setTimeout(600_000);
    await page.setViewportSize(vista);
    const { perfil } = cuentas.admin;
    await entrar(page, cuentas.admin, false);
    const fallas: string[] = [];
    for (const [pantalla, ruta] of Object.entries(RUTA) as [Pantalla, string][]) {
      const ayuda = AYUDA_PANTALLAS[pantalla];
      if (!ayuda) continue;
      await page.goto(ruta);
      await expect(page.locator('h1').first()).toBeVisible();
      await sinCargando(page);
      for (const modo of MODOS) {
        if (recorridoVisible(ayuda, perfil, modo).length < 2) continue;
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.locator(modo === 'esencial' ? '[data-prueba="abrir-recorrido"]' : '[data-prueba="abrir-recorrido-completo"]').click();
        fallas.push(...await recorrerConTeclado(page, pantalla, perfil, { ubicacion: true, modo }));
      }
    }
    expect(fallas).toEqual([]);
  });
}

// El recuadro sigue al control al desplazarse (rueda y teclado, en los dos sentidos) y al cambiar el
// tamaño de la ventana; también con el navegador a 200 % (ventana angosta, deviceScaleFactor 2) y con
// zoom de pellizco (visualViewport). Defecto que esto atrapa: el foco quedaba «pegado» arriba, sobre la
// barra, con el control ya desplazado fuera de la vista.
const VISTAS_SEGUIMIENTO = [
  { nombre: '1366', viewport: { width: 1366, height: 768 }, escala: 1, pellizco: 1 },
  { nombre: '390', viewport: TELEFONO, escala: 3, pellizco: 1 },
  { nombre: 'zoom 200 %', viewport: { width: 760, height: 640 }, escala: 2, pellizco: 1 },
  { nombre: 'pellizco 150 %', viewport: { width: 1366, height: 768 }, escala: 1, pellizco: 1.5 }
] as const;

for (const v of VISTAS_SEGUIMIENTO) {
  test(`el recuadro sigue al control al desplazarse y al cambiar la ventana (${v.nombre})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const contexto = await browser.newContext({ viewport: v.viewport, deviceScaleFactor: v.escala, baseURL: 'http://127.0.0.1:3400' });
    const page = await contexto.newPage();
    try {
      await entrar(page, cuentas.admin, false);
      if (v.pellizco !== 1) {
        const cdp = await contexto.newCDPSession(page);
        await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: v.pellizco });
      }
      const fallas: string[] = [];
      for (const [ruta, pantalla, pasos] of [['/', 'tablero', [2, 3, 4, 6]], ['/vehiculos/', 'vehiculos', [2, 3, 5]]] as const) {
        await page.goto(ruta);
        await sinCargando(page);
        for (const n of pasos) {
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.locator('[data-prueba="abrir-recorrido"]').click();
          const dlg = recorrido(page);
          for (let i = 1; i < n; i++) await page.keyboard.press('ArrowRight');
          await expect(dlg.locator('[data-prueba="recorrido-progreso"]')).toHaveText(new RegExp(`^${n} de`));
          if ((await estadoPaso(dlg)) !== 'encontrada') { await page.keyboard.press('Escape'); continue; }
          await page.waitForTimeout(450); // fin del desplazamiento suave del paso y de la transición
          fallas.push(...await revisarSeguimiento(page, `${pantalla} paso ${n} (${v.nombre})`,
            { foco: '.recorrido-admin .recorrido-foco', globo: '.recorrido-admin .recorrido-globo', barra: '.barra-superior' }));
          await page.keyboard.press('Escape');
          await expect(dlg).toHaveCount(0);
        }
      }
      expect(fallas).toEqual([]);
    } finally {
      await contexto.close();
    }
  });
}

test('axe: sin hallazgos graves con el recorrido abierto', async ({ page }) => {
  await entrar(page, cuentas.admin, false);
  for (const ruta of ['/', '/directorio/']) {
    await page.goto(ruta);
    await sinCargando(page);
    await page.locator('[data-prueba="abrir-recorrido"]').click();
    await page.keyboard.press('ArrowRight');
    await estadoPaso(recorrido(page));
    // Fin de la animación de entrada del globo (opacidad): axe mediría el color a medio aparecer.
    await quieto(page);
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    const graves = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.id}: ${v.help} — ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
    expect(graves, ruta).toEqual([]);
    await page.keyboard.press('Escape');
  }
});

test('capturas de los recorridos (Inicio, Vehículos, Directorio, Visitas)', async ({ page }) => {
  test.skip(!CAPTURAS, 'Solo con PIA_E2E_CAPTURAS');
  test.setTimeout(180_000);
  fs.mkdirSync(CAPTURAS!, { recursive: true });
  const { perfil } = cuentas.admin;
  await entrar(page, cuentas.admin, false);
  for (const ancho of [1366, 390]) {
    await page.setViewportSize(ancho === 390 ? TELEFONO : { width: 1366, height: 768 });
    for (const pantalla of ['tablero', 'vehiculos', 'directorio', 'visitas'] as const) {
      await page.goto(RUTA[pantalla]!);
      await sinCargando(page);
      await page.locator('[data-prueba="abrir-recorrido"]').click();
      await recorrerConTeclado(page, pantalla, perfil, { capturas: path.join(CAPTURAS!, `recorrido-${pantalla}-${ancho}`) });
    }
  }
});
