'use client';
// Cinta de indicadores (ui_config.kpis.riesgo) con los valores del año del encabezado. Si el panel
// no tiene KPI configurados (o ui_config no se puede leer), se muestran las `ribbonStats` del año,
// como hacía el sitio heredado.
import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { valoresKpiRiesgo, type UiKpi } from '@pia/datos';
import { CintaIndicadores, type TextoKpi } from '@/components/CintaIndicadores';
import { useTextosEditables } from '@/lib/useTextosEditables';
import { useRiesgo } from './ContextoRiesgo';

const AUTOMATICOS = ['totalInstituciones', 'pctCumplen', 'pctEnProceso', 'pctBuenasPracticas', 'cicloActivo'] as const;

export function IndicadoresRiesgo() {
  const t = useTranslations('riesgo.indicadores');
  const tEditables = useTranslations('riesgo.editables') as unknown as (clave: string) => string;
  const te = useTextosEditables(tEditables, { espacio: 'riesgo', prefijo: 'editables', paquete: 'texts_riesgo' });
  const { estado, datos, anio, instituciones } = useRiesgo();

  // cicloActivo es texto ('2025'): la cinta acepta números o texto.
  const valores = useMemo(
    () => (estado === 'listo' ? valoresKpiRiesgo(instituciones, anio) : undefined),
    [estado, instituciones, anio]
  );
  const porDefecto = useMemo<UiKpi[]>(() => (datos.years[anio]?.ribbonStats ?? []).map((s, i) => ({
    id: i + 1, clave: `ribbon${i + 1}`, modoValor: 'manual', autoKey: '', valor: s.valor, sufijo: '', titulo: s.etiqueta,
    descripcion: '', icono: `fas fa-${s.icono}`, activo: true, orden: i + 1
  })), [datos, anio]);
  const traducciones = useMemo<Record<string, TextoKpi>>(
    () => Object.fromEntries(AUTOMATICOS.map((k) => [k, { titulo: t(k) }])),
    [t]
  );

  return (
    <CintaIndicadores
      modulo="riesgo"
      valores={valores}
      porDefecto={porDefecto}
      traducciones={traducciones}
      etiqueta={te('stats.ribbon_tag')}
    />
  );
}
