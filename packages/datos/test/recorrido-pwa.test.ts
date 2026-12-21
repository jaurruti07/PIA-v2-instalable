import { describe, expect, it } from 'vitest';
import { claveRecorridoVisto, desplazamientoRecorrido, posicionRecorrido, ubicarRecorrido } from '../src/recorrido';
import { detectarPlataforma } from '../src/pwa';

const vista = { ancho: 1280, alto: 800 };
const globo = { ancho: 356, alto: 210 };

describe('posicionRecorrido', () => {
  it('rodea el elemento con 8 px y pone el globo debajo, centrado', () => {
    const p = posicionRecorrido({ arriba: 100, izquierda: 200, ancho: 400, alto: 60 }, vista, globo);
    expect(p.foco).toEqual({ arriba: 92, izquierda: 192, ancho: 416, alto: 76 });
    expect(p.globo).toEqual({ arriba: 92 + 76 + 14, izquierda: 192 + 208 - 178 });
  });

  it('pone el globo arriba si no cabe abajo', () => {
    const p = posicionRecorrido({ arriba: 600, izquierda: 200, ancho: 400, alto: 150 }, vista, globo);
    expect(p.globo?.arriba).toBe(592 - 210 - 14);
  });

  it('a la izquierda o a la derecha si no cabe ni arriba ni abajo', () => {
    const der = posicionRecorrido({ arriba: 150, izquierda: 20, ancho: 400, alto: 500 }, vista, globo);
    expect(der.globo?.izquierda).toBe(12 + 416 + 14);
    const izq = posicionRecorrido({ arriba: 150, izquierda: 800, ancho: 400, alto: 500 }, vista, globo);
    expect(izq.globo?.izquierda).toBe(792 - 356 - 14);
  });

  it('un elemento más alto o ancho que la ventana se resalta en la parte que se ve; el globo nunca sale', () => {
    const p = posicionRecorrido({ arriba: -50, izquierda: -10, ancho: 2000, alto: 3000 }, vista, globo);
    expect(p.foco).toEqual({ arriba: 8, izquierda: 8, ancho: 1264, alto: 784 });
    expect(p.globo?.arriba).toBeGreaterThanOrEqual(14);
    expect((p.globo?.arriba ?? 0) + globo.alto).toBeLessThanOrEqual(800 - 14);
    expect(p.globo?.izquierda).toBeGreaterThanOrEqual(14);
    expect((p.globo?.izquierda ?? 0) + globo.ancho).toBeLessThanOrEqual(1280 - 14);
    // La parte visible sigue al desplazamiento: si el elemento termina a media ventana, el foco también.
    expect(posicionRecorrido({ arriba: -2600, izquierda: 0, ancho: 300, alto: 3000 }, vista, globo).foco).toMatchObject({ arriba: 8, alto: 400 });
  });

  it('el foco sigue al elemento aunque quede fuera de la ventana (no se pega a un borde)', () => {
    // Desplazado hacia arriba: el foco queda arriba de la ventana, igual que el elemento.
    expect(posicionRecorrido({ arriba: -300, izquierda: 200, ancho: 400, alto: 120 }, vista, globo).foco)
      .toEqual({ arriba: -308, izquierda: 192, ancho: 416, alto: 136 });
    // Debajo del borde inferior.
    expect(posicionRecorrido({ arriba: 950, izquierda: 200, ancho: 400, alto: 120 }, vista, globo).foco.arriba).toBe(942);
    // Con el globo siempre dentro de la ventana.
    const g = posicionRecorrido({ arriba: -300, izquierda: 200, ancho: 400, alto: 120 }, vista, globo).globo!;
    expect(g.arriba).toBeGreaterThanOrEqual(14);
  });

  it('en pantallas de 640 px o menos el globo lo coloca el CSS (abajo)', () => {
    expect(posicionRecorrido({ arriba: 10, izquierda: 10, ancho: 100, alto: 40 }, { ancho: 375, alto: 812 }, globo).globo).toBeNull();
  });

  it('clave de «visto» compatible con el heredado', () => {
    expect(claveRecorridoVisto('portal')).toBe('pia_tour_seen_v1_portal');
  });
});

