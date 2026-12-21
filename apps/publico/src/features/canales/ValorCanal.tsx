'use client';
// Valor de un canal con su enlace seguro (tel:, mailto: o https:// validados) o el texto
// "No disponible" (o el propio valor "N/A", "No aplica"… tal como lo publicó la institución).
import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { canalNoDisponible, hrefCorreo, hrefTelefono, hrefWeb } from '@pia/datos';
import { EnlaceExterno } from '@/components/EnlaceExterno';

export type TipoCanal = 'telefono' | 'correo' | 'formulario' | 'texto';

export function ValorCanal({ tipo, valor, textoFormulario }: { tipo: TipoCanal; valor: string; textoFormulario?: ReactNode }) {
  const t = useTranslations('canales.comun');
  if (canalNoDisponible(valor)) return <span className="channel-unavailable-text">{valor.trim() || t('noDisponible')}</span>;
  if (tipo === 'telefono') {
    const href = hrefTelefono(valor);
    return href ? <a href={href} data-visita-canal="telefono">{valor}</a> : <>{valor}</>;
  }
  if (tipo === 'correo') {
    const href = hrefCorreo(valor);
    return href ? <a href={href} data-visita-canal="correo">{valor}</a> : <>{valor}</>;
  }
  if (tipo === 'formulario') {
    const href = hrefWeb(valor);
    return href
      ? <EnlaceExterno href={href} avisoVentana={t('nuevaVentana')} data-visita-canal="formulario">{textoFormulario ?? t('abrirFormulario')}</EnlaceExterno>
      : <>{valor}</>;
  }
  return <>{valor}</>;
}
