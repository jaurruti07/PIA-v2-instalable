// Recorrido guiado del sitio público (port de js/pia-tour.js del sitio heredado, commit 7a2d6a8):
// cálculo puro de la posición del foco y del globo, y clave de «ya visto» por página. Sin DOM: el
// componente de React mide los elementos y aplica el resultado.

export interface Rectangulo {
  arriba: number;
  izquierda: number;
  ancho: number;
  alto: number;
}

export interface Tamano {
  ancho: number;
  alto: number;
}

export interface PosicionRecorrido {
  /** Recuadro resaltado alrededor del elemento (ya recortado a la ventana). */
  foco: Rectangulo;
  /** Esquina superior izquierda del globo; `null` en pantallas angostas (el CSS lo fija abajo). */
  globo: { arriba: number; izquierda: number } | null;
}

/** Ancho máximo de ventana en que el globo va fijo abajo (igual que el heredado). */
export const ANCHO_MOVIL_RECORRIDO = 640;

const MARGEN = 8;
const SEPARACION = 14;
const BORDE = 14;

/**
 * Posición del foco y del globo para un elemento. Mismo algoritmo que el heredado: el foco rodea el
 * elemento con 8 px (un elemento más alto que el 78 % de la ventana se resalta solo arriba, hasta
 * 260 px) y el globo va abajo, arriba, a la izquierda o a la derecha, en ese orden, donde quepa; si no
 * cabe en ningún lado, al centro. Siempre queda a 14 px de los bordes.
 */
export function posicionRecorrido(objetivo: Rectangulo, vista: Tamano, globo: Tamano): PosicionRecorrido {
  const enorme = objetivo.alto > vista.alto * 0.78;
  const arriba = Math.max(MARGEN, objetivo.arriba - MARGEN);
  const izquierda = Math.max(MARGEN, objetivo.izquierda - MARGEN);
  const alto = enorme
    ? Math.min(vista.alto - arriba - 16, 260)
    : Math.min(vista.alto - arriba - MARGEN, objetivo.alto + MARGEN * 2);
  const ancho = Math.min(vista.ancho - izquierda - MARGEN, objetivo.ancho + MARGEN * 2);
  const foco: Rectangulo = { arriba: Math.max(0, arriba), izquierda: Math.max(0, izquierda), ancho: Math.max(24, ancho), alto: Math.max(24, alto) };

  if (vista.ancho <= ANCHO_MOVIL_RECORRIDO) return { foco, globo: null };

  const espacioAbajo = vista.alto - (foco.arriba + foco.alto);
  const espacioArriba = foco.arriba;
  const espacioIzquierda = foco.izquierda;
  const espacioDerecha = vista.ancho - (foco.izquierda + foco.ancho);
  const cabeVertical = globo.alto + SEPARACION + 10;
  const cabeHorizontal = globo.ancho + SEPARACION + 10;

  let y: number;
  let x: number;
  if (espacioAbajo >= cabeVertical) {
    y = foco.arriba + foco.alto + SEPARACION;
    x = foco.izquierda + foco.ancho / 2 - globo.ancho / 2;
  } else if (espacioArriba >= cabeVertical) {
    y = foco.arriba - globo.alto - SEPARACION;
    x = foco.izquierda + foco.ancho / 2 - globo.ancho / 2;
  } else if (espacioIzquierda >= cabeHorizontal) {
    y = foco.arriba + foco.alto / 2 - globo.alto / 2;
    x = foco.izquierda - globo.ancho - SEPARACION;
  } else if (espacioDerecha >= cabeHorizontal) {
    y = foco.arriba + foco.alto / 2 - globo.alto / 2;
    x = foco.izquierda + foco.ancho + SEPARACION;
  } else {
    y = Math.max(16, (vista.alto - globo.alto) / 2);
    x = Math.max(16, (vista.ancho - globo.ancho) / 2);
  }
  y = Math.max(BORDE, Math.min(vista.alto - globo.alto - BORDE, y));
  x = Math.max(BORDE, Math.min(vista.ancho - globo.ancho - BORDE, x));
  return { foco, globo: { arriba: y, izquierda: x } };
}

/** Prefijo de `localStorage` (el mismo del heredado) para «recorrido visto» por página. */
export const PREFIJO_RECORRIDO_VISTO = 'pia_tour_seen_v1_';

/** Páginas con recorrido, con las claves del heredado (`portal` es la portada). */
export const PAGINAS_RECORRIDO = ['portal', 'directorio', 'canales', 'tableros', 'riesgo', 'vehiculos'] as const;
export type PaginaRecorrido = (typeof PAGINAS_RECORRIDO)[number];

export function claveRecorridoVisto(pagina: PaginaRecorrido): string {
  return `${PREFIJO_RECORRIDO_VISTO}${pagina}`;
}
