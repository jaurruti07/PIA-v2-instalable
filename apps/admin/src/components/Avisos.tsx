'use client';
// Avisos breves (toasts) anunciados a lectores de pantalla. Uso: const avisar = useAvisos();
// avisar('Texto', 'exito' | 'error' | 'info', enlace?). Los errores quedan hasta que se cierran; los
// demás se van solos (5 s; 7 s si traen enlace, para dar tiempo a usarlo). Lo anuncia role=status.
//
// Dónde se ve: en UN solo lugar a cualquier ancho, sin mover nunca la página (admin.css):
// - en el marco del panel, en una franja reservada siempre al pie de la barra superior fija
//   (<ZonaAvisos /> de Marco.tsx): nada del contenido queda debajo ni se desplaza al aparecer o irse;
// - con un diálogo modal abierto, superpuesto arriba dentro del diálogo (cada Dialogo pone su
//   <ZonaAvisos />), sobre el título y sin tapar «Cerrar»: lo de fuera de un diálogo modal queda inerte.
//   Al abrirse un diálogo se quita el aviso de éxito o informativo que hubiera (los errores quedan).
// Manda la zona montada más reciente. La región viva es UN mismo nodo que se mueve de zona (no se
// vuelve a crear), así los lectores de pantalla la siguen anunciando. Fuera del marco (ingreso), abajo
// a la derecha.
import {
  createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore,
  type ReactNode
} from 'react';
import { createPortal } from 'react-dom';
import { Icono } from './Icono';

export type TipoAviso = 'info' | 'exito' | 'error';

/** Enlace opcional del aviso (p. ej. «Ver en el sitio público»); se abre en otra pestaña. */
export interface EnlaceAviso {
  href: string;
  texto: string;
}

type Avisar = (mensaje: string, tipo?: TipoAviso, enlace?: EnlaceAviso) => void;

const Contexto = createContext<Avisar>(() => undefined);
const ContextoZona = createContext<(el: HTMLElement, alta: boolean) => void>(() => undefined);

/** Lugar de los avisos: bajo la barra superior del marco y arriba dentro de cada diálogo abierto. */
export function ZonaAvisos() {
  const registrar = useContext(ContextoZona);
  const ref = useRef<HTMLDivElement>(null);
  // De diseño (no pasivo): al cerrarse un diálogo, el aviso sale de su zona ANTES de que se quite del DOM.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    registrar(el, true);
    return () => registrar(el, false);
  }, [registrar]);
  return <div className="zona-avisos" ref={ref} />;
}

const sinSuscripcion = () => () => undefined;

export function useAvisos(): Avisar {
  return useContext(Contexto);
}

const ETIQUETA: Record<TipoAviso, string> = { info: 'Aviso', exito: 'Listo', error: 'Error' };

export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<{ mensaje: string; tipo: TipoAviso; enlace: EnlaceAviso | undefined } | null>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [zonas, setZonas] = useState<readonly HTMLElement[]>([]);
  // La región viva: un nodo propio, creado una vez en el navegador (no en el HTML exportado).
  const enNavegador = useSyncExternalStore(sinSuscripcion, () => true, () => false);
  const region = useMemo(() => (enNavegador ? crearCaja() : null), [enNavegador]);
  const zona = zonas.at(-1) ?? null;
  const error = aviso?.tipo === 'error';

  const lista = useRef<HTMLElement[]>([]);
  const registrar = useCallback((el: HTMLElement, alta: boolean) => {
    lista.current = lista.current.filter((x) => x !== el);
    if (alta) {
      lista.current.push(el);
      // Se abre un diálogo (zona nueva encima de otra): un aviso de éxito o informativo anterior se
      // quita, para no quedar sobre el título del diálogo, que trata de otra cosa (ronda 6). Un error
      // se conserva hasta que se cierre.
      if (lista.current.length > 1) {
        setAviso((a) => (a && a.tipo !== 'error' ? null : a));
        if (temporizador.current) { clearTimeout(temporizador.current); temporizador.current = null; }
      }
    }
    // La zona que se va (un diálogo que se cierra) suelta el aviso en la que queda, sin esperar al render.
    else if (region && el.contains(region)) mover(region, lista.current.at(-1) ?? document.body);
    setZonas([...lista.current]);
  }, [region]);

  const avisar = useCallback<Avisar>((mensaje, tipo = 'info', enlace) => {
    setAviso({ mensaje, tipo, enlace });
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = tipo === 'error' ? null : setTimeout(() => setAviso(null), enlace ? 7000 : 5000);
  }, []);

  useEffect(() => () => { if (temporizador.current) clearTimeout(temporizador.current); }, []);

  // La caja va a la zona vigente (o al final de <body> si no hay ninguna) sin volver a crearse.
  useEffect(() => {
    if (region) mover(region, zona ?? document.body);
  }, [region, zona]);
  useEffect(() => () => { if (region) quitar(region); }, [region]);

  return (
    <Contexto.Provider value={avisar}>
      <ContextoZona.Provider value={registrar}>{children}</ContextoZona.Provider>
      {region ? createPortal(
        <div className="avisos" role={error ? 'alert' : 'status'} aria-live={error ? 'assertive' : 'polite'} aria-atomic="true">{aviso ? (
          <div className={`aviso aviso-${aviso.tipo}`}>
            <div className="aviso-texto" title={aviso.mensaje}>
              <strong className="aviso-etiqueta">{ETIQUETA[aviso.tipo]}</strong>
              <span>{aviso.mensaje}</span>
            </div>
            {/* Fuera del texto: si este se recorta a dos líneas, el enlace sigue a la vista. */}
            {aviso.enlace ? (
              <a href={aviso.enlace.href} target="_blank" rel="noopener noreferrer" className="aviso-enlace">
                <span className="aviso-enlace-texto">{aviso.enlace.texto}</span>
                {/* En pantallas angostas se ve solo la primera palabra («Ver»): el nombre accesible sigue siendo el texto completo, que empieza igual. */}
                <span className="aviso-enlace-corto" aria-hidden="true">{aviso.enlace.texto.split(' ')[0]}</span> <Icono nombre="externo" /><span className="solo-lectores"> (se abre en otra pestaña)</span>
              </a>
            ) : null}
            <button type="button" className="boton-icono" onClick={() => setAviso(null)} aria-label="Cerrar aviso"><Icono nombre="cerrar" /></button>
          </div>
        ) : null}</div>,
        region
      ) : null}
    </Contexto.Provider>
  );
}

/** Caja de la región viva (se mueve entre zonas; `display: contents` en admin.css). */
function crearCaja(): HTMLDivElement {
  const caja = document.createElement('div');
  caja.className = 'caja-avisos';
  return caja;
}

function mover(caja: HTMLElement, destino: HTMLElement): void {
  if (caja.parentElement !== destino) destino.appendChild(caja);
}

function quitar(caja: HTMLElement): void {
  caja.remove();
}
