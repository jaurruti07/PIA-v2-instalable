'use client';
// Búsqueda por voz con la Web Speech API del navegador (SpeechRecognition). Un solo resultado por
// escucha, como en el sitio heredado. Donde no existe (Firefox, por ejemplo) `soportado` es false.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

// Tipos mínimos: la API aún no está en lib.dom de TypeScript.
interface AlternativaReconocida { transcript: string }
interface EventoResultado { results: ArrayLike<ArrayLike<AlternativaReconocida>> }
interface EventoError { error: string }
interface Reconocedor {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: EventoResultado) => void) | null;
  onerror: ((e: EventoError) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type ConstructorReconocedor = new () => Reconocedor;

function constructorReconocedor(): ConstructorReconocedor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: ConstructorReconocedor; webkitSpeechRecognition?: ConstructorReconocedor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** La disponibilidad de la API no cambia durante la visita: no hay nada a qué suscribirse. */
function suscribirNada(): () => void {
  return () => undefined;
}

export interface OpcionesVoz {
  /** Idioma del reconocimiento (BCP 47), p. ej. 'es-GT'. */
  lang: string;
  /** Texto reconocido (ya sin espacios al inicio y al final). */
  onTexto: (texto: string) => void;
}

export interface EstadoVoz {
  soportado: boolean;
  escuchando: boolean;
  alternar: () => void;
  /** Código de error de la última escucha ('not-allowed', 'no-speech', …) o null. */
  error: string | null;
}

export function useBusquedaPorVoz({ lang, onTexto }: OpcionesVoz): EstadoVoz {
  const [escuchando, setEscuchando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reconocedor = useRef<Reconocedor | null>(null);
  const alTexto = useRef(onTexto);

  useEffect(() => { alTexto.current = onTexto; }, [onTexto]);

  // En el HTML estático (servidor) siempre es false; en el navegador, según la API disponible.
  const soportado = useSyncExternalStore(suscribirNada, () => constructorReconocedor() !== null, () => false);

  useEffect(() => () => {
    try { reconocedor.current?.abort(); } catch { /* ya detenido */ }
    reconocedor.current = null;
  }, []);

  const alternar = useCallback(() => {
    if (escuchando) {
      try { reconocedor.current?.stop(); } catch { /* ya detenido */ }
      return;
    }
    const Ctor = constructorReconocedor();
    if (!Ctor) { setError('not-supported'); return; }
    try { reconocedor.current?.abort(); } catch { /* ya detenido */ }
    const r = new Ctor();
    r.lang = lang;
    r.continuous = false;
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onstart = () => { setError(null); setEscuchando(true); };
    r.onresult = (e) => {
      const texto = e.results[0]?.[0]?.transcript.trim() ?? '';
      if (texto) alTexto.current(texto);
    };
    r.onerror = (e) => { setError(e.error || 'error'); };
    r.onend = () => { setEscuchando(false); };
    reconocedor.current = r;
    try {
      r.start();
    } catch {
      setError('start-failed');
      setEscuchando(false);
    }
  }, [escuchando, lang]);

  return { soportado, escuchando, alternar, error };
}
