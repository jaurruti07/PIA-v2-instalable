import { describe, expect, it } from 'vitest';
import { claveRecorridoVisto, posicionRecorrido } from '../src/recorrido';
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

  it('un elemento enorme se resalta solo arriba (260 px) y el globo nunca sale de la ventana', () => {
    const p = posicionRecorrido({ arriba: -50, izquierda: -10, ancho: 2000, alto: 3000 }, vista, globo);
    expect(p.foco).toEqual({ arriba: 8, izquierda: 8, ancho: 1264, alto: 260 });
    expect(p.globo?.arriba).toBe(8 + 260 + 14);
    expect(p.globo?.izquierda).toBeGreaterThanOrEqual(14);
    expect((p.globo?.izquierda ?? 0) + globo.ancho).toBeLessThanOrEqual(1280 - 14);
  });

  it('en pantallas de 640 px o menos el globo lo coloca el CSS (abajo)', () => {
    expect(posicionRecorrido({ arriba: 10, izquierda: 10, ancho: 100, alto: 40 }, { ancho: 375, alto: 812 }, globo).globo).toBeNull();
  });

  it('clave de «visto» compatible con el heredado', () => {
    expect(claveRecorridoVisto('portal')).toBe('pia_tour_seen_v1_portal');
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
