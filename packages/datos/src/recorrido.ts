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
 * Un eje del foco: el elemento con MARGEN a cada lado; si no cabe en la ventana, solo la parte que se
 * ve (con MARGEN a los bordes). Sin mínimo de tamaño: un elemento fuera de la vista queda fuera.
 */
function tramo<I extends string, L extends string>(inicio: number, largo: number, ventana: number, i: I, l: L): Record<I | L, number> {
  let desde = inicio - MARGEN;
  let hasta = inicio + largo + MARGEN;
  if (largo + MARGEN * 2 > ventana) {
    desde = Math.max(desde, MARGEN);
    hasta = Math.max(desde, Math.min(hasta, ventana - MARGEN));
  }
  return { [i]: desde, [l]: hasta - desde } as Record<I | L, number>;
}

/**
 * Posición del foco y del globo para un elemento, en coordenadas de la ventana (las de
 * getBoundingClientRect; el foco y el globo van en una capa `position: fixed`).
 *
 * El foco rodea el elemento con 8 px y lo SIGUE tal cual, aunque quede fuera de la ventana: si la
 * persona se desplaza, el recuadro se mueve con el elemento (antes se recortaba a la ventana y quedaba
 * «pegado» arriba, sobre la barra, con un elemento ya desplazado fuera de la vista). Solo un elemento
 * más alto (o más ancho) que la ventana se resalta en la parte que se ve, que también sigue al
 * desplazamiento. El globo va abajo, arriba, a la izquierda o a la derecha, en ese orden, donde quepa;
 * si no cabe en ningún lado, al centro. Siempre queda dentro de la ventana, a 14 px de los bordes.
 */
export function posicionRecorrido(objetivo: Rectangulo, vista: Tamano, globo: Tamano): PosicionRecorrido {
  const foco: Rectangulo = {
    ...tramo(objetivo.arriba, objetivo.alto, vista.alto, 'arriba', 'alto'),
    ...tramo(objetivo.izquierda, objetivo.ancho, vista.ancho, 'izquierda', 'ancho')
  };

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

/**
 * Llama a `alCambiar` (una vez por cuadro, con requestAnimationFrame) cada vez que el elemento del
 * paso puede haberse movido o cambiado de tamaño: desplazamiento de la ventana o de cualquier
 * contenedor (fase de captura), cambio de tamaño de la ventana o del zoom del navegador, zoom con
 * los dedos (visualViewport), cambios de tamaño del elemento o del documento (ResizeObserver: avisos
 * que aparecen, datos que llegan, pestañas que cambian) y fuentes o imágenes que terminan de cargar.
 * Devuelve la función que deja de seguirlo. Solo en el navegador.
 */
export function seguirElemento(elemento: () => Element | null, alCambiar: () => void): () => void {
  let cuadro = 0;
  const programar = () => {
    if (cuadro) return;
    cuadro = window.requestAnimationFrame(() => { cuadro = 0; alCambiar(); });
  };
  const opciones: AddEventListenerOptions = { passive: true, capture: true };
  document.addEventListener('scroll', programar, opciones);
  window.addEventListener('resize', programar, { passive: true });
  window.addEventListener('load', programar, opciones);
  window.visualViewport?.addEventListener('resize', programar, { passive: true });
  window.visualViewport?.addEventListener('scroll', programar, { passive: true });
  document.fonts?.addEventListener('loadingdone', programar);
  let observado: Element | null = null;
  const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
    // El elemento del paso puede cambiar (otro paso, otra pestaña): se vuelve a observar el actual.
    const actual = elemento();
    if (actual !== observado) {
      if (observado) observador?.unobserve(observado);
      observado = actual;
      if (actual) observador?.observe(actual);
    }
    programar();
  });
  observador?.observe(document.body);
  observado = elemento();
  if (observado) observador?.observe(observado);
  return () => {
    if (cuadro) window.cancelAnimationFrame(cuadro);
    document.removeEventListener('scroll', programar, opciones);
    window.removeEventListener('resize', programar);
    window.removeEventListener('load', programar, opciones);
    window.visualViewport?.removeEventListener('resize', programar);
    window.visualViewport?.removeEventListener('scroll', programar);
    document.fonts?.removeEventListener('loadingdone', programar);
    observador?.disconnect();
  };
}

/**
 * Tamaño de la ventana en que se dibuja el recorrido: el viewport de diseño (el de `position: fixed` y
 * de getBoundingClientRect), no window.innerWidth, que con zoom de pellizco mide la parte ampliada.
 */
export function vistaRecorrido(): Tamano {
  const raiz = document.documentElement;
  return { ancho: raiz.clientWidth || window.innerWidth, alto: raiz.clientHeight || window.innerHeight };
}

/** Dónde queda el globo respecto del elemento. «base»: abajo de la ventana (no cupo junto a él). */
export type LadoGlobo = 'abajo' | 'arriba' | 'derecha' | 'izquierda' | 'base';

export interface UbicacionRecorrido {
  /** Recuadro del elemento (como posicionRecorrido); `recortado` si se acortó para no quedar bajo el globo. */
  foco: Rectangulo;
  globo: { arriba: number; izquierda: number };
  lado: LadoGlobo;
  recortado: boolean;
}

const ORILLA = 12;

