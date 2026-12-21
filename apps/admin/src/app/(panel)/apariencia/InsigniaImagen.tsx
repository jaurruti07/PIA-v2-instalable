'use client';
import { useState } from 'react';
import { estadoImagen, type EstadoImagen } from '@pia/datos/admin';
import { urlMiniatura } from '@/lib/miniaturas';
import '@/styles/miniaturas.css';

const TEXTO: Readonly<Record<EstadoImagen, [string, string]>> = {
  publicada: ['Disponible', 'verde'],
  externa: ['Externa (https)', 'azul'],
  'no-publicada': ['No disponible', 'roja'],
  invalida: ['Dirección no válida', 'roja']
};

/** Texto del recuadro cuando no hay miniatura (el panel solo puede mostrar sus propias imágenes). */
const SIN_VISTA: Readonly<Record<EstadoImagen, string>> = {
  publicada: 'Sin vista previa',
  externa: 'Externa: sin vista previa',
  'no-publicada': 'No disponible',
  invalida: 'No válida'
};

/**
 * Miniatura de una imagen elegible, o un recuadro con el motivo si no se puede mostrar (externa, no
 * disponible, no válida, o la miniatura no se generó). Decorativa: el nombre del archivo y la insignia
 * de estado van en texto al lado.
 */
export function MiniaturaImagen({ url, grande = false }: { url: string; grande?: boolean }) {
  const src = urlMiniatura(url);
  const [fallo, setFallo] = useState<string | null>(null);
  const clase = `miniatura-imagen${grande ? ' grande' : ''}`;
  if (!src || fallo === src) {
    return <span className={`${clase} sin-vista`} aria-hidden="true">{SIN_VISTA[estadoImagen(url)]}</span>;
  }
  return <img className={clase} src={src} alt="" loading="lazy" decoding="async" onError={() => setFallo(src)} />;
}

/** Cómo verá el sitio público una imagen (disponible, externa, no disponible, no válida), con su miniatura. */
export function InsigniaImagen({ url, miniatura = true }: { url: string; miniatura?: boolean }) {
  const [texto, color] = TEXTO[estadoImagen(url)];
  const insignia = <span className={`insignia ${color}`}>{texto}</span>;
  if (!miniatura) return insignia;
  return <span className="imagen-con-estado"><MiniaturaImagen url={url} />{insignia}</span>;
}
