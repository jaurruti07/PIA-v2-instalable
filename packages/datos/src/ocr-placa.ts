// Lectura de placas guatemaltecas a partir del texto que devuelve el OCR (escáner de placas).
//
// Port fiel de la lógica del sitio heredado (vehiculos/index.html: evaluateGuatemalanPlateCandidate
// y extractGuatemalanPlateCandidates): mismos prefijos, correcciones de caracteres, puntajes y
// umbrales. Los candidatos se puntúan solo por formato: el padrón completo nunca llega al navegador.
// Toda placa devuelta está en forma canónica (normalizePlate).

import { normalizePlate } from './placa';

/** Prefijos de una letra (O oficial, P particular, M moto, …). */
export const GT_PREFIJOS_1: ReadonlySet<string> = new Set(['O', 'P', 'C', 'A', 'M', 'U', 'T', 'E', 'D', 'G', 'S']);
/** Prefijos de dos letras. */
export const GT_PREFIJOS_2: ReadonlySet<string> = new Set(['TC', 'CD', 'CC', 'MI', 'OI', 'TE', 'MT']);
/** Prefijos de tres letras. */
export const GT_PREFIJOS_3: ReadonlySet<string> = new Set(['DIS']);

/** Nombre del tipo de placa por prefijo (para mostrar "Placa detectada: O-123ABC (Oficial)"). */
export const GT_NOMBRES_TIPO_PLACA: Readonly<Record<string, string>> = {
  O: 'Oficial', P: 'Particular', C: 'Comercial', A: 'Alquiler', M: 'Motocicleta',
  U: 'Urbano', T: 'Turismo / Tráiler', E: 'Estado', D: 'Especial', G: 'Gobierno',
  S: 'Servicio', TC: 'Transporte Comercial', CD: 'Cuerpo Diplomático',
  CC: 'Cuerpo Consular', MI: 'Misión Internacional', OI: 'Organismo Internacional',
  TE: 'Temporal', MT: 'Mototaxi', DIS: 'Distribuidor'
};

/** Palabras impresas en la placa o el vehículo que el OCR suele leer y no son la placa. */
export const GT_PALABRAS_RUIDO: ReadonlySet<string> = new Set([
  'GUATEMALA', 'GUATEMAL', 'GUAT', 'CENTRO', 'AMERICA', 'CENTROAMERICA',
  'REPUBLICA', 'SAT', 'GOBIERNO', 'TRANSITO', 'VEHICULOS', 'VEHICULO',
  'TOYOTA', 'NISSAN', 'HYUNDAI', 'HILUX', 'PICKUP', 'TURBO', 'DIESEL',
  'OFICIAL', 'PARTICULAR', 'COMERCIAL', 'MITSUBISHI', 'SUZUKI', 'HONDA',
  'CHEVROLET', 'FORD', 'MAZDA', 'KIA', 'ISUZU', 'FRONTIER', 'COROLLA'
]);

/** Puntaje desde el que una lectura se considera acierto fuerte (no hacen falta más pasadas). */
export const PUNTAJE_ACIERTO_FUERTE = 112;
/** Puntaje desde el que la placa se consulta automáticamente. */
export const PUNTAJE_ALTA_CONFIANZA = 106;

export interface CandidatoPlaca {
  /** Placa canónica (TIPO-123ABC o TIPO-1234). */
  plate: string;
  /** Placa sin guion. */
  compact: string;
  prefix: string;
  score: number;
  /** Caracteres corregidos respecto a lo leído. */
  diffs: number;
}

export interface CandidatoAcumulado extends CandidatoPlaca {
  /** Veces que la placa apareció entre todas las lecturas. */
  hits: number;
}

/** Texto de una pasada de OCR, con un peso extra según la calidad de la pasada. */
export interface LecturaOcr {
  text: string;
  weight?: number;
}