/**
 * Ubicación del globo del panel para la posición ACTUAL del elemento, sin taparlo nunca: debajo,
 * encima, a la derecha o a la izquierda (estas dos, solo con más de 640 px de ancho), en ese orden,
 * siempre dentro de la zona útil de la ventana: bajo la barra fija de arriba (`superior`, su borde
 * inferior) y sobre el borde de abajo. Si no cabe junto al elemento, va abajo de la ventana («base») y
 * el recuadro se corta donde empieza el globo (solo se resalta la parte del elemento que se ve).
 */
export function ubicarRecorrido(objetivo: Rectangulo, vista: Tamano, globo: Tamano, superior = 0): UbicacionRecorrido {
  const { foco } = posicionRecorrido(objetivo, vista, globo);
  const arribaZona = superior + ORILLA;
  const abajoZona = vista.alto - ORILLA;
  const fin = foco.arriba + foco.alto;
  const xCentro = Math.max(ORILLA, Math.min(vista.ancho - globo.ancho - ORILLA, foco.izquierda + foco.ancho / 2 - globo.ancho / 2));
  const yLado = Math.max(arribaZona, Math.min(abajoZona - globo.alto, foco.arriba));
  const ancho = vista.ancho > ANCHO_MOVIL_RECORRIDO;
  const candidatos: [LadoGlobo, boolean, number, number][] = [
    ['abajo', fin + SEPARACION >= arribaZona && fin + SEPARACION + globo.alto <= abajoZona, fin + SEPARACION, xCentro],
    ['arriba', foco.arriba - SEPARACION - globo.alto >= arribaZona && foco.arriba - SEPARACION <= abajoZona, foco.arriba - SEPARACION - globo.alto, xCentro],
    ['derecha', ancho && vista.ancho - (foco.izquierda + foco.ancho) >= globo.ancho + SEPARACION + ORILLA, yLado, foco.izquierda + foco.ancho + SEPARACION],
    ['izquierda', ancho && foco.izquierda >= globo.ancho + SEPARACION + ORILLA, yLado, foco.izquierda - SEPARACION - globo.ancho]
  ];
  const elegido = candidatos.find(([, cabe]) => cabe);
  if (elegido) return { foco, globo: { arriba: elegido[2], izquierda: elegido[3] }, lado: elegido[0], recortado: false };
  const yBase = abajoZona - globo.alto;
  const tope = yBase - SEPARACION;
  const recortado = fin > tope && foco.arriba < tope;
  return {
    foco: recortado ? { ...foco, alto: tope - foco.arriba } : foco,
    globo: { arriba: Math.max(arribaZona, yBase), izquierda: Math.max(ORILLA, (vista.ancho - globo.ancho) / 2) },
    lado: 'base',
    recortado
  };
}

/** El recuadro queda entero en la zona útil y el globo no lo tapa. */
function bienUbicado(u: UbicacionRecorrido, vista: Tamano, superior: number): boolean {
  return !u.recortado && u.foco.arriba >= superior + ORILLA - 1 && u.foco.arriba + u.foco.alto <= vista.alto - ORILLA + 1
    && (u.lado !== 'base' || u.globo.arriba >= u.foco.arriba + u.foco.alto + SEPARACION - 1);
}

/**
 * Cuánto desplazar la página (en px, para window.scrollBy) al empezar un paso para que el elemento
 * quede entero a la vista, bajo la barra fija y sin el globo encima: 0 si ya lo está; si no, el menor
 * movimiento que lo logre (arriba de la zona, centrado o abajo) dentro de `rango` (lo que la página puede
 * desplazarse hacia arriba, negativo, y hacia abajo). Un elemento más alto que el espacio
 * libre se lleva arriba de la zona (se resalta su parte visible).
 */
export function desplazamientoRecorrido(objetivo: Rectangulo, vista: Tamano, globo: Tamano, superior = 0,
  rango: { min: number; max: number } = { min: -Infinity, max: Infinity }): number {
  const mover = (d: number) => ubicarRecorrido({ ...objetivo, arriba: objetivo.arriba - d }, vista, globo, superior);
  if (bienUbicado(mover(0), vista, superior)) return 0;
  const arribaZona = superior + ORILLA;
  const alto = objetivo.alto + MARGEN * 2;
  const libre = vista.alto - ORILLA - arribaZona;
  const alTope = objetivo.arriba - MARGEN - arribaZona;
  const opciones = [
    alTope,
    alTope - (libre - alto) / 2,
    objetivo.arriba + objetivo.alto + MARGEN - (vista.alto - ORILLA),
    // Con el globo debajo: el elemento arriba y el globo a continuación.
    alTope,
    // Con el globo en la base: el elemento justo encima de él.
    objetivo.arriba + objetivo.alto + MARGEN + SEPARACION + globo.alto - (vista.alto - ORILLA)
  ].flatMap((d) => [Math.floor(d), Math.ceil(d)]);
  // Solo movimientos posibles (la página no sube más allá del principio ni baja más allá del final).
  const validas = opciones.filter((d) => d >= rango.min && d <= rango.max && bienUbicado(mover(d), vista, superior))
    .sort((a, b) => Math.abs(a) - Math.abs(b));
  return validas[0] ?? Math.max(rango.min, Math.min(rango.max, Math.round(alTope)));
}
