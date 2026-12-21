// Descarga de un archivo generado en el navegador (sin abrir ventanas ni usar data: URLs). Queda en la
// auditoría de visitas con su formato (pdf, xlsx, csv) y la página donde se hizo.
import { visitas } from '@/lib/datos';

export function descargarBlob(contenido: Blob, nombre: string): void {
  const formato = /\.([a-z0-9]{1,5})$/i.exec(nombre)?.[1]?.toLowerCase();
  visitas().evento('descarga', { detalle: formato ?? 'archivo' });
  const url = URL.createObjectURL(contenido);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.rel = 'noopener';
  a.hidden = true;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Se libera después de que el navegador tome el archivo.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
