'use client';
// Campos de formulario accesibles: etiqueta visible, ayuda y error asociados con aria-describedby,
// aria-invalid cuando hay error. El error viene de ErrorDatos.campos (validación de @pia/datos).
import {
  useId, useState, type ChangeEvent, type ClipboardEvent, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes,
  type TextareaHTMLAttributes
} from 'react';

interface Base {
  etiqueta: string;
  error?: string | undefined;
  ayuda?: ReactNode;
  obligatorio?: boolean | undefined;
}

/** Tipos de campo de texto libre (los de formato propio, como correo o URL, no llevan contador). */
const TEXTO_LIBRE = new Set(['text', 'search', undefined]);

/**
 * Contador de caracteres: en todo texto libre con límite (maxLength) se ve SIEMPRE, desde el primer
 * carácter, igual en todos los formularios («12 de 250 caracteres.»), salvo en los campos numéricos. Los límites son los de la
 * validación de @pia/datos. Si un texto pegado no cabía, el navegador lo corta: se dice
 * («Se recortó a 250 caracteres…») hasta el siguiente cambio.
 */
function useContador(valor: unknown, max: number | undefined, tipo: string | undefined, soloLectura: boolean | undefined, modo?: string) {
  const [recorte, setRecorte] = useState(0);
  // Los campos numéricos (inputMode numeric/decimal) llevan solo su ayuda de rango: el contador es ruido.
  const numerico = modo === 'numeric' || modo === 'decimal';
  const activo = typeof valor === 'string' && !!max && !soloLectura && TEXTO_LIBRE.has(tipo) && !numerico;
  const cuenta = !activo ? '' : recorte
    ? `Se recortó a ${recorte} caracteres: lo pegado no cabía completo. ${valor.length} de ${max} caracteres.`
    : `${valor.length} de ${max} caracteres.`;
  const alPegar = (e: ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (!activo || !max) return;
    const el = e.currentTarget;
    const pegado = e.clipboardData.getData('text').length;
    const seleccion = (el.selectionEnd ?? 0) - (el.selectionStart ?? 0);
    if (el.value.length - seleccion + pegado > max) setRecorte(max);
  };
  const alCambiar = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    // El cambio que produce el propio pegado conserva el aviso; el siguiente lo quita.
    if (recorte && (e.nativeEvent as InputEvent).inputType !== 'insertFromPaste') setRecorte(0);
  };
  return { cuenta, alPegar, alCambiar };
}

function Envoltura({ id, etiqueta, error, ayuda, obligatorio, cuenta, children }: Base & { id: string; cuenta?: string; children: ReactNode }) {
  return (
    <div className={`campo${error ? ' con-error' : ''}`}>
      <label htmlFor={id}>{etiqueta}{obligatorio ? <span className="obligatorio" aria-hidden="true"> *</span> : null}</label>
      {children}
      {cuenta ? <p className="ayuda contador-caracteres" id={`${id}-cuenta`}>{cuenta}</p> : null}
      {ayuda ? <p className="ayuda" id={`${id}-ayuda`}>{ayuda}</p> : null}
      {error ? <p className="error-campo" id={`${id}-error`}>{error}</p> : null}
    </div>
  );
}

function describedBy(id: string, error?: string, ayuda?: ReactNode, cuenta?: string): string | undefined {
  const ids = [cuenta ? `${id}-cuenta` : '', ayuda ? `${id}-ayuda` : '', error ? `${id}-error` : ''].filter(Boolean);
  return ids.length ? ids.join(' ') : undefined;
}

export function Campo({ etiqueta, error, ayuda, obligatorio, onPaste, onChange, ...props }: Base & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const { cuenta, alPegar, alCambiar } = useContador(props.value, props.maxLength, props.type, props.readOnly, props.inputMode);
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} obligatorio={obligatorio} cuenta={cuenta}>
      <input id={id} required={obligatorio} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, error, ayuda, cuenta)} {...props}
        onPaste={(e) => { alPegar(e); onPaste?.(e); }} onChange={(e) => { alCambiar(e); onChange?.(e); }} />
    </Envoltura>
  );
}

export function CampoSeleccion({ etiqueta, error, ayuda, obligatorio, children, ...props }: Base & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} obligatorio={obligatorio}>
      <select id={id} required={obligatorio} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, error, ayuda)} {...props}>
        {children}
      </select>
    </Envoltura>
  );
}

export function CampoTexto({ etiqueta, error, ayuda, obligatorio, onPaste, onChange, ...props }: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  const { cuenta, alPegar, alCambiar } = useContador(props.value, props.maxLength, undefined, props.readOnly);
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} obligatorio={obligatorio} cuenta={cuenta}>
      <textarea id={id} required={obligatorio} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, error, ayuda, cuenta)} {...props}
        onPaste={(e) => { alPegar(e); onPaste?.(e); }} onChange={(e) => { alCambiar(e); onChange?.(e); }} />
    </Envoltura>
  );
}

/** Resumen de errores al inicio del formulario (role=alert). */
export function ErrorFormulario({ mensaje }: { mensaje: string }) {
  if (!mensaje) return null;
  // tabIndex -1: si el guardado falla sin un campo concreto, el foco viene aquí (no se pierde al <body>).
  return <p className="error-formulario" role="alert" tabIndex={-1}>{mensaje}</p>;
}
