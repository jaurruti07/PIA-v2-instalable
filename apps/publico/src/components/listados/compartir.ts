// Compartir la ficha de una institución: menú nativo de compartir (navigator.share) o, si no existe,
// copia el texto al portapapeles. Devuelve qué ocurrió para avisarlo.
export type ResultadoCompartir = 'compartido' | 'copiado' | 'cancelado' | 'error';

export async function compartirTexto(titulo: string, texto: string): Promise<ResultadoCompartir> {
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share({ title: titulo, text: texto });
      return 'compartido';
    }
    await navigator.clipboard.writeText(texto);
    return 'copiado';
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'cancelado' : 'error';
  }
}

/** Línea "emoji *Etiqueta:* valor" del texto para compartir (vacía si no hay valor). */
export function lineaCompartir(emoji: string, etiqueta: string, valor: string): string {
  return valor.trim() ? `${emoji} *${etiqueta}:* ${valor.trim()}\n` : '';
}

export const SEPARADOR_COMPARTIR = '━━━━━━━━━━━━━━━━━━\n';
