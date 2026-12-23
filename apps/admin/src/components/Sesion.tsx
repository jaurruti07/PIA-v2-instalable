'use client';
// Estado de la sesión para React y cierre por inactividad.
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { HORAS_SESION, MINUTOS_INACTIVIDAD } from '@pia/datos/admin';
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

const AVISO_ANTES_MS = 2 * 60_000;
const EVENTOS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
/** Mover el puntero (leer sin hacer clic) también es actividad; se anota como mucho cada 5 s. */
const MOVER_CADA_MS = 5_000;
const REVISAR_CADA_MS = 15_000;
/** Cada cuánto, como mucho, se avisa al servidor de que la persona sigue trabajando. */
const AVISAR_SERVIDOR_CADA_MS = 5 * 60_000;
/** Última actividad en cualquier pestaña del panel: la sesión es del navegador, no de la pestaña. */
const CLAVE_ACTIVIDAD = 'pia_admin_actividad';

/** Motivo que muestra la pantalla de ingreso cuando la persona cierra la sesión desde «Mi cuenta». */
export const MOTIVO_SESION_CERRADA = 'Sesión cerrada. Para volver a entrar escriba su correo y contraseña.';

function anotarActividad(ms: number): void {
  try { window.localStorage.setItem(CLAVE_ACTIVIDAD, String(ms)); } catch { /* sin almacenamiento: cada pestaña cuenta sola */ }
}

function actividadDeOtraPestana(): number {
  try { return Number(window.localStorage.getItem(CLAVE_ACTIVIDAD)) || 0; } catch { return 0; }
}

/**
 * Cierra la sesión tras MINUTOS_INACTIVIDAD sin teclado ni puntero en ninguna pestaña del panel y, en
 * cualquier caso, HORAS_SESION después del ingreso. El motivo se muestra en la pantalla de ingreso. Dos
 * minutos antes del cierre por inactividad devuelve `aviso: true` (Marco muestra un aviso fijo con
 * «Seguir conectado», que no desaparece solo); cualquier tecla o clic, o seguir(), lo quita y reinicia
 * la cuenta.
 *
 * El servidor aplica los mismos límites con las peticiones que recibe: mientras la persona trabaja sin
 * guardar nada (leyendo, llenando un formulario largo) se le avisa cada 5 minutos.
 */
export function useCierrePorInactividad(activo: boolean): { aviso: boolean; seguir: () => void } {
  const ultimo = useRef(0);
  const avisadoServidor = useRef(0);
  const avisado = useRef(false);
  const [aviso, setAviso] = useState(false);

  const quitarAviso = useCallback(() => {
    if (!avisado.current) return;
    avisado.current = false;
    setAviso(false);
  }, []);

  const avisarServidor = useCallback(() => {
    avisadoServidor.current = Date.now();
    void sesion().registrarActividad();
  }, []);

  const seguir = useCallback(() => {
    const ahora = Date.now();
    if (ahora - ultimo.current >= MOVER_CADA_MS) anotarActividad(ahora);
    ultimo.current = ahora;
    // Con el aviso en pantalla al servidor le quedan minutos: se le avisa ya.
    if (avisado.current) avisarServidor();
    quitarAviso();
  }, [avisarServidor, quitarAviso]);

  useEffect(() => {
    if (!activo) return;
    ultimo.current = Date.now();
    avisadoServidor.current = ultimo.current;
    anotarActividad(ultimo.current);
    for (const ev of EVENTOS) window.addEventListener(ev, seguir, { passive: true });
    const alMover = () => { if (Date.now() - ultimo.current >= MOVER_CADA_MS) seguir(); };
    window.addEventListener('pointermove', alMover, { passive: true });
    const limite = MINUTOS_INACTIVIDAD * 60_000;
    const revisar = () => {
      const ahora = Date.now();
      if ((sesion().abiertaHace() ?? 0) >= HORAS_SESION * 3_600_000) {
        void sesion().cerrar(`Su sesión se cerró porque pasaron ${HORAS_SESION} horas desde que ingresó. Vuelva a ingresar para continuar.`, 'duracion');
        return;
      }
      const inactivo = ahora - Math.max(ultimo.current, actividadDeOtraPestana());
      if (inactivo >= limite) {
        void sesion().cerrar(`Su sesión se cerró después de ${MINUTOS_INACTIVIDAD} minutos sin actividad.`, 'inactividad');
        return;
      }
      if (inactivo < limite - AVISO_ANTES_MS) quitarAviso();
      else if (!avisado.current) {
        avisado.current = true;
        setAviso(true);
      }
      if (ultimo.current > avisadoServidor.current && ahora - avisadoServidor.current >= AVISAR_SERVIDOR_CADA_MS) avisarServidor();
    };
    const intervalo = setInterval(revisar, REVISAR_CADA_MS);
    // Al volver a la pestaña (equipo suspendido, pestaña en segundo plano) se revisa de inmediato.
    const alVolver = () => { if (document.visibilityState === 'visible') revisar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      clearInterval(intervalo);
      for (const ev of EVENTOS) window.removeEventListener(ev, seguir);
      window.removeEventListener('pointermove', alMover);
      quitarAviso();
    };
  }, [activo, avisarServidor, quitarAviso, seguir]);

  return { aviso: activo && aviso, seguir };
}
