'use client';
// Datos del directorio (paquete `directorio`) ya validados, y las acciones comunes a tarjetas,
// lista y ficha: compartir y exportar la ficha en PDF.
import { useCallback, useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { nombreConSiglas, type InstitucionDirectorio } from '@pia/datos';
import { useAvisos } from '@/components/Avisos';
import { compartirTexto, lineaCompartir, SEPARADOR_COMPARTIR } from '@/components/listados/compartir';
import { useBundle } from '@/lib/useBundle';
import type { TraducirDirectorio } from './exportaciones';

export function useDirectorio(): { estado: 'cargando' | 'listo' | 'error'; instituciones: InstitucionDirectorio[] } {
  const b = useBundle('directorio');
  // Ya validado por coerceBundle (createPortalData).
  const instituciones = useMemo(() => (b.estado === 'listo' && b.datos ? b.datos : []), [b]);
  return { estado: b.estado, instituciones };
}

export function useAccionesDirectorio() {
  const t = useTranslations('directorio');
  const idioma = useLocale();
  const avisar = useAvisos();

  const compartir = useCallback(async (i: InstitucionDirectorio) => {
    const tc = (c: 'telefono' | 'correo' | 'sitioWeb' | 'solicitud' | 'oficio' | 'horario' | 'direccion') => t(`compartir.${c}`);
    const texto =
      `📢 *${nombreConSiglas(i)}*\n${SEPARADOR_COMPARTIR}` +
      lineaCompartir('📞', tc('telefono'), i.telefono) +
      lineaCompartir('✉️', tc('correo'), i.correo) +
      lineaCompartir('🌐', tc('sitioWeb'), i.sitioWeb) +
      lineaCompartir('📋', tc('solicitud'), i.solicitudEnLinea ? t('compartir.si') : t('compartir.no')) +
      lineaCompartir('📄', tc('oficio'), i.informacionOficio ? t('compartir.si') : t('compartir.no')) +
      lineaCompartir('🕐', tc('horario'), i.horario) +
      lineaCompartir('📍', tc('direccion'), i.direccion) +
      `${SEPARADOR_COMPARTIR}🔗 ${t('compartir.pie')}`;
    const r = await compartirTexto(t('compartir.titulo', { nombre: i.nombre }), texto);
    if (r === 'copiado') avisar(t('compartir.copiado'));
    else if (r === 'error') avisar(t('compartir.error'), 'error');
  }, [t, avisar]);

  const exportarFicha = useCallback(async (i: InstitucionDirectorio) => {
    try {
      const { exportarFichaPdf } = await import('./exportaciones');
      await exportarFichaPdf(i, t as unknown as TraducirDirectorio, idioma);
    } catch (e) {
      console.error(e);
      avisar(t('exportar.error'), 'error');
    }
  }, [t, idioma, avisar]);

  return { compartir, exportarFicha };
}
