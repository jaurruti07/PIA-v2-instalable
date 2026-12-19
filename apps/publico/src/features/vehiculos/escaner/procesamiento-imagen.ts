// Preparación de la imagen de la placa antes del OCR (todo en el navegador, sin servicios externos).
// Port del sitio heredado: estiramiento de contraste 2–98 %, enfoque 3×3 y binarización
// (Otsu, adaptativa por media local o invertida), más el recorte del marco guía.

export type ModoProcesado = 'contrast' | 'otsu' | 'adaptive' | 'inverted';

export interface OpcionesProcesado {
  cropTop?: number;
  cropBottom?: number;
  cropLeft?: number;
  cropRight?: number;
  targetWidth?: number;
  mode?: ModoProcesado;
  pad?: number;
}

export interface CanvasProcesado {
  canvas: HTMLCanvasElement;
  /** Luminosidad media del recorte (0–255) antes del procesado. */
  luminosidadMedia: number;
}

function contexto2d(canvas: HTMLCanvasElement, leerSeguido = false): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', leerSeguido ? { willReadFrequently: true } : undefined);
  if (!ctx) throw new Error('El navegador no permite dibujar en canvas.');
  return ctx;
}

function nuevoCanvas(ancho: number, alto: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = ancho;
  c.height = alto;
  return c;
}

/** Recorta, escala y binariza una región del canvas de origen para el OCR. */
export function procesarCanvasPlaca(origen: HTMLCanvasElement, opciones: OpcionesProcesado = {}): CanvasProcesado {
  const {
    cropTop = 0, cropBottom = 1, cropLeft = 0, cropRight = 1,
    targetWidth = 900, mode = 'contrast', pad = 26
  } = opciones;

  const sx = Math.max(0, Math.floor(origen.width * cropLeft));
  const sy = Math.max(0, Math.floor(origen.height * cropTop));
  const sw = Math.max(16, Math.floor(origen.width * (cropRight - cropLeft)));
  const sh = Math.max(16, Math.floor(origen.height * (cropBottom - cropTop)));

  const scale = targetWidth / sw;
  const w = Math.max(120, Math.round(sw * scale));
  const h = Math.max(48, Math.round(sh * scale));

  const work = nuevoCanvas(w, h);
  const wctx = contexto2d(work, true);
  wctx.imageSmoothingEnabled = true;
  wctx.imageSmoothingQuality = 'high';
  wctx.drawImage(origen, sx, sy, sw, sh, 0, 0, w, h);

  const imgData = wctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const n = w * h;
  const gray = new Uint8ClampedArray(n);
  const hist = new Uint32Array(256);
  let lumSum = 0;

  for (let i = 0; i < n; i++) {
    const idx = i * 4;
    const g = Math.round(0.299 * (d[idx] ?? 0) + 0.587 * (d[idx + 1] ?? 0) + 0.114 * (d[idx + 2] ?? 0));
    gray[i] = g;
    hist[g] = (hist[g] ?? 0) + 1;
    lumSum += g;
  }
  const meanLum = lumSum / Math.max(1, n);

  // Estiramiento de contraste por percentiles (2 % – 98 %).
  const lowCut = Math.floor(n * 0.02);
  const highCut = Math.floor(n * 0.98);
  let acc = 0;
  let pLow = 0;
  let pHigh = 255;
  for (let v = 0; v < 256; v++) {
    acc += hist[v] ?? 0;
    if (acc >= lowCut) { pLow = v; break; }
  }
  acc = 0;
  for (let v = 255; v >= 0; v--) {
    acc += hist[v] ?? 0;
    if (acc >= n - highCut) { pHigh = v; break; }
  }
  const range = Math.max(16, pHigh - pLow);
  const stretched = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) {
    let val = Math.round((((gray[i] ?? 0) - pLow) * 255) / range);
    if (mode === 'inverted') val = 255 - val;
    stretched[i] = val;
  }

  // Enfoque suave 3×3.
  const px = (i: number) => stretched[i] ?? 0;
  const sharp = new Uint8ClampedArray(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        sharp[idx] = px(idx);
        continue;
      }
      sharp[idx] = px(idx) * 5 - px(idx - 1) - px(idx + 1) - px(idx - w) - px(idx + w);
    }
  }

  const finalPix = new Uint8ClampedArray(n);
  if (mode === 'otsu' || mode === 'inverted') {
    const sHist = new Uint32Array(256);
    for (let i = 0; i < n; i++) { const v = sharp[i] ?? 0; sHist[v] = (sHist[v] ?? 0) + 1; }
    let totalWeighted = 0;
    for (let t = 0; t < 256; t++) totalWeighted += t * (sHist[t] ?? 0);
    let sumB = 0;
    let wB = 0;
    let maxVar = -1;
    let threshold = 128;
    for (let t = 0; t < 256; t++) {
      wB += sHist[t] ?? 0;
      if (wB === 0) continue;
      const wF = n - wB;
      if (wF === 0) break;
      sumB += t * (sHist[t] ?? 0);
      const mB = sumB / wB;
      const mF = (totalWeighted - sumB) / wF;
      const varBetween = wB * wF * (mB - mF) * (mB - mF);
      if (varBetween > maxVar) { maxVar = varBetween; threshold = t; }
    }
    for (let i = 0; i < n; i++) finalPix[i] = (sharp[i] ?? 0) <= threshold ? 0 : 255;
  } else if (mode === 'adaptive') {
    // Umbral por media local con tabla de sumas acumuladas.
    const W1 = w + 1;
    const sat = new Float64Array(W1 * (h + 1));
    const s = (i: number) => sat[i] ?? 0;
    for (let y = 0; y < h; y++) {
      let rowSum = 0;
      for (let x = 0; x < w; x++) {
        rowSum += sharp[y * w + x] ?? 0;
        sat[(y + 1) * W1 + (x + 1)] = s(y * W1 + (x + 1)) + rowSum;
      }
    }
    const rad = Math.max(12, Math.round(w * 0.025));
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - rad);
      const y1 = Math.min(h - 1, y + rad);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - rad);
        const x1 = Math.min(w - 1, x + rad);
        const area = (x1 - x0 + 1) * (y1 - y0 + 1);
        const sum = s((y1 + 1) * W1 + (x1 + 1)) - s(y0 * W1 + (x1 + 1)) - s((y1 + 1) * W1 + x0) + s(y0 * W1 + x0);
        const idx = y * w + x;
        finalPix[idx] = (sharp[idx] ?? 0) < (sum / area) * 0.87 ? 0 : 255;
      }
    }
  } else {
    finalPix.set(sharp);
  }

  for (let i = 0; i < n; i++) {
    const idx = i * 4;
    const v = finalPix[i] ?? 0;
    d[idx] = v;
    d[idx + 1] = v;
    d[idx + 2] = v;
    d[idx + 3] = 255;
  }
  wctx.putImageData(imgData, 0, 0);

  const out = nuevoCanvas(w + pad * 2, h + pad * 2);
  const octx = contexto2d(out);
  octx.fillStyle = '#ffffff';
  octx.fillRect(0, 0, out.width, out.height);
  octx.drawImage(work, pad, pad);
  return { canvas: out, luminosidadMedia: Math.round(meanLum) };
}

