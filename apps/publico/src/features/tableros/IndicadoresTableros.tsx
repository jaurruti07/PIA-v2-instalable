'use client';
// Cinta de indicadores del módulo (ui_config.kpis.tableros) con los totales globales del paquete.
import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { valoresKpiTableros, type UiKpi } from '@pia/datos';
import { CintaIndicadores, type TextoKpi } from '@/components/CintaIndicadores';
import { useTextosEditables } from '@/lib/useTextosEditables';
import { useTableros } from './useTableros';

const AUTOMATICOS = ['totalInstituciones', 'totalTableros', 'totalMinisterios', 'totalSecretarias', 'totalOtras'] as const;
type Automatico = (typeof AUTOMATICOS)[number];
const ICONOS: Record<Automatico, string> = {
  totalInstituciones: 'fas fa-building', totalTableros: 'fas fa-table', totalMinisterios: 'fas fa-university',
  totalSecretarias: 'fas fa-file-signature', totalOtras: 'fas fa-sitemap'
};

export function IndicadoresTableros() {
  const t = useTranslations('tableros.indicadores');
  const tEditables = useTranslations('tableros.editables') as unknown as (clave: string) => string;
  const te = useTextosEditables(tEditables, { espacio: 'tableros', prefijo: 'editables', paquete: 'texts_tableros' });
  const { estado, tableros } = useTableros();
  const valores = useMemo(() => (estado === 'listo' ? valoresKpiTableros(tableros) : undefined), [estado, tableros]);
  // Las mismas cinco celdas que el HTML heredado, mientras el panel no configure otras.
  const porDefecto = useMemo<UiKpi[]>(() => AUTOMATICOS.map((k, i) => ({
    id: i + 1, clave: k, modoValor: 'auto', autoKey: k, valor: '0', sufijo: '', titulo: t(k), descripcion: '',
    icono: ICONOS[k], activo: true, orden: i + 1
  })), [t]);
  const traducciones = useMemo<Record<string, TextoKpi>>(
    () => Object.fromEntries(AUTOMATICOS.map((k) => [k, { titulo: t(k) }])),
    [t]
  );

  return (
    <CintaIndicadores
      modulo="tableros"
      valores={valores}
      porDefecto={porDefecto}
      traducciones={traducciones}
      etiqueta={te('stats.ribbon_tag')}
    />
  );
}
