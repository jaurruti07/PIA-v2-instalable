'use client';
import { usePathname } from 'next/navigation';
import { useCallback } from 'react';
import { avisoEspaciosNormalizados, type ResultadoEscritura } from '@pia/datos/admin';
import { useAvisos, type EnlaceAviso, type TipoAviso } from '@/components/Avisos';
import { olvidarMiTrabajo } from './cacheMiTrabajo';
import { rutaDe } from './rutas';
import { urlSitioPublico } from './sitioPublico';

interface Opciones {
  /** El cambio se ve en el sitio público (por omisión, sí). */
  publico?: boolean;
}

/**
 * Texto y tipo del aviso tras una escritura: una frase («Registro #3 creado.») o, si algo falló
 * después de guardar, qué hacer. Cuándo lo ve la ciudadanía lo dice la franja de visibilidad.
 */
function avisoResultado(r: ResultadoEscritura<unknown>, exitoBase: string): [string, TipoAviso] {
  // Los espacios especiales normalizados en campos editados se dicen (7.ª ronda): nada en silencio.
  const espacios = avisoEspaciosNormalizados(r.espaciosNormalizados);
  const exito = espacios ? `${exitoBase} ${espacios}` : exitoBase;
  if (r.publicacionPendiente.length) return [`${exito} No se pudo actualizar el sitio público: use «Reintentar publicación».`, 'error'];
  if (r.bitacoraFallida) return [`${exito} Aviso: no se pudo registrar en la bitácora.`, 'error'];
  return [exito, 'exito'];
}

/** Enlace «Ver en el sitio público» de la pantalla actual (undefined si no tiene página pública). */
function useEnlacePublico(): EnlaceAviso | undefined {
  const ruta = rutaDe(usePathname());
  if (ruta?.publica === undefined) return undefined;
  const href = urlSitioPublico('es', ruta.publica);
  return href ? { href, texto: 'Ver en el sitio público' } : undefined;
}

/**
 * Aviso tras una escritura (avisoResultado) con el enlace «Ver en el sitio público» de la pantalla
 * cuando el guardado salió bien y el cambio es público.
 */
export function useAvisarResultado(): (r: ResultadoEscritura<unknown>, exito: string, opciones?: Opciones) => void {
  const avisar = useAvisos();
  const enlace = useEnlacePublico();
  return useCallback((r, exito, opciones = {}) => {
    const [texto, tipo] = avisoResultado(r, exito);
    // Algo cambió: el inicio «Mi trabajo» vuelve a leer sus cifras la próxima vez.
    olvidarMiTrabajo();
    avisar(texto, tipo, tipo === 'exito' && opciones.publico !== false ? enlace : undefined);
  }, [avisar, enlace]);
}
