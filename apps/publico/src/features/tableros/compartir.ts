// Compartir un tablero (Web Share API) o copiar el mensaje / enlace al portapapeles.
import { enlaceTablero, type Tablero } from '@pia/datos';
import type { Traductor } from './exportaciones';

/** Mensaje para compartir (mismo texto que _shareCard del sitio heredado). */
export function mensajeCompartir(tab: Tablero, t: Traductor): string {
  const unidad = tab.dependencia.trim();
  const lineas = [t('mensaje', { institucion: tab.nombre_institucion })];
  if (unidad) lineas.push(t('lineaUnidad', { unidad }));
  lineas.push(t('consulte'), enlaceTablero(tab) || t('sinEnlace'));
  return lineas.join('\n');
}

export type ResultadoCompartir = 'compartido' | 'copiado' | 'cancelado';

export async function compartirTablero(tab: Tablero, t: Traductor): Promise<ResultadoCompartir> {
  const texto = mensajeCompartir(tab, t);
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: t('titulo', { nombre: tab.dependencia.trim() || tab.nombre_institucion }), text: texto });
      return 'compartido';
    } catch (e) {
      // El usuario cerró el diálogo de compartir: no es un error.
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelado';
    }
  }
  await navigator.clipboard.writeText(texto);
  return 'copiado';
}
