'use client';
// Estado compartido de Riesgo en la Mira: el paquete `riesgo` validado y el año elegido en el
// encabezado (que también fija el año del catálogo y los años de la gráfica, como en el sitio
// heredado). También guarda las instituciones favoritas (misma clave de localStorage que antes).
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { anioMasRecienteConDatos, tieneDatos, type InstitucionRiesgo, type RiesgoBundle } from '@pia/datos';
import { useAlmacenLocal } from '@/lib/useAlmacenLocal';
import { useBundle } from '@/lib/useBundle';

const CLAVE_FAVORITAS = 'riesgo_followed_insts';
const VACIO: RiesgoBundle = { years: {}, riesgosFrecuentes: [] };

interface ValorContexto {
  estado: 'cargando' | 'listo' | 'error';
  datos: RiesgoBundle;
  /** Año del encabezado (siempre uno con datos, o '2025' si no hay ninguno). */
  anio: string;
  elegirAnio: (anio: string) => void;
  /** Instituciones del año del encabezado. */
  instituciones: readonly InstitucionRiesgo[];
  favoritas: ReadonlySet<number>;
  alternarFavorita: (id: number) => boolean;
}

const Contexto = createContext<ValorContexto | null>(null);

function leerFavoritas(texto: string): Set<number> {
  try {
    const lista: unknown = JSON.parse(texto);
    return new Set(Array.isArray(lista) ? lista.filter((x): x is number => Number.isInteger(x)) : []);
  } catch {
    return new Set();
  }
}

export function ProveedorRiesgo({ children }: { children: ReactNode }) {
  const paquete = useBundle('riesgo');
  // Ya validado por coerceBundle (createPortalData).
  const datos = useMemo(() => (paquete.estado === 'listo' && paquete.datos ? paquete.datos : VACIO), [paquete]);
  const [elegido, setElegido] = useState<string | null>(null);
  const anio = elegido && tieneDatos(datos, elegido) ? elegido : anioMasRecienteConDatos(datos);

  const [textoFavoritas, guardarFavoritas] = useAlmacenLocal(CLAVE_FAVORITAS, '[]');
  const favoritas = useMemo(() => leerFavoritas(textoFavoritas), [textoFavoritas]);
  const alternarFavorita = useCallback((id: number) => {
    const nuevas = new Set(favoritas);
    const sigue = !nuevas.delete(id);
    if (sigue) nuevas.add(id);
    guardarFavoritas(JSON.stringify([...nuevas]));
    return sigue;
  }, [favoritas, guardarFavoritas]);

  const valor = useMemo<ValorContexto>(() => ({
    estado: paquete.estado,
    datos,
    anio,
    elegirAnio: setElegido,
    instituciones: datos.years[anio]?.instituciones ?? [],
    favoritas,
    alternarFavorita
  }), [paquete.estado, datos, anio, favoritas, alternarFavorita]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useRiesgo(): ValorContexto {
  const v = useContext(Contexto);
  if (!v) throw new Error('useRiesgo debe usarse dentro de <ProveedorRiesgo>');
  return v;
}
