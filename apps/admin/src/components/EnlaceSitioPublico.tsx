// «Ver en el sitio público»: abre la página del entorno en otra pestaña, forzando la relectura.
import { urlSitioPublico } from '@/lib/sitioPublico';

export function EnlaceSitioPublico({ idioma = 'es', ruta = '', texto = 'Ver en el sitio público' }: { idioma?: string; ruta?: string; texto?: string }) {
  const url = urlSitioPublico(idioma, ruta);
  if (!url) return null;
  return (
    <a className="boton secundario" href={url} target="_blank" rel="noopener noreferrer" data-prueba="ver-sitio-publico">
      <i className="fas fa-up-right-from-square" aria-hidden="true" /> {texto}
      <span className="solo-lectores"> (se abre en otra pestaña)</span>
    </a>
  );
}
