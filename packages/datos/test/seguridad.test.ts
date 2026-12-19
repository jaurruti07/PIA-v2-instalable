import { describe, expect, it } from 'vitest';
import { safeHref, safeImageUrl, sanitizeIconClass } from '../src/seguridad';

describe('safeHref', () => {
  it.each([
    ['https://informacionpublica.gob.gt/doc.pdf', 'https://informacionpublica.gob.gt/doc.pdf'],
    ['http://ejemplo.gob.gt', 'http://ejemplo.gob.gt/'],
    ['/canales-por-la-integridad/', '/canales-por-la-integridad/'],
    ['javascript:alert(1)', ''],
    ['JaVaScRiPt:alert(1)', ''],
    ['data:text/html,<script>', ''],
    ['//malicioso.example', ''],
    ['/\\malicioso.example', ''],
    ['https://a.gt/"onmouseover="x', ''],
    ['ftp://archivo', ''],
    ['documento.pdf', ''],
    ['', ''],
    [null, '']
  ])('%j -> %j', (entrada, esperado) => {
    expect(safeHref(entrada)).toBe(esperado);
  });
});

describe('safeImageUrl y sanitizeIconClass', () => {
  it('solo imágenes del sitio o https', () => {
    expect(safeImageUrl('/img/vehiculo1.jpg')).toBe('/img/vehiculo1.jpg');
    expect(safeImageUrl('/img/../admin/x.png')).toBeNull();
    expect(safeImageUrl('http://inseguro/x.png')).toBeNull();
    expect(safeImageUrl('https://cdn.gob.gt/a.png')).toBe('https://cdn.gob.gt/a.png');
    expect(safeImageUrl('url(javascript:x)')).toBeNull();
  });
  it('clases de ícono permitidas', () => {
    expect(sanitizeIconClass('fas fa-check-circle')).toBe('fas fa-check-circle');
    expect(sanitizeIconClass('fa-clock')).toBe('fas fa-clock');
    expect(sanitizeIconClass('x" onclick="y')).toBe('fas fa-chart-line');
  });
});
