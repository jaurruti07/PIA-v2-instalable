// Comprobación compartida por los recorridos del sitio público y del panel: el recuadro resaltado
// (foco) sigue exactamente al elemento del paso al desplazarse (rueda y teclado, en los dos sentidos)
// y al cambiar el tamaño de la ventana. El foco esperado se calcula con la misma función pura que usan
// los componentes (posicionRecorrido en el sitio público; ubicarRecorrido en el panel, que además
// respeta la barra superior fija y corta el foco antes del globo; probadas aparte), a partir de la
// posición REAL del elemento.
import type { Page } from '@playwright/test';
import { posicionRecorrido, ubicarRecorrido } from '../../packages/datos/src/recorrido';

interface Opciones {
  foco: string;
  globo: string;
  /** Sitio público en el teléfono: solo se exige que el foco no sea más alto que lo esperado. */
  altoRecortable?: boolean;
  /** Panel: selector de la barra superior fija (se calcula con ubicarRecorrido). */
  barra?: string;
}

interface Medida { foco: DOMRectJSON; objetivo: DOMRectJSON | null; globo: DOMRectJSON; vista: { ancho: number; alto: number }; scrollY: number; superior: number }
type DOMRectJSON = { top: number; left: number; width: number; height: number };

/** Espera a que la página deje de desplazarse y a dos cuadros de pintura. */
async function quieta(page: Page): Promise<void> {
  let antes = -1;
  for (let i = 0; i < 40; i++) {
    const y = await page.evaluate(() => window.scrollY);
    if (y === antes) break;
    antes = y;
    await page.waitForTimeout(80);
  }
  await page.evaluate(() => new Promise<void>((r) => { requestAnimationFrame(() => { requestAnimationFrame(() => { r(); }); }); }));
}

async function medir(page: Page, selectorFoco: string, selectorGlobo: string, selectorBarra: string): Promise<Medida> {
  return page.evaluate(([sf, sg, sb]) => {
    const json = (e: Element | null) => { if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top, left: r.left, width: r.width, height: r.height }; };
    const alto = document.documentElement.clientHeight;
    const barra = sb ? document.querySelector(sb) : null;
    const objetivo = document.querySelector('[data-recorrido-objetivo]');
    const fija = barra && ['sticky', 'fixed'].includes(getComputedStyle(barra).position) && !(objetivo && barra.contains(objetivo));
    return {
      foco: json(document.querySelector(sf))!, globo: json(document.querySelector(sg))!,
      objetivo: json(document.querySelector('[data-recorrido-objetivo]')),
      vista: { ancho: document.documentElement.clientWidth, alto }, scrollY: window.scrollY,
      superior: barra && fija ? Math.max(0, Math.min(alto / 2, barra.getBoundingClientRect().bottom)) : 0
    };
  }, [selectorFoco, selectorGlobo, selectorBarra] as const);
}

/**
 * Diferencias entre el foco dibujado y el esperado para el elemento señalado ([] si coinciden, ±1 px).
 * `altoRecortable`: en el teléfono el panel recorta el alto del foco para que el globo no lo tape
 * (Recorrido.tsx); ahí solo se exige que no sea más alto que lo esperado.
 */
async function focoDescuadrado(page: Page, contexto: string, opciones: Opciones): Promise<string[]> {
  await quieta(page);
  const m = await medir(page, opciones.foco, opciones.globo, opciones.barra ?? '');
  if (!m.objetivo) return [`${contexto}: no hay elemento señalado`];
  const objetivo = { arriba: m.objetivo.top, izquierda: m.objetivo.left, ancho: m.objetivo.width, alto: m.objetivo.height };
  const tamGlobo = { ancho: m.globo.width, alto: m.globo.height };
  const esperado = opciones.barra
    ? ubicarRecorrido(objetivo, m.vista, tamGlobo, m.superior).foco
    : posicionRecorrido(objetivo, m.vista, tamGlobo).foco;
  const fallas: string[] = [];
  const cerca = (a: number, b: number) => Math.abs(a - b) <= 1;
  if (!cerca(m.foco.top, esperado.arriba)) fallas.push(`arriba ${m.foco.top.toFixed(1)} ≠ ${esperado.arriba.toFixed(1)}`);
  if (!cerca(m.foco.left, esperado.izquierda)) fallas.push(`izquierda ${m.foco.left.toFixed(1)} ≠ ${esperado.izquierda.toFixed(1)}`);
  if (!cerca(m.foco.width, esperado.ancho)) fallas.push(`ancho ${m.foco.width.toFixed(1)} ≠ ${esperado.ancho.toFixed(1)}`);
  if (opciones.altoRecortable ? m.foco.height > esperado.alto + 1 : !cerca(m.foco.height, esperado.alto)) fallas.push(`alto ${m.foco.height.toFixed(1)} ≠ ${esperado.alto.toFixed(1)}`);
  const g = m.globo;
  if (g.top < -1 || g.left < -1 || g.top + g.height > m.vista.alto + 1 || g.left + g.width > m.vista.ancho + 1) fallas.push('el globo sale de la ventana');
  return fallas.length ? [`${contexto} (scrollY ${Math.round(m.scrollY)}): ${fallas.join('; ')}`] : [];
}

/**
 * Desplaza la página con la rueda y con el teclado, hacia abajo y hacia arriba, y cambia el tamaño de
 * la ventana; tras cada movimiento comprueba el foco. Exige que la página se haya movido de verdad.
 */
export async function revisarSeguimiento(page: Page, contexto: string, opciones: Opciones): Promise<string[]> {
  const fallas: string[] = [...await focoDescuadrado(page, `${contexto} · al abrir`, opciones)];
  const vista = page.viewportSize()!;
  await page.mouse.move(vista.width / 2, vista.height / 2);
  const movimientos: [string, () => Promise<void>][] = [
    ['rueda ↓', () => page.mouse.wheel(0, 360)],
    ['rueda ↑', () => page.mouse.wheel(0, -240)],
    ['AvPág', () => page.keyboard.press('PageDown')],
    ['RePág', () => page.keyboard.press('PageUp')],
    ['↓ ×3', async () => { for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown'); }],
    ['↑ ×3', async () => { for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowUp'); }]
  ];
  let movida = false;
  for (const [nombre, mover] of movimientos) {
    const antes = await page.evaluate(() => window.scrollY);
    await mover();
    fallas.push(...await focoDescuadrado(page, `${contexto} · ${nombre}`, opciones));
    if ((await page.evaluate(() => window.scrollY)) !== antes) movida = true;
  }
  if (!movida) fallas.push(`${contexto}: la página no se desplazó con la rueda ni con el teclado`);
  await page.setViewportSize({ width: Math.max(360, vista.width - 120), height: vista.height - 80 });
  fallas.push(...await focoDescuadrado(page, `${contexto} · ventana más chica`, opciones));
  await page.setViewportSize(vista);
  fallas.push(...await focoDescuadrado(page, `${contexto} · ventana original`, opciones));
  return fallas;
}