interface Rect { x: number; y: number; w: number; h: number }

function rectRelativo(visor: HTMLElement, marco: HTMLElement): Rect {
  const v = visor.getBoundingClientRect();
  const r = marco.getBoundingClientRect();
  return { x: r.left - v.left, y: r.top - v.top, w: r.width, h: r.height };
}

/** Recorta del video la zona del marco guía (el video se muestra con object-fit: cover). */
export function recortarMarcoDeVideo(visor: HTMLElement, marco: HTMLElement, video: HTMLVideoElement): HTMLCanvasElement {
  const vw = visor.clientWidth || 640;
  const vh = visor.clientHeight || 400;
  const srcW = video.videoWidth || 1280;
  const srcH = video.videoHeight || 720;
  const scale = Math.max(vw / srcW, vh / srcH);
  const offsetX = (vw - srcW * scale) / 2;
  const offsetY = (vh - srcH * scale) / 2;
  const r = rectRelativo(visor, marco);

  const sxRaw = (r.x - offsetX) / scale;
  const syRaw = (r.y - offsetY) / scale;
  const swRaw = r.w / scale;
  const shRaw = r.h / scale;
  const padX = swRaw * 0.05;
  const padY = shRaw * 0.07;
  const sx = Math.max(0, Math.floor(sxRaw - padX));
  const sy = Math.max(0, Math.floor(syRaw - padY));
  const sw = Math.min(srcW - sx, Math.ceil(swRaw + padX * 2));
  const sh = Math.min(srcH - sy, Math.ceil(shRaw + padY * 2));

  const recorte = nuevoCanvas(Math.max(320, sw), Math.max(160, sh));
  contexto2d(recorte).drawImage(video, sx, sy, sw, sh, 0, 0, recorte.width, recorte.height);
  return recorte;
}

export interface TransformacionImagen { zoom: number; panX: number; panY: number }

/**
 * Recorta de la imagen subida la zona del marco guía, teniendo en cuenta zoom y arrastre
 * (la imagen se muestra con object-fit: contain), y devuelve también la imagen completa reducida.
 */
export function recortarMarcoDeImagen(
  visor: HTMLElement,
  marco: HTMLElement,
  img: HTMLImageElement,
  t: TransformacionImagen
): { recorte: HTMLCanvasElement; completa: HTMLCanvasElement } {
  const vw = visor.clientWidth || 640;
  const vh = visor.clientHeight || 400;
  const srcW = img.naturalWidth || img.width || 800;
  const srcH = img.naturalHeight || img.height || 600;
  const baseScale = Math.min(vw / srcW, vh / srcH);
  const effScale = baseScale * t.zoom;
  const imgLeft = vw / 2 + t.panX - (srcW * effScale) / 2;
  const imgTop = vh / 2 + t.panY - (srcH * effScale) / 2;
  const r = rectRelativo(visor, marco);

  const sxRaw = (r.x - imgLeft) / effScale;
  const syRaw = (r.y - imgTop) / effScale;
  const swRaw = r.w / effScale;
  const shRaw = r.h / effScale;
  const sx = Math.max(0, Math.floor(sxRaw - swRaw * 0.04));
  const sy = Math.max(0, Math.floor(syRaw - shRaw * 0.06));
  const ex = Math.min(srcW, Math.ceil(sxRaw + swRaw * 1.04));
  const ey = Math.min(srcH, Math.ceil(syRaw + shRaw * 1.06));
  const sw = Math.max(32, ex - sx);
  const sh = Math.max(24, ey - sy);

  const recorte = nuevoCanvas(sw, sh);
  contexto2d(recorte).drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const maxDim = 1280;
  const fScale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const completa = nuevoCanvas(Math.max(100, Math.round(srcW * fScale)), Math.max(100, Math.round(srcH * fScale)));
  contexto2d(completa).drawImage(img, 0, 0, completa.width, completa.height);

  return { recorte, completa };
}

/** Miniatura del recorte como URL blob: (sin data:, para una CSP img-src más estrecha). */
export function urlMiniatura(canvas: HTMLCanvasElement): Promise<string | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : null), 'image/jpeg', 0.85);
  });
}
