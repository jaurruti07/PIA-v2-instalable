// Motor de OCR del escáner: Tesseract.js empaquetado desde npm y cargado solo al usarse.
//
// Sus archivos pesados (worker, núcleo WebAssembly, datos del idioma) se sirven desde el propio
// sitio (/vendor/tesseract/, copiados por scripts/sincronizar-recursos.mjs): nada se pide a un CDN.
// Requisitos de CSP: script-src 'wasm-unsafe-eval' (compilar el WebAssembly), worker-src 'self'
// (worker de mismo origen, sin blob:), connect-src 'self' (descarga de eng.traineddata.gz).
import type Tesseract from 'tesseract.js';

/** Caracteres que puede tener una placa (el OCR no devuelve otros). */
const LISTA_BLANCA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789- ';

const RUTA = '/vendor/tesseract';

let trabajador: Promise<Tesseract.Worker> | null = null;

// Módulo WebAssembly mínimo con una instrucción SIMD (la misma prueba que wasm-feature-detect, que
// Tesseract usa en su worker). Solo se publican dos núcleos (scripts/sincronizar-recursos.mjs):
// con SIMD (todos los navegadores actuales) y sin SIMD (respaldo). La variante «relaxed SIMD» no se
// publica: ahorra 3,9 MB y su ganancia de velocidad es marginal para una placa.
const PRUEBA_SIMD = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);

function nucleo(): string {
  let simd = false;
  try { simd = WebAssembly.validate(PRUEBA_SIMD); } catch { simd = false; }
  return `${RUTA}/core/${simd ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js'}`;
}

function crearTrabajador(): Promise<Tesseract.Worker> {
  return (async () => {
    const tesseract = await import('tesseract.js');
    const worker = await tesseract.createWorker('eng', tesseract.OEM.LSTM_ONLY, {
      workerPath: `${RUTA}/worker.min.js`,
      // Archivo exacto (no la carpeta): así Tesseract no pide la variante «relaxed SIMD».
      corePath: nucleo(),
      langPath: `${RUTA}/lang`,
      gzip: true,
      // Worker desde su URL del mismo origen, no desde un blob: (CSP worker-src 'self').
      workerBlobURL: false
    });
    await worker.setParameters({
      tessedit_char_whitelist: LISTA_BLANCA,
      preserve_interword_spaces: '1'
    });
    return worker;
  })();
}

function obtenerTrabajador(): Promise<Tesseract.Worker> {
  if (!trabajador) {
    trabajador = crearTrabajador();
    // Si falla (p. ej. sin conexión), el siguiente intento vuelve a crearlo.
    trabajador.catch(() => { trabajador = null; });
  }
  return trabajador;
}

/** Modos de segmentación usados: 3 automático, 6 bloque, 7 una línea, 11 texto disperso. */
export type ModoSegmentacion = '3' | '6' | '7' | '11';

/** Lee el texto de un canvas ya procesado. */
export async function leerTexto(canvas: HTMLCanvasElement, modo: ModoSegmentacion): Promise<string> {
  const worker = await obtenerTrabajador();
  await worker.setParameters({
    tessedit_pageseg_mode: modo as Tesseract.PSM,
    tessedit_char_whitelist: LISTA_BLANCA
  });
  const { data } = await worker.recognize(canvas);
  return data.text;
}

/** Libera el worker (al desmontar el escáner). */
export async function liberarOcr(): Promise<void> {
  const actual = trabajador;
  trabajador = null;
  if (!actual) return;
  try {
    const worker = await actual;
    await worker.terminate();
  } catch {
    // No se llegó a crear: nada que liberar.
  }
}