const COMO_LETRA: Readonly<Record<string, string>> = { '0': 'O', '1': 'I', '2': 'Z', '3': 'E', '4': 'A', '5': 'S', '6': 'G', '7': 'T', '8': 'B' };
const COMO_DIGITO: Readonly<Record<string, string>> = { O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', A: '4', S: '5', G: '6', T: '7', B: '8' };

/** Corrige un carácter que debería ser letra (0→O, 1→I, …). */
export function corregirComoLetra(ch: string): string {
  return COMO_LETRA[ch] ?? ch;
}

/** Corrige un carácter que debería ser dígito (O→0, I→1, …). */
export function corregirComoDigito(ch: string): string {
  return COMO_DIGITO[ch] ?? ch;
}

function ch(s: string, i: number): string {
  return s.charAt(i);
}

function contarDiferencias(a: string, b: string, n: number): number {
  let diffs = 0;
  for (let i = 0; i < n; i++) if (a.charAt(i) !== b.charAt(i)) diffs++;
  return diffs;
}

/** Candidatos de placa para un fragmento de texto (sin espacios ni símbolos). */
export function evaluarCandidatoPlaca(rawToken: unknown): CandidatoPlaca[] {
  const clean = (typeof rawToken === 'string' ? rawToken : '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length < 4 || clean.length > 12 || GT_PALABRAS_RUIDO.has(clean)) return [];

  const results: CandidatoPlaca[] = [];
  const agregar = (compact: string, prefix: string, score: number, diffs: number) => {
    const plate = normalizePlate(compact);
    if (plate) results.push({ plate, compact, prefix, score, diffs });
  };

  const tryStandard7 = (sub: string, subBonus: number) => {
    if (sub.length !== 7) return;
    const p0 = corregirComoLetra(ch(sub, 0));
    const d = corregirComoDigito(ch(sub, 1)) + corregirComoDigito(ch(sub, 2)) + corregirComoDigito(ch(sub, 3));
    const s = corregirComoLetra(ch(sub, 4)) + corregirComoLetra(ch(sub, 5)) + corregirComoLetra(ch(sub, 6));
    if (/^[A-Z]$/.test(p0) && /^\d{3}$/.test(d) && /^[A-Z]{3}$/.test(s)) {
      const combined = p0 + d + s;
      if (GT_PALABRAS_RUIDO.has(combined)) return;
      const diffs = contarDiferencias(combined, sub, 7);
      if (diffs > 3) return;
      let score = 92 + subBonus - diffs * 9;
      if (GT_PREFIJOS_1.has(p0)) score += 16;
      else score -= 10;
      agregar(combined, p0, score, diffs);
    }
  };

  const tryStandard8 = (sub: string, subBonus: number) => {
    if (sub.length !== 8) return;
    const p = corregirComoLetra(ch(sub, 0)) + corregirComoLetra(ch(sub, 1));
    if (!GT_PREFIJOS_2.has(p)) return;
    const d = corregirComoDigito(ch(sub, 2)) + corregirComoDigito(ch(sub, 3)) + corregirComoDigito(ch(sub, 4));
    const s = corregirComoLetra(ch(sub, 5)) + corregirComoLetra(ch(sub, 6)) + corregirComoLetra(ch(sub, 7));
    if (/^\d{3}$/.test(d) && /^[A-Z]{3}$/.test(s)) {
      const combined = p + d + s;
      const diffs = contarDiferencias(combined, sub, 8);
      if (diffs > 3) return;
      agregar(combined, p, 96 + subBonus - diffs * 9, diffs);
    }
  };

  const tryStandard9 = (sub: string, subBonus: number) => {
    if (sub.length !== 9) return;
    const p = corregirComoLetra(ch(sub, 0)) + corregirComoLetra(ch(sub, 1)) + corregirComoLetra(ch(sub, 2));
    if (!GT_PREFIJOS_3.has(p)) return;
    const d = corregirComoDigito(ch(sub, 3)) + corregirComoDigito(ch(sub, 4)) + corregirComoDigito(ch(sub, 5));
    const s = corregirComoLetra(ch(sub, 6)) + corregirComoLetra(ch(sub, 7)) + corregirComoLetra(ch(sub, 8));
    if (/^\d{3}$/.test(d) && /^[A-Z]{3}$/.test(s)) {
      const combined = p + d + s;
      const diffs = contarDiferencias(combined, sub, 9);
      if (diffs > 3) return;
      agregar(combined, p, 94 + subBonus - diffs * 9, diffs);
    }
  };

  // Formato numérico antiguo (TIPO + 3 a 6 dígitos).
  const tryLegacy = (sub: string, subBonus: number) => {
    const m = /^([A-Z0-9]{1,2})([A-Z0-9]{3,6})$/.exec(sub);
    if (!m) return;
    const pFixed = (m[1] ?? '').split('').map(corregirComoLetra).join('');
    if (!GT_PREFIJOS_1.has(pFixed) && !GT_PREFIJOS_2.has(pFixed)) return;
    const digitsFixed = (m[2] ?? '').split('').map(corregirComoDigito).join('');
    if (!/^\d{3,6}$/.test(digitsFixed)) return;
    const combined = pFixed + digitsFixed;
    const diffs = contarDiferencias(combined, sub, sub.length);
    if (diffs > 2) return;
    agregar(combined, pFixed, 62 + subBonus - diffs * 8, diffs);
  };

  if (clean.length === 7) tryStandard7(clean, 8);
  else if (clean.length === 8) {
    tryStandard8(clean, 8);
    tryStandard7(clean.slice(0, 7), -6);
    tryStandard7(clean.slice(1, 8), -6);
  } else if (clean.length === 9) {
    tryStandard9(clean, 8);
    tryStandard8(clean.slice(0, 8), -8);
    tryStandard8(clean.slice(1, 9), -8);
    tryStandard7(clean.slice(1, 8), -10);
    tryStandard7(clean.slice(0, 7), -12);
    tryStandard7(clean.slice(2, 9), -12);
  } else if (clean.length >= 10) {
    for (let i = 0; i <= clean.length - 7; i++) tryStandard7(clean.slice(i, i + 7), -12);
    for (let i = 0; i <= clean.length - 8; i++) tryStandard8(clean.slice(i, i + 8), -10);
  } else {
    // 4 a 6 caracteres
    tryLegacy(clean, 0);
  }
  return results;
}

const RUIDO_TEXTO = /\b(GUATEMALA|GUATEMAL|GUAT|CENTRO\s*AMERICA|CENTROAMERICA|AMERICA|CENTRO|REPUBLICA|SUPERINTENDENCIA|SAT|202[0-9])\b/g;

/**
 * Candidatos de placa a partir de una o varias lecturas de OCR, ordenados de mejor a peor.
 * Una placa que aparece en varias lecturas o fragmentos suma 12 puntos por cada repetición.
 */
export function extraerCandidatosPlaca(lecturas: string | LecturaOcr | ReadonlyArray<string | LecturaOcr>): CandidatoAcumulado[] {
  const scoreMap = new Map<string, CandidatoAcumulado>();
  const lista: ReadonlyArray<string | LecturaOcr> = Array.isArray(lecturas) ? lecturas : [lecturas as string | LecturaOcr];

  for (const entry of lista) {
    const text = typeof entry === 'string' ? entry : (typeof entry.text === 'string' ? entry.text : '');
    const passWeight = typeof entry === 'object' && Number.isFinite(entry.weight) ? (entry.weight ?? 0) : 0;
    const cleanedText = text.toUpperCase().replace(RUIDO_TEXTO, ' ');

    const lines = cleanedText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const rawSpans: string[] = [];
    for (const line of lines) {
      rawSpans.push(line);
      const tokens = line.split(/[^A-Z0-9]+/).filter(Boolean);
      for (let i = 0; i < tokens.length; i++) {
        const t0 = tokens[i] ?? '';
        rawSpans.push(t0);
        if (i + 1 < tokens.length) rawSpans.push(t0 + (tokens[i + 1] ?? ''));
        if (i + 2 < tokens.length) rawSpans.push(t0 + (tokens[i + 1] ?? '') + (tokens[i + 2] ?? ''));
      }
    }
    // Unir líneas adyacentes solo cuando la primera es un prefijo corto (placa de moto "M" / "789GHI").
    for (let i = 0; i + 1 < lines.length; i++) {
      const top = lines[i] ?? '';
      const topClean = top.replace(/[^A-Z0-9]/g, '');
      if (topClean.length >= 1 && topClean.length <= 3) rawSpans.push(top + (lines[i + 1] ?? ''));
    }

    const vistos = new Set<string>();
    for (const span of rawSpans) {
      const compactSpan = span.replace(/[^A-Z0-9]/g, '');
      if (compactSpan.length < 4 || compactSpan.length > 14 || vistos.has(compactSpan)) continue;
      vistos.add(compactSpan);
      for (const m of evaluarCandidatoPlaca(compactSpan)) {
        const prev = scoreMap.get(m.plate);
        const effectiveScore = m.score + passWeight;
        if (!prev) {
          scoreMap.set(m.plate, { ...m, score: effectiveScore, hits: 1 });
        } else {
          prev.hits += 1;
          prev.score = Math.max(prev.score, effectiveScore) + 12;
        }
      }
    }
  }

  return Array.from(scoreMap.values()).sort((a, b) => b.score - a.score);
}

/** Nombre del tipo de placa ("Oficial", "Motocicleta", …) o null si el prefijo no es conocido. */
export function nombreTipoPlaca(plate: string): string | null {
  const prefijo = plate.split('-')[0] ?? '';
  return GT_NOMBRES_TIPO_PLACA[prefijo] ?? null;
}
