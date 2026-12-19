// Enlace a un documento cuya dirección viene de los datos: solo http(s) (safeHref de @pia/datos);
// cualquier otra cosa (javascript:, data:, …) se muestra como texto, nunca como enlace.
import { safeHref } from '@pia/datos';

export function EnlaceDocumento({ url, texto }: { url: string | null | undefined; texto: string }) {
  const href = safeHref(url);
  if (!href || href.startsWith('/')) return <span className="tenue">{texto} (dirección no válida)</span>;
  return <a href={href} target="_blank" rel="noopener noreferrer">{texto}</a>;
}
