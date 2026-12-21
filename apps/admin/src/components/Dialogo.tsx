'use client';
// Diálogo modal accesible sobre <dialog> nativo: el navegador atrapa el foco, cierra con Esc,
// vuelve inerte el resto de la página y devuelve el foco al elemento que lo abrió.
//
// Guardia de cambios sin guardar (para TODOS los formularios del panel, sin código en cada uno):
// - Al abrirse (y al primer toque del teclado o del puntero) toma una huella de los valores de sus
//   campos. Esc, «Cancelar» y «Cerrar ventana» (los formularios llaman a pedirCierre() de
//   useDialogo()) comparan con esa huella: si hay cambios, preguntan antes de descartarlos con la
//   confirmación común del panel (useConfirmar, un <dialog> HERMANO, nunca anidado: un <dialog> dentro
//   de otro reenvía sus eventos close/cancel al de afuera por el árbol de React, y «Seguir editando» o
//   Esc cerraban o reabrían el formulario).
// - Los cambios sin guardar se declaran con useCambiosSinGuardar: el menú, las migas, «Mi cuenta», el
//   historial y la recarga también preguntan (ver ./CambiosPendientes.tsx).
// - Mientras un formulario guarda (useOcupadoDialogo(true)) el diálogo no se cierra: así un error del
//   guardado siempre queda a la vista dentro del formulario.
// - Foco: al abrir, el primer campo (no el aviso ni el cuerpo desplazable); si el guardado falla, el
//   primer campo con error (o el mensaje de error); al cerrar, el navegador lo devuelve a quien abrió.
//   Si el foco se pierde de todos modos (quien abrió estaba dentro de otro diálogo que se cerró en el
//   mismo momento, p. ej. «Descartar cambios»), se devuelve a quien abrió este diálogo si sigue en la
//   página. «Seguir editando» devuelve el foco al último campo que lo tuvo (no a «Cerrar ventana»).
// - Chrome puede cerrar el diálogo con un segundo Esc aunque se cancele el evento: si eso pasa con
//   cambios o con un guardado en curso, el diálogo se vuelve a abrir.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type SyntheticEvent } from 'react';
import { useAvisos, ZonaAvisos } from './Avisos';
import { CONFIRMAR_DESCARTE, useCambiosSinGuardar, useCerrarConAtras } from './CambiosPendientes';
import { useConfirmar } from './Confirmar';
import { SIN_CAMBIOS } from '@/lib/errores';

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  /** id del encabezado que da nombre al diálogo. */
  tituloId: string;
  className?: string;
  /**
   * Formulario de EDICIÓN de un registro que ya existe: «Guardar» sin ningún cambio no escribe nada
   * (ni bitácora): avisa «No hay cambios que guardar» y cierra. Se compara lo escrito con lo que había
   * al abrir, normalizado como al guardar (NFC, espacios colapsados, sin espacios en los bordes): volver
   * a escribir el mismo valor tampoco es un cambio. La capa de datos lo confirma (ErrorDatos
   * 'sin-cambios', que lib/errores.ts trata igual).
   */
  edicion?: boolean;
  children: ReactNode;
}

interface GuardiaDialogo {
  /** Cierra el diálogo si no hay guardado en curso; con cambios sin guardar, pregunta antes. */
  pedirCierre: () => void;
  /** Marca o desmarca un guardado en curso (bloquea el cierre). */
  marcarOcupado: (ocupado: boolean) => void;
  /** Hay cambios sin guardar en los campos del diálogo. */
  sinGuardar: boolean;
}

const Contexto = createContext<GuardiaDialogo | null>(null);

/** Guardia del diálogo que contiene al componente (null fuera de un diálogo). */
export function useDialogo(): GuardiaDialogo | null {
  return useContext(Contexto);
}

/** Bloquea el cierre del diálogo mientras `ocupado` sea verdadero (guardado en curso). */
export function useOcupadoDialogo(ocupado: boolean): void {
  const guardia = useDialogo();
  useEffect(() => {
    guardia?.marcarOcupado(ocupado);
    return () => guardia?.marcarOcupado(false);
  }, [guardia, ocupado]);
}

/** Huella de los valores de los campos del diálogo (sin botones). */
/** Valor como lo deja la limpieza al guardar (limpiarTexto de @pia/datos): para «¿cambió algo?». */
const normalizar = (v: string) => v.normalize('NFC').replace(/[\t\n\r]+/g, ' ').replace(/\s+/g, ' ').trim();

