'use client';
// `?nuevo=1` en la URL (botón «Nuevo…» de las tarjetas de «Mi trabajo»): al llegar a la pantalla se
// abre el formulario de alta una sola vez y el parámetro se quita de la URL (recargar no lo reabre).
// `listo`: la pantalla ya puede abrir el formulario (p. ej. Riesgo, cuando ya eligió el ciclo).
import { useEffect, useRef } from 'react';

export function useNuevoDesdeUrl(abrir: () => void, listo = true): void {
  const abrirRef = useRef(abrir);
  useEffect(() => { abrirRef.current = abrir; });
  useEffect(() => {
    if (!listo) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('nuevo') !== '1') return;
    url.searchParams.delete('nuevo');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    abrirRef.current();
  }, [listo]);
}
