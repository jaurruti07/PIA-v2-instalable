'use client';
// Diálogo de confirmación con promesa: const confirmar = useConfirmar();
// if (await confirmar({ titulo, mensaje, accion: 'Eliminar', peligro: true })) …
import { createContext, useCallback, useContext, useId, useRef, useState, type ReactNode } from 'react';
import { Dialogo } from './Dialogo';

export interface OpcionesConfirmar {
  titulo: string;
  mensaje: string;
  accion?: string;
  /** Texto del botón seguro (por omisión «Cancelar»). */
  cancelar?: string;
  peligro?: boolean;
}

type Confirmar = (o: OpcionesConfirmar) => Promise<boolean>;

const Contexto = createContext<Confirmar>(() => Promise.resolve(false));

export function useConfirmar(): Confirmar {
  return useContext(Contexto);
}

export function ProveedorConfirmar({ children }: { children: ReactNode }) {
  const [opciones, setOpciones] = useState<OpcionesConfirmar | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const tituloId = useId();

  const confirmar = useCallback<Confirmar>((o) => {
    resolver.current?.(false);
    setOpciones(o);
    return new Promise<boolean>((r) => { resolver.current = r; });
  }, []);

  const cerrar = (valor: boolean) => {
    resolver.current?.(valor);
    resolver.current = null;
    setOpciones(null);
  };

  return (
    <Contexto.Provider value={confirmar}>
      {children}
      <Dialogo abierto={opciones !== null} onCerrar={() => cerrar(false)} tituloId={tituloId} className="dialogo-confirmar">
        {opciones ? (
          <div className="dialogo-cuerpo">
            <h2 id={tituloId}>{opciones.titulo}</h2>
            <p>{opciones.mensaje}</p>
            <div className="acciones">
              {/* eslint-disable-next-line jsx-a11y/no-autofocus -- confirmación destructiva: el foco inicial va a Cancelar (patrón de diálogo de alerta WAI-ARIA) */}
              <button type="button" className="boton secundario" onClick={() => cerrar(false)} autoFocus>{opciones.cancelar ?? 'Cancelar'}</button>
              <button type="button" className={`boton ${opciones.peligro ? 'peligro' : 'primario'}`} onClick={() => cerrar(true)}>
                {opciones.accion ?? 'Confirmar'}
              </button>
            </div>
          </div>
        ) : null}
      </Dialogo>
    </Contexto.Provider>
  );
}