function huella(d: HTMLDialogElement, normal = false): string {
  const partes: string[] = [];
  d.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea').forEach((el, i) => {
    // data-fuera-de-huella: campos que no son «trabajo» (la contraseña de la reautenticación).
    if (el.dataset.fueraDeHuella !== undefined) return;
    if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) partes.push(`${i}:${el.checked ? '1' : '0'}`);
    else if (el instanceof HTMLSelectElement && el.multiple) partes.push(`${i}:${[...el.selectedOptions].map((o) => o.value).join(',')}`);
    else partes.push(`${i}:${normal ? normalizar(el.value) : el.value}`);
  });
  return partes.join('\u0001');
}

const CAMPOS = 'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])';

/** Primer campo del diálogo; si tiene un elemento con autofocus, ese manda (confirmaciones). */
function enfocarInicio(d: HTMLDialogElement): void {
  if (d.querySelector('[autofocus]')) return;
  d.querySelector<HTMLElement>(CAMPOS)?.focus();
}

/** Devuelve el foco a `destino` solo si se perdió (quedó en <body>) y el elemento sigue usable. */
function devolverFoco(destino: Element | null): void {
  const activo = document.activeElement;
  if (activo && activo !== document.body && activo.isConnected) return;
  if (destino instanceof HTMLElement && destino.isConnected && !destino.matches(':disabled') && !destino.closest('[inert]')) destino.focus();
}

/** Tras un guardado fallido: el primer campo con error, o el mensaje de error del formulario. */
function enfocarError(d: HTMLDialogElement): void {
  const invalido = d.querySelector<HTMLElement>('[aria-invalid="true"]');
  if (invalido) {
    invalido.focus();
    return;
  }
  const error = d.querySelector<HTMLElement>('.error-formulario');
  if (error) {
    error.focus();
    return;
  }
  if (!d.contains(document.activeElement) || document.activeElement === d) enfocarInicio(d);
}

