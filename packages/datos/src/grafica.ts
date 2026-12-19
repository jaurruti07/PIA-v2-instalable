// Geometría de las gráficas SVG del portal (sin librerías de gráficas: la CSP no permite estilos en
// línea y las gráficas se dibujan con atributos SVG). Funciones puras, probadas con Vitest.

/** Parte un texto en líneas de hasta `max` caracteres por palabras; corta con "…" si sobran líneas. */
export function envolverTexto(texto: string, max: number, lineas: number): string[] {
  const palabras = texto.trim().split(/\s+/).filter(Boolean);
  const salida: string[] = [];
  let actual = '';
  for (const p of palabras) {
    const candidato = actual ? `${actual} ${p}` : p;
    if (candidato.length <= max || !actual) {
      actual = candidato;
    } else {
      salida.push(actual);
      actual = p;
    }
  }
  if (actual) salida.push(actual);
  const recortadas = salida.map((l) => (l.length > max ? `${l.slice(0, Math.max(1, max - 1))}…` : l));
  if (recortadas.length <= lineas) return recortadas;
  const visibles = recortadas.slice(0, lineas);
  const ultima = visibles[lineas - 1] ?? '';
  visibles[lineas - 1] = `${ultima.slice(0, Math.max(1, max - 1)).replace(/…$/, '')}…`;
  return visibles;
}

/** Punto en una circunferencia; el ángulo 0 está arriba y crece en sentido horario (en fracción de vuelta). */
function punto(cx: number, cy: number, r: number, fraccion: number): [number, number] {
  const a = fraccion * 2 * Math.PI - Math.PI / 2;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

const redondear = (n: number) => Math.round(n * 100) / 100;

/**
 * Trazo SVG (atributo `d`) de una porción de pastel entre dos fracciones de vuelta (0..1).
 * Una porción completa (≥ 1 vuelta) se dibuja como dos semicírculos.
 */
export function arcoPastel(cx: number, cy: number, r: number, desde: number, hasta: number): string {
  const largo = hasta - desde;
  if (largo <= 0) return '';
  if (largo >= 0.9999) {
    return `M ${redondear(cx)} ${redondear(cy - r)} A ${r} ${r} 0 1 1 ${redondear(cx)} ${redondear(cy + r)} A ${r} ${r} 0 1 1 ${redondear(cx)} ${redondear(cy - r)} Z`;
  }
  const [x1, y1] = punto(cx, cy, r, desde);
  const [x2, y2] = punto(cx, cy, r, hasta);
  const grande = largo > 0.5 ? 1 : 0;
  return `M ${redondear(cx)} ${redondear(cy)} L ${redondear(x1)} ${redondear(y1)} A ${r} ${r} 0 ${grande} 1 ${redondear(x2)} ${redondear(y2)} Z`;
}

/** Porciones de pastel a partir de valores (las de valor 0 se omiten). */
export function porcionesPastel<T extends { valor: number }>(items: readonly T[]): (T & { desde: number; hasta: number; fraccion: number })[] {
  const total = items.reduce((s, i) => s + Math.max(0, i.valor), 0);
  if (total <= 0) return [];
  let acumulado = 0;
  return items.filter((i) => i.valor > 0).map((i) => {
    const fraccion = i.valor / total;
    const desde = acumulado;
    acumulado += fraccion;
    return { ...i, desde, hasta: acumulado, fraccion };
  });
}
