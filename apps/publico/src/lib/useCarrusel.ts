'use client';
// Carrusel horizontal con desplazamiento nativo (scroll-snap) en lugar de Swiper (sin CDN, sin
// estilos en línea): la pista es una lista desplazable; este hook calcula cuántas tarjetas caben,
// en qué posición está, mueve a una posición (con vuelta al inicio) y avanza solo cada `intervalo`.
// El avance automático se detiene con el puntero encima, con el foco dentro, con la pestaña oculta,
// si se pide menos movimiento o si la persona lo pausa.
import { useCallback, useEffect, useState, type FocusEvent, type RefObject } from 'react';

// Funciones como propiedades (no métodos): se pasan sueltas a onClick sin perder `this`.
export interface Carrusel {
  /** Posiciones posibles (tarjetas - visibles + 1, mínimo 1). */
  posiciones: number;
  actual: number;
  ir: (i: number) => void;
  siguiente: () => void;
  anterior: () => void;
  pausado: boolean;
  alternarPausa: () => void;
  /** Manejadores para el contenedor (pausa con puntero o foco dentro). */
  manejadores: {
    onMouseEnter: () => void;
    onMouseLeave: () => void;
    onFocus: () => void;
    onBlur: (e: FocusEvent) => void;
  };
}

function medidas(pista: HTMLUListElement) {
  const primera = pista.firstElementChild as HTMLElement | null;
  if (!primera) return { paso: 0, visibles: 1, total: 0 };
  const estilo = window.getComputedStyle(pista);
  const hueco = Number.parseFloat(estilo.columnGap || estilo.gap || '0') || 0;
  const paso = primera.getBoundingClientRect().width + hueco;
  const visibles = paso > 0 ? Math.max(1, Math.round((pista.clientWidth + hueco) / paso)) : 1;
  return { paso, visibles, total: pista.children.length };
}

/** `pistaRef` es la lista desplazable (`<ul ref={pistaRef}>`), creada por el componente. */
export function useCarrusel(pistaRef: RefObject<HTMLUListElement | null>, cantidad: number, intervalo: number): Carrusel {
  const [posiciones, setPosiciones] = useState(1);
  const [actual, setActual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [encima, setEncima] = useState(false);
  const [conFoco, setConFoco] = useState(false);
  const [reducido, setReducido] = useState(false);

  const ir = useCallback((i: number) => {
    const pista = pistaRef.current;
    if (!pista) return;
    const { paso, visibles, total } = medidas(pista);
    const max = Math.max(0, total - visibles);
    const destino = i > max ? 0 : i < 0 ? max : i;
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    pista.scrollTo({ left: destino * paso, behavior: suave ? 'smooth' : 'auto' });
    setActual(destino);
  }, [pistaRef]);

  // Recalcula posiciones al cambiar el tamaño o la cantidad de tarjetas; sigue el desplazamiento manual.
  useEffect(() => {
    const pista = pistaRef.current;
    if (!pista) return;
    const actualizar = () => {
      const { paso, visibles, total } = medidas(pista);
      setPosiciones(Math.max(1, total - visibles + 1));
      if (paso > 0) setActual(Math.min(Math.max(0, total - visibles), Math.round(pista.scrollLeft / paso)));
    };
    actualizar();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(actualizar) : null;
    ro?.observe(pista);
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const alDesplazar = () => { clearTimeout(temporizador); temporizador = setTimeout(actualizar, 90); };
    pista.addEventListener('scroll', alDesplazar, { passive: true });
    return () => { ro?.disconnect(); pista.removeEventListener('scroll', alDesplazar); clearTimeout(temporizador); };
  }, [pistaRef, cantidad]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const f = () => setReducido(mq.matches);
    f();
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);

  const detenido = pausado || encima || conFoco || reducido || posiciones < 2;
  useEffect(() => {
    if (detenido) return;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') ir(actual + 1);
    }, intervalo);
    return () => clearInterval(id);
  }, [detenido, intervalo, ir, actual]);

  return {
    posiciones,
    actual,
    ir,
    siguiente: () => ir(actual + 1),
    anterior: () => ir(actual - 1),
    pausado,
    alternarPausa: () => setPausado((v) => !v),
    manejadores: {
      onMouseEnter: () => setEncima(true),
      onMouseLeave: () => setEncima(false),
      onFocus: () => setConFoco(true),
      onBlur: (e: FocusEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setConFoco(false);
      }
    }
  };
}