export function Dialogo({ abierto, onCerrar, tituloId, className, edicion = false, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const base = useRef<string | null>(null);
  /** Huella normalizada de lo que había (para «Guardar» sin cambios en una edición). */
  const baseNormal = useRef<string | null>(null);
  const tocado = useRef(false);
  const ocupado = useRef(false);
  const preguntando = useRef(false);
  const abiertoRef = useRef(abierto);
  const onCerrarRef = useRef(onCerrar);
  /** Elemento con el foco al abrir (para devolvérselo si al cerrar el foco se pierde). */
  const quienAbrio = useRef<Element | null>(null);
  /** Último campo del diálogo que tuvo el foco (para «Seguir editando»). */
  const ultimoCampo = useRef<HTMLElement | null>(null);
  const [sinGuardar, setSinGuardar] = useState(false);
  const avisar = useAvisos();
  const confirmar = useConfirmar();
  useCambiosSinGuardar(abierto && sinGuardar);

  useEffect(() => {
    abiertoRef.current = abierto;
    onCerrarRef.current = onCerrar;
  });

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) {
      quienAbrio.current = document.activeElement;
      ultimoCampo.current = null;
      d.showModal();
      enfocarInicio(d);
      base.current = huella(d);
      baseNormal.current = huella(d, true);
      tocado.current = false;
    }
    if (!abierto && d.open) d.close();
    if (!abierto && quienAbrio.current) {
      const destino = quienAbrio.current;
      quienAbrio.current = null;
      // Después de que el navegador haga su propia devolución del foco (y de cerrar otro diálogo a la vez).
      setTimeout(() => devolverFoco(destino), 0);
    }
  }, [abierto]);

  const sucio = useCallback(() => {
    const d = ref.current;
    return !!d && base.current !== null && huella(d) !== base.current;
  }, []);

  // Huella al primer toque (contenido cargado después de abrir) y estado «sin guardar» al escribir.
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const tocar = () => {
      if (!tocado.current && d.open) {
        tocado.current = true;
        base.current = huella(d);
        baseNormal.current = huella(d, true);
      }
    };
    // Un cambio sin tecla ni puntero previos (autocompletar, pegar desde el menú) conserva la huella de la apertura.
    const cambio = () => { tocado.current = true; setSinGuardar(sucio()); };
    const enfocar = (e: FocusEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) ultimoCampo.current = e.target;
    };
    d.addEventListener('focusin', enfocar);
    d.addEventListener('keydown', tocar, true);
    d.addEventListener('pointerdown', tocar, true);
    // Teclados de teléfono, dictado y pegar: «beforeinput» llega antes del cambio aunque no haya tecla.
    d.addEventListener('beforeinput', tocar, true);
    d.addEventListener('input', cambio);
    d.addEventListener('change', cambio);
    return () => {
      d.removeEventListener('keydown', tocar, true);
      d.removeEventListener('pointerdown', tocar, true);
      d.removeEventListener('beforeinput', tocar, true);
      d.removeEventListener('input', cambio);
      d.removeEventListener('change', cambio);
      d.removeEventListener('focusin', enfocar);
    };
  }, [sucio]);

  const pedirCierre = useCallback(() => {
    if (preguntando.current) return;
    if (ocupado.current) {
      avisar('Espere a que termine de guardar; después podrá cerrar la ventana.', 'info');
      return;
    }
    if (!sucio()) {
      onCerrarRef.current();
      return;
    }
    preguntando.current = true;
    void confirmar({ ...CONFIRMAR_DESCARTE, mensaje: 'Si cierra ahora, se perderán los cambios que hizo en este formulario.' }).then((descartar) => {
      preguntando.current = false;
      if (!descartar) {
        // «Seguir editando»: el foco vuelve al campo en el que se estaba escribiendo.
        const campo = ultimoCampo.current;
        setTimeout(() => { if (campo?.isConnected && ref.current?.open && ref.current.contains(campo)) campo.focus(); }, 0);
        return;
      }
      base.current = null;
      setSinGuardar(false);
      onCerrarRef.current();
    });
  }, [avisar, confirmar, sucio]);

  // Edición: «Guardar» sin cambios no escribe (antes las reglas lo rechazaban y el mensaje hablaba de
  // permisos). En captura, antes del onSubmit del formulario.
  const edicionRef = useRef(edicion);
  useEffect(() => { edicionRef.current = edicion; });
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const alEnviar = (e: SubmitEvent) => {
      if (!edicionRef.current || !d.open || baseNormal.current === null) return;
      if (!(e.target instanceof HTMLFormElement) || e.target.closest('dialog') !== d) return;
      if (huella(d, true) !== baseNormal.current) return;
      e.preventDefault();
      e.stopPropagation();
      avisar(SIN_CAMBIOS, 'info');
      base.current = null;
      setSinGuardar(false);
      onCerrarRef.current();
    };
    d.addEventListener('submit', alEnviar, true);
    return () => d.removeEventListener('submit', alEnviar, true);
  }, [avisar]);

  // Atrás del navegador con el diálogo abierto: solo lo cierra (preguntando si hay cambios), no sale.
  useCerrarConAtras(abierto, pedirCierre);

  const marcarOcupado = useCallback((v: boolean) => {
    const terminoGuardado = ocupado.current && !v;
    ocupado.current = v;
    const d = ref.current;
    // El guardado terminó y el diálogo sigue abierto: falló. El foco va al primer error (nunca al <body>).
    if (terminoGuardado && d?.open && abiertoRef.current) enfocarError(d);
  }, []);

  /** Solo los eventos del propio <dialog>, nunca los de un diálogo de algún hijo. */
  const propio = (e: SyntheticEvent) => e.target === e.currentTarget;

  const alCerrar = (e: SyntheticEvent) => {
    if (!propio(e)) return;
    const d = ref.current;
    // El evento «close» llega en una tarea posterior: si el diálogo ya se volvió a abrir (p. ej. una
    // confirmación nueva justo después de cerrar la anterior), es de la apertura vieja y se ignora.
    if (d?.open) return;
    if (abiertoRef.current && d) {
      // Cerrado por el navegador, no por la pantalla: se protege el trabajo.
      if (ocupado.current || sucio()) {
        d.showModal();
        pedirCierre();
        return;
      }
      onCerrarRef.current();
      return;
    }
    base.current = null;
    tocado.current = false;
    ocupado.current = false;
    setSinGuardar(false);
  };

  const guardia = useMemo<GuardiaDialogo>(() => ({ pedirCierre, marcarOcupado, sinGuardar }), [pedirCierre, marcarOcupado, sinGuardar]);

  return (
    <dialog
      ref={ref}
      className={`dialogo${className ? ` ${className}` : ''}`}
      aria-labelledby={tituloId}
      onClose={alCerrar}
      onCancel={(e) => {
        if (!propio(e)) return;
        e.preventDefault();
        pedirCierre();
      }}
    >
      {/* Los avisos se ven arriba dentro del diálogo mientras está abierto (lo de fuera queda inerte). */}
      {abierto ? <ZonaAvisos /> : null}
      <Contexto.Provider value={guardia}>{abierto ? children : null}</Contexto.Provider>
    </dialog>
  );
}
