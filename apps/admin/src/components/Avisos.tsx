'use client';
// Avisos breves (toasts) anunciados a lectores de pantalla. Uso: const avisar = useAvisos();
// avisar('Texto', 'exito' | 'error' | 'info'). Los errores quedan hasta que se cierran.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

export type TipoAviso = 'info' | 'exito' | 'error';
type Avisar = (mensaje: string, tipo?: TipoAviso) => void;

const Contexto = createContext<Avisar>(() => undefined);

export function useAvisos(): Avisar {
  return useContext(Contexto);
}

export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<{ mensaje: string; tipo: TipoAviso } | null>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  const avisar = useCallback<Avisar>((mensaje, tipo = 'info') => {
    setAviso({ mensaje, tipo });
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = tipo === 'error' ? null : setTimeout(() => setAviso(null), 5000);
  }, []);

  useEffect(() => () => { if (temporizador.current) clearTimeout(temporizador.current); }, []);

  return (
    <Contexto.Provider value={avisar}>
      {children}
      <div className="avisos" role={aviso?.tipo === 'error' ? 'alert' : 'status'} aria-live={aviso?.tipo === 'error' ? 'assertive' : 'polite'} aria-atomic="true">
        {aviso ? (
          <div className={`aviso aviso-${aviso.tipo}`}>
            <span>{aviso.mensaje}</span>
            <button type="button" className="boton-icono" onClick={() => setAviso(null)} aria-label="Cerrar aviso">×</button>
          </div>
        ) : null}
      </div>
    </Contexto.Provider>
  );
}
