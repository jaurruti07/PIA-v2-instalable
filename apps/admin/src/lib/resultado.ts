import type { ResultadoEscritura } from '@pia/datos/admin';
import type { TipoAviso } from '@/components/Avisos';

/** Texto y tipo del aviso tras una escritura: avisa si quedó publicación pendiente o falló la bitácora. */
export function avisoResultado(r: ResultadoEscritura<unknown>, exito: string): [string, TipoAviso] {
  if (r.publicacionPendiente.length) return [`${exito} No se pudo actualizar el sitio público: use «Reintentar publicación».`, 'error'];
  if (r.bitacoraFallida) return [`${exito} Aviso: no se pudo registrar en la bitácora.`, 'error'];
  return [exito, 'exito'];
}
