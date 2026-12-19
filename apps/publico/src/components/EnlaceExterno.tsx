import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { safeHref } from '@pia/datos';

interface Props extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'target' | 'rel'> {
  href: string | null | undefined;
  children: ReactNode;
  /** Texto para lectores de pantalla que avisa que se abre otra ventana. */
  avisoVentana?: string;
  /** Contenido cuando la URL no es segura (por defecto, nada). */
  sinEnlace?: ReactNode;
}

/**
 * Enlace a otro sitio: valida la URL (solo http/https o rutas del sitio), abre en otra ventana y
 * nunca entrega `window.opener` ni el Referer. Usar SIEMPRE para URLs que vienen de la base de datos.
 */
export function EnlaceExterno({ href, children, avisoVentana, sinEnlace = null, ...resto }: Props) {
  const seguro = safeHref(href);
  if (!seguro) return <>{sinEnlace}</>;
  return (
    <a {...resto} href={seguro} target="_blank" rel="noopener noreferrer">
      {children}
      {avisoVentana ? <span className="sr-only"> {avisoVentana}</span> : null}
    </a>
  );
}
