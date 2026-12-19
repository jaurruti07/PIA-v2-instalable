'use client';
// Avisos breves (toasts) anunciados a lectores de pantalla. Uso: const avisar = useAvisos();
// avisar('Texto', 'error').
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

type Tipo = 'info' | 'error';
type Avisar = (mensaje: string, tipo?: Tipo) => void;

const Contexto = createContext<Avisar>(() => undefined);

export function useAvisos(): Avisar {
  return useContext(Contexto);
}

export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<{ mensaje: string; tipo: Tipo; id: number } | null>(null);
  const [visible, setVisible] = useState(false);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  const avisar = useCallback<Avisar>((mensaje, tipo = 'info') => {
    setAviso({ mensaje, tipo, id: Date.now() });
    setVisible(true);
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => setVisible(false), 3800);
  }, []);

  useEffect(() => () => { if (temporizador.current) clearTimeout(temporizador.current); }, []);

  return (
    <Contexto.Provider value={avisar}>
      {children}
      <div
        className={`aviso-flotante${visible ? ' visible' : ''}${aviso?.tipo === 'error' ? ' error' : ''}`}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {aviso?.mensaje}
      </div>
    </Contexto.Provider>
  );
}
