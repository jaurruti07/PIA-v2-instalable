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
  cerrar: 'M6 6l12 12 M18 6L6 18',
  casa: 'M3 11l9-8 9 8 M5 9.5V21h14V9.5 M10 21v-6h4v6',
  libro: 'M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4z M20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z',
  megafono: 'M3 10v4h4l6 4V6l-6 4z M16 9a3 3 0 0 1 0 6 M19 6a7 7 0 0 1 0 12',
  grafica: 'M4 4v16h16 M8 16v-5 M12 16V8 M16 16v-8',
  alerta: 'M12 3l10 18H2z M12 10v5 M12 18h.01',
  cifras: 'M3 3v18h18 M7 14l4-4 3 3 5-6',
  ojo: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  ojoTachado: 'M3 3l18 18 M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1 M6.6 6.6C3.9 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6 M9.9 9.9a3 3 0 0 0 4.2 4.2',
  texto: 'M4 7V4h16v3 M12 4v16 M9 20h6',
  imagen: 'M3 5h18v14H3z M3 16l5-5 4 4 3-3 6 6 M15.5 9.5h.01',
  idioma: 'M4 5h8 M8 3v2 M5 9c1.5 3 4 5 7 6 M11 5c-1 4-3 7-7 9 M13 21l4-9 4 9 M14.5 18h5',
  usuarios: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1 M16 3.5a4 4 0 0 1 0 7 M22 21v-1a6 6 0 0 0-4-5.6',
  bitacora: 'M8 3h8v3H8z M6 5H5v16h14V5h-1 M9 11h6 M9 15h6',
  ayuda: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3 M12 17h.01',
  externo: 'M14 4h6v6 M20 4l-9 9 M18 14v6H4V6h6',
  lapiz: 'M4 20h4L19 9l-4-4L4 16z M14 6l4 4',
  papelera: 'M4 7h16 M10 11v6 M14 11v6 M6 7l1 13h10l1-13 M9 7V4h6v3',
  descargar: 'M12 3v12 M7 10l5 5 5-5 M4 21h16',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M21 21l-5-5',
  salir: 'M9 4H5v16h4 M14 8l4 4-4 4 M18 12H8',
  candado: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4',
  usuario: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0',
  mas: 'M12 5v14 M5 12h14',
  flecha: 'M6 9l6 6 6-6',
  vacio: 'M3 13h5l2 3h4l2-3h5 M5 5h14l2 8v6H3v-6z'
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