describe('ubicarRecorrido y desplazamientoRecorrido (panel)', () => {
  const tapa = (u: ReturnType<typeof ubicarRecorrido>, g: { ancho: number; alto: number }) =>
    u.foco.izquierda < u.globo.izquierda + g.ancho && u.globo.izquierda < u.foco.izquierda + u.foco.ancho
    && u.foco.arriba < u.globo.arriba + g.alto && u.globo.arriba < u.foco.arriba + u.foco.alto;

  it('debajo si cabe, y nunca bajo la barra fija de arriba', () => {
    const u = ubicarRecorrido({ arriba: 200, izquierda: 100, ancho: 300, alto: 40 }, vista, globo, 64);
    expect(u.lado).toBe('abajo');
    expect(tapa(u, globo)).toBe(false);
    const arriba = ubicarRecorrido({ arriba: 560, izquierda: 100, ancho: 300, alto: 40 }, vista, globo, 64);
    expect(arriba.lado).toBe('arriba');
    expect(arriba.globo.arriba).toBeGreaterThanOrEqual(64 + 12);
  });

  it('pantalla baja y apaisada (844×390): al costado del elemento, sin taparlo', () => {
    const v = { ancho: 844, alto: 390 };
    const g = { ancho: 320, alto: 230 };
    const u = ubicarRecorrido({ arriba: 150, izquierda: 16, ancho: 400, alto: 70 }, v, g, 60);
    expect(u.lado).toBe('derecha');
    expect(tapa(u, g)).toBe(false);
  });

  it('teléfono sin lugar junto al elemento: el globo en la base y el recuadro cortado antes del globo', () => {
    const v = { ancho: 390, alto: 844 };
    const g = { ancho: 366, alto: 300 };
    const u = ubicarRecorrido({ arriba: 300, izquierda: 16, ancho: 358, alto: 500 }, v, g, 110);
    expect(u.lado).toBe('base');
    expect(u.recortado).toBe(true);
    expect(tapa(u, g)).toBe(false);
  });

  it('nunca pide subir más allá del principio de la página (defecto: -321 con la página arriba, 390×844)', () => {
    const v = { ancho: 390, alto: 844 };
    const g = { ancho: 366, alto: 340.703125 };
    const objetivo = { arriba: 458.578125, izquierda: 16, ancho: 176.6, alto: 44 };
    const d = desplazamientoRecorrido(objetivo, v, g, 117, { min: 0, max: 2405 });
    expect(d).toBeGreaterThanOrEqual(0);
    const u = ubicarRecorrido({ ...objetivo, arriba: objetivo.arriba - d }, v, g, 117);
    expect(tapa(u, g)).toBe(false);
    expect(u.recortado).toBe(false);
  });

  it('lleva a la vista un elemento de más abajo (paso «Páginas de la lista» a 390×844)', () => {
    const v = { ancho: 390, alto: 844 };
    const g = { ancho: 366, alto: 250 };
    const objetivo = { arriba: 1098, izquierda: 16, ancho: 200, alto: 44 };
    const d = desplazamientoRecorrido(objetivo, v, g, 110);
    expect(d).toBeGreaterThan(0);
    const u = ubicarRecorrido({ ...objetivo, arriba: objetivo.arriba - d }, v, g, 110);
    expect(u.foco.arriba).toBeGreaterThanOrEqual(110 + 12);
    expect(u.foco.arriba + u.foco.alto).toBeLessThanOrEqual(844 - 12);
    expect(tapa(u, g)).toBe(false);
  });

  it('baja un elemento que quedó bajo la barra fija (paso «Instituciones vehiculares»)', () => {
    const v = { ancho: 768, alto: 1024 };
    const objetivo = { arriba: 30, izquierda: 400, ancho: 300, alto: 44 };
    const d = desplazamientoRecorrido(objetivo, v, globo, 120);
    expect(d).toBeLessThan(0);
    expect(objetivo.arriba - d - 8).toBeGreaterThanOrEqual(120 + 12);
  });

  it('no desplaza si el elemento ya está bien a la vista', () => {
    expect(desplazamientoRecorrido({ arriba: 200, izquierda: 100, ancho: 300, alto: 40 }, vista, globo, 64)).toBe(0);
  });
});

describe('detectarPlataforma', () => {
  it.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1', '', 5, 'ios'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15', 'MacIntel', 5, 'ios'],
    ['Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36', '', 5, 'android'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36 Edg/130.0', 'Win32', 0, 'windows-edge'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36', 'Win32', 0, 'windows-chrome'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:130.0) Gecko/20100101 Firefox/130.0', 'Win32', 0, 'windows'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130.0 Safari/537.36', 'MacIntel', 0, 'chrome'],
    ['Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36 OPR/115.0', 'Linux', 0, 'otra']
  ])('%s', (userAgent, platform, maxTouchPoints, esperado) => {
    expect(detectarPlataforma({ userAgent, platform, maxTouchPoints })).toBe(esperado);
  });
});
