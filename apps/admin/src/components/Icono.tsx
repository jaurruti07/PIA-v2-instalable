// Íconos de trazo dibujados en SVG dentro del propio HTML: el panel no carga Font Awesome (CSP sin
// terceros, `img-src 'self' data:`). Son decorativos: siempre aria-hidden, el texto vecino da el sentido.

const TRAZOS = {
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 16v-5 M12 8h.01',
  edificio: 'M4 21V6l8-4 8 4v15 M2 21h20 M9 21v-4h6v4 M8 9h2 M14 9h2 M8 13h2 M14 13h2',
  enlace: 'M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5 M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5',
  auriculares: 'M3 18v-6a9 9 0 0 1 18 0v6 M3 14h4v7H3z M17 14h4v7h-4z',
  ubicacion: 'M12 22s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  etapas: 'M10 6h11 M10 12h11 M10 18h11 M3 6l1.5 1.5L7 5 M3 12l1.5 1.5L7 11 M3 18l1.5 1.5L7 17',
  vehiculo: 'M3 16v-4l2-5h14l2 5v4z M3 12h18 M7 16v3 M17 16v3',
  escudo: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M9 12l2 2 4-4',
  documento: 'M14 3H6v18h12V7z M14 3v4h4 M9 12h6 M9 16h6',
  varita: 'M4 20L15 9 M14 4v2 M19 9h2 M17.5 5.5l1.5-1.5 M12 4l1 1',
  cerrar: 'M6 6l12 12 M18 6L6 18'
} as const;

export type NombreIcono = keyof typeof TRAZOS;

export function Icono({ nombre }: { nombre: NombreIcono }) {
  return (
    <svg className="icono" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}
