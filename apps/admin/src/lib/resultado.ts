import type { ResultadoEscritura } from '@pia/datos/admin';
import type { TipoAviso } from '@/components/Avisos';
import { CUANDO_SE_VE } from './sitioPublico';

/**
 * Texto y tipo del aviso tras una escritura: avisa si quedó publicación pendiente o falló la bitácora
 * y, si el cambio se ve en el sitio público, cuándo lo verán los visitantes.
 */
export function avisoResultado(r: ResultadoEscritura<unknown>, exito: string, { publico = true }: { publico?: boolean } = {}): [string, TipoAviso] {
  if (r.publicacionPendiente.length) return [`${exito} No se pudo actualizar el sitio público: use «Reintentar publicación».`, 'error'];
  if (r.bitacoraFallida) return [`${exito} Aviso: no se pudo registrar en la bitácora.`, 'error'];
  return [publico ? `${exito} ${CUANDO_SE_VE}` : exito, 'exito'];
}
