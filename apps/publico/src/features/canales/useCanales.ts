'use client';
// Datos de Canales por la Integridad (paquetes `canales` y `canales_settings`) ya validados,
// favoritos guardados en el navegador y las acciones comunes a tarjetas, lista y ficha.
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CANALES_SETTINGS_POR_DEFECTO, type CanalInstitucion, type CanalesSettings } from '@pia/datos';
import { useAvisos } from '@/components/Avisos';
import { compartirTexto, lineaCompartir, SEPARADOR_COMPARTIR } from '@/components/listados/compartir';
import { useBundle } from '@/lib/useBundle';
import type { TraducirCanales } from './exportaciones';

export function useCanales(): { estado: 'cargando' | 'listo' | 'error'; instituciones: CanalInstitucion[]; ajustes: CanalesSettings } {
  const b = useBundle('canales');
  const s = useBundle('canales_settings');
  // Ya validados por coerceBundle (createPortalData).
  const instituciones = useMemo(() => (b.estado === 'listo' && b.datos ? b.datos : []), [b]);
  // Sin ajustes legibles se usan los valores por defecto (protocolos y tablero ocultos).
  const ajustes = useMemo(() => (s.estado === 'listo' && s.datos ? s.datos : CANALES_SETTINGS_POR_DEFECTO), [s]);
  return { estado: b.estado, instituciones, ajustes };
}

// ---------------------------------------------------------------------------------------------
// Favoritos: misma clave que el sitio heredado (`fav_instituciones`, arreglo JSON de nombres).
// ---------------------------------------------------------------------------------------------
const CLAVE_FAVORITOS = 'fav_instituciones';
const oyentes = new Set<() => void>();
let instantanea: string | null = null;
const VACIO: readonly string[] = [];
let cache: { raw: string | null; lista: readonly string[] } = { raw: null, lista: VACIO };

function leerFavoritos(): readonly string[] {
  try { instantanea = window.localStorage.getItem(CLAVE_FAVORITOS); } catch { instantanea = null; }
  if (instantanea === cache.raw) return cache.lista;
  let lista: readonly string[] = VACIO;
  try {
    const v: unknown = instantanea ? JSON.parse(instantanea) : [];
    if (Array.isArray(v)) lista = v.filter((x): x is string => typeof x === 'string').slice(0, 500);
  } catch { /* valor dañado: sin favoritos */ }
  cache = { raw: instantanea, lista };
  return lista;
}

export function useFavoritos(): { favoritos: ReadonlySet<string>; alternar: (nombre: string) => boolean } {
  const lista = useSyncExternalStore(
    (f) => { oyentes.add(f); window.addEventListener('storage', f); return () => { oyentes.delete(f); window.removeEventListener('storage', f); }; },
    leerFavoritos,
    () => VACIO
  );
  const favoritos = useMemo(() => new Set(lista), [lista]);
  const alternar = useCallback((nombre: string) => {
    const actual = new Set(leerFavoritos());
    const agregado = !actual.has(nombre);
    if (agregado) actual.add(nombre); else actual.delete(nombre);
    try { window.localStorage.setItem(CLAVE_FAVORITOS, JSON.stringify([...actual])); } catch { /* sin almacenamiento */ }
    oyentes.forEach((f) => f());
    return agregado;
  }, []);
  return { favoritos, alternar };
}

export function useAccionesCanales(ajustes: CanalesSettings) {
  const t = useTranslations('canales');
  const idioma = useLocale();
  const avisar = useAvisos();
  const { favoritos, alternar } = useFavoritos();

  const compartir = useCallback(async (i: CanalInstitucion) => {
    const c = (k: 'telefono' | 'correo' | 'formulario' | 'presencial' | 'otro' | 'horario' | 'direccion' | 'protocolo') => t(`compartir.${k}`);
    const texto =
      `📢 *${i.institucion}*\n${SEPARADOR_COMPARTIR}` +
      lineaCompartir('📞', c('telefono'), i.telefono) +
      lineaCompartir('✉️', c('correo'), i.correo) +
      lineaCompartir('🌐', c('formulario'), i.formulario) +
      lineaCompartir('🏢', c('presencial'), i.tipocom) +
      lineaCompartir('💬', c('otro'), i.otro) +
      lineaCompartir('🕐', c('horario'), i.horario) +
      lineaCompartir('📍', c('direccion'), i.direccion) +
      (ajustes.showProtocolos ? lineaCompartir('📄', c('protocolo'), i.protocolo ? t('comun.si') : t('comun.no')) : '') +
      `${SEPARADOR_COMPARTIR}🔗 ${t('compartir.pie')}`;
    const r = await compartirTexto(t('compartir.titulo', { nombre: i.institucion }), texto);
    if (r === 'copiado') avisar(t('compartir.copiado'));
    else if (r === 'error') avisar(t('compartir.error'), 'error');
  }, [t, avisar, ajustes.showProtocolos]);

  const exportarFicha = useCallback(async (i: CanalInstitucion) => {
    try {
      const { exportarFichaPdf } = await import('./exportaciones');
      await exportarFichaPdf(i, ajustes, t as unknown as TraducirCanales, idioma);
    } catch (e) {
      console.error(e);
      avisar(t('exportar.error'), 'error');
    }
  }, [t, idioma, avisar, ajustes]);

  const alternarFavorito = useCallback((nombre: string) => {
    avisar(alternar(nombre) ? t('comun.favoritoAgregado') : t('comun.favoritoQuitado'));
  }, [alternar, avisar, t]);

  return { compartir, exportarFicha, favoritos, alternarFavorito };
}
