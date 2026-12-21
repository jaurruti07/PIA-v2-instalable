'use client';
// Estado de la sesión para React y cierre por inactividad.
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { sesion, type EstadoSesion } from '@/lib/datos';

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
const MINUTOS_INACTIVIDAD = 30;
/**
 * Límite absoluto de la sesión: horas desde el ingreso (authTime del token, que no cambia al renovarse
 * el token). Aunque haya actividad, a las 12 horas se vuelve a pedir la contraseña.
 */
const HORAS_SESION = 12;
const AVISO_ANTES_MS = 2 * 60_000;
const EVENTOS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
/** Mover el puntero (leer sin hacer clic) también es actividad; se anota como mucho cada 5 s. */
const MOVER_CADA_MS = 5_000;

/** Motivo que muestra la pantalla de ingreso cuando la persona cierra la sesión desde «Mi cuenta». */
export const MOTIVO_SESION_CERRADA = 'Sesión cerrada. Para volver a entrar escriba su correo y contraseña.';

/**
 * Cierra la sesión tras MINUTOS_INACTIVIDAD sin teclado ni puntero y, en cualquier caso, HORAS_SESION
 * después del ingreso. El motivo se muestra en la pantalla de ingreso. Dos minutos antes del cierre
 * por inactividad devuelve `aviso: true` (Marco muestra un aviso fijo con «Seguir conectado», que no
 * desaparece solo); cualquier tecla o clic, o seguir(), lo quita y reinicia la cuenta.
 */
export function useCierrePorInactividad(activo: boolean): { aviso: boolean; seguir: () => void } {
  const ultimo = useRef(0);
  const avisado = useRef(false);
  const inicio = useRef<number | null>(null);
  const [aviso, setAviso] = useState(false);

  const seguir = useCallback(() => {
    ultimo.current = Date.now();
    if (avisado.current) {
      avisado.current = false;
      setAviso(false);
    }
  }, []);

  useEffect(() => {
    if (!activo) return;
    let vigente = true;
    ultimo.current = Date.now();
    inicio.current = null;
    void sesion().inicioDeSesion().then((d) => { if (vigente && d) inicio.current = d.getTime(); });
    for (const ev of EVENTOS) window.addEventListener(ev, seguir, { passive: true });
    const alMover = () => { if (Date.now() - ultimo.current >= MOVER_CADA_MS) seguir(); };
    window.addEventListener('pointermove', alMover, { passive: true });
    const limite = MINUTOS_INACTIVIDAD * 60_000;
    const revisar = () => {
      const ahora = Date.now();
      if (inicio.current !== null && ahora - inicio.current >= HORAS_SESION * 3_600_000) {
        void sesion().cerrar(`Su sesión se cerró porque pasaron ${HORAS_SESION} horas desde que ingresó. Vuelva a ingresar para continuar.`, 'duracion');
        return;
      }
      const inactivo = ahora - ultimo.current;
      if (inactivo >= limite) {
        void sesion().cerrar(`Su sesión se cerró después de ${MINUTOS_INACTIVIDAD} minutos sin actividad.`, 'inactividad');
      } else if (inactivo >= limite - AVISO_ANTES_MS && !avisado.current) {
        avisado.current = true;
        setAviso(true);
      }
    };
    const intervalo = setInterval(revisar, 15_000);
    // Al volver a la pestaña (equipo suspendido, pestaña en segundo plano) se revisa de inmediato.
    const alVolver = () => { if (document.visibilityState === 'visible') revisar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      vigente = false;
      document.removeEventListener('visibilitychange', alVolver);
      clearInterval(intervalo);
      for (const ev of EVENTOS) window.removeEventListener(ev, seguir);
      window.removeEventListener('pointermove', alMover);
      avisado.current = false;
      setAviso(false);
    };
  }, [activo, seguir]);

  return { aviso: activo && aviso, seguir };
}
