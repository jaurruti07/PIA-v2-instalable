import { estadoImagen, type EstadoImagen } from '@pia/datos/admin';

const TEXTO: Readonly<Record<EstadoImagen, [string, string]>> = {
  publicada: ['Disponible', 'verde'],
  externa: ['Externa (https)', 'azul'],
  'no-publicada': ['No disponible', 'roja'],
  invalida: ['Dirección no válida', 'roja']
};

/** Cómo verá el sitio público una imagen (disponible, externa, no disponible, no válida). */
export function InsigniaImagen({ url }: { url: string }) {
  const [texto, color] = TEXTO[estadoImagen(url)];
  return <span className={`insignia ${color}`}>{texto}</span>;
}
