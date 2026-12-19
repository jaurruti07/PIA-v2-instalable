'use client';
// Estado de la sesión para React y cierre por inactividad.
import { createContext, useContext, useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { sesion, type EstadoSesion } from '@/lib/datos';
import { useAvisos } from './Avisos';

const CARGANDO: EstadoSesion = { tipo: 'cargando' };
const Contexto = createContext<EstadoSesion>(CARGANDO);

export function useSesion(): EstadoSesion {
  return useContext(Contexto);
}

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const estado = useSyncExternalStore(
    (oyente) => sesion().suscribir(oyente),
    () => sesion().estado(),
    () => CARGANDO
  );
  return <Contexto.Provider value={estado}>{children}</Contexto.Provider>;
}

/** Minutos sin actividad antes de cerrar la sesión (equipos compartidos en oficinas). */
export const MINUTOS_INACTIVIDAD = 30;
const AVISO_ANTES_MS = 2 * 60_000;
const EVENTOS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

/** Cierra la sesión tras MINUTOS_INACTIVIDAD sin teclado ni puntero; avisa 2 minutos antes. */
export function useCierrePorInactividad(activo: boolean): void {
  const avisar = useAvisos();
  const ultimo = useRef(0);
  const avisado = useRef(false);

  useEffect(() => {
    if (!activo) return;
    ultimo.current = Date.now();
    const marcar = () => { ultimo.current = Date.now(); avisado.current = false; };
    for (const ev of EVENTOS) window.addEventListener(ev, marcar, { passive: true });
    const limite = MINUTOS_INACTIVIDAD * 60_000;
    const intervalo = setInterval(() => {
      const inactivo = Date.now() - ultimo.current;
      if (inactivo >= limite) {
        void sesion().cerrar(`Su sesión se cerró después de ${MINUTOS_INACTIVIDAD} minutos sin actividad.`);
      } else if (inactivo >= limite - AVISO_ANTES_MS && !avisado.current) {
        avisado.current = true;
        avisar('Su sesión se cerrará en 2 minutos por inactividad. Mueva el ratón o pulse una tecla para continuar.', 'info');
      }
    }, 15_000);
    return () => {
      clearInterval(intervalo);
      for (const ev of EVENTOS) window.removeEventListener(ev, marcar);
    };
  }, [activo, avisar]);
}
