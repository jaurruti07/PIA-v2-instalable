'use client';
// Campos de formulario accesibles: etiqueta visible, ayuda y error asociados con aria-describedby,
// aria-invalid cuando hay error. El error viene de ErrorDatos.campos (validación de @pia/datos).
import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

interface Base {
  etiqueta: string;
  error?: string | undefined;
  ayuda?: ReactNode;
  obligatorio?: boolean | undefined;
}

function Envoltura({ id, etiqueta, error, ayuda, obligatorio, children }: Base & { id: string; children: ReactNode }) {
  return (
    <div className={`campo${error ? ' con-error' : ''}`}>
      <label htmlFor={id}>{etiqueta}{obligatorio ? <span className="obligatorio" aria-hidden="true"> *</span> : null}</label>
      {children}
      {ayuda ? <p className="ayuda" id={`${id}-ayuda`}>{ayuda}</p> : null}
      {error ? <p className="error-campo" id={`${id}-error`}>{error}</p> : null}
    </div>
  );
}

function describedBy(id: string, error?: string, ayuda?: ReactNode): string | undefined {
  const ids = [ayuda ? `${id}-ayuda` : '', error ? `${id}-error` : ''].filter(Boolean);
  return ids.length ? ids.join(' ') : undefined;
}

export function Campo({ etiqueta, error, ayuda, obligatorio, ...props }: Base & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} obligatorio={obligatorio}>
      <input id={id} required={obligatorio} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, error, ayuda)} {...props} />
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

export function CampoTexto({ etiqueta, error, ayuda, obligatorio, ...props }: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} obligatorio={obligatorio}>
      <textarea id={id} required={obligatorio} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, error, ayuda)} {...props} />
    </Envoltura>
  );
}

/** Resumen de errores al inicio del formulario (role=alert). */
export function ErrorFormulario({ mensaje }: { mensaje: string }) {
  if (!mensaje) return null;
  return <p className="error-formulario" role="alert">{mensaje}</p>;
}
