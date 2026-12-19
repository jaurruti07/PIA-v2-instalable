'use client';
// Lectura en voz alta con la síntesis de voz del navegador (speechSynthesis), sin servicios externos.
//
//   const voz = useLecturaVoz();
//   voz.leer(texto, { lang: vozPara(idioma), velocidad: 1 });   // reemplaza lo que se esté leyendo
//   voz.detener();
//   voz.soportada / voz.leyendo                                // para la interfaz
//
// Una sola lectura a la vez en todo el sitio (speechSynthesis es global): leer() cancela la anterior,
// aunque la haya empezado otro componente. Al desmontarse, el componente detiene lo que él leía.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Idioma } from '@/i18n/idiomas';

export interface OpcionesLectura {
  /** Etiqueta BCP 47 de la voz (por defecto es-GT). */
  lang?: string;
  /** 0.5 a 2 (por defecto 0.95, como el sitio heredado). */
  velocidad?: number;
}

export interface LecturaVoz {
  /** false en el HTML estático y en navegadores sin speechSynthesis. */
  soportada: boolean;
  /** true mientras se lee algo que pidió este componente. */
  leyendo: boolean;
  leer(texto: string, opciones?: OpcionesLectura): boolean;
  detener(): void;
}

/**
 * Voz para un idioma del sitio. No hay voces sintéticas para idiomas mayas: se usa la voz de
 * Guatemala en español, igual que el sitio heredado.
 */
export function vozPara(idioma: Idioma | string): string {
  return idioma === 'en' ? 'en-US' : 'es-GT';
}

const sinSuscripcion = () => () => undefined;

function haySintesis(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
}

export function useLecturaVoz(): LecturaVoz {
  const soportada = useSyncExternalStore(sinSuscripcion, haySintesis, () => false);
  const [leyendo, setLeyendo] = useState(false);
  // Turno de la lectura actual: los eventos de una lectura cancelada no apagan la siguiente.
  const turno = useRef(0);
  const propia = useRef(false);

  const detener = useCallback(() => {
    turno.current += 1;
    if (haySintesis() && propia.current) window.speechSynthesis.cancel();
    propia.current = false;
    setLeyendo(false);
  }, []);

  const leer = useCallback((texto: string, opciones: OpcionesLectura = {}) => {
    const limpio = texto.trim();
    if (!haySintesis() || !limpio) return false;
    const s = window.speechSynthesis;
    s.cancel();
    const mio = ++turno.current;
    const u = new SpeechSynthesisUtterance(limpio.slice(0, 8000));
    u.lang = opciones.lang ?? 'es-GT';
    u.rate = Math.min(2, Math.max(0.5, opciones.velocidad ?? 0.95));
    const fin = () => {
      if (turno.current !== mio) return;
      propia.current = false;
      setLeyendo(false);
    };
    u.onend = fin;
    u.onerror = fin;
    propia.current = true;
    setLeyendo(true);
    s.speak(u);
    return true;
  }, []);

  useEffect(() => () => {
    turno.current += 1;
    if (propia.current && haySintesis()) window.speechSynthesis.cancel();
  }, []);

  return { soportada, leyendo, leer, detener };
}
