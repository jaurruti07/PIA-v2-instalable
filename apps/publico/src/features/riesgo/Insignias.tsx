'use client';
// Insignias de estado, nivel y verificación CGC (tabla del catálogo y ficha de la institución).
import { useTranslations } from 'next-intl';
import { estadoCgc, estadoVisibleRiesgo, nivelVisibleRiesgo, type InstitucionRiesgo, type NivelRiesgo } from '@pia/datos';

const COLOR_ESTADO = { cumple: 'green', parcial: 'yellow', no_cumple: 'red' } as const;
const ICONO_NIVEL: Record<NivelRiesgo, string> = { Avanzado: '🚀', Intermedio: '⚡', Básico: '📘' };
const ICONO_CGC = { completado: 'fa-check-circle', proceso: 'fa-clock', pendiente: 'fa-hourglass-half', sin_dato: 'fa-minus-circle' } as const;
const CLASE_CGC = { completado: 'cgc-completado', proceso: 'cgc-proceso', pendiente: 'cgc-pendiente', sin_dato: 'cgc-sin-dato' } as const;

export function InsigniaEstado({ inst }: { inst: Pick<InstitucionRiesgo, 'estado'> }) {
  const t = useTranslations('riesgo.estados');
  const e = estadoVisibleRiesgo(inst);
  const color = COLOR_ESTADO[e];
  return <span className={`status-badge status-${color}`}><span className={`dot dot-${color}`} aria-hidden="true" />{t(e)}</span>;
}

export function TextoNivel({ inst, conNota = false }: { inst: Pick<InstitucionRiesgo, 'estado' | 'nivel'>; conNota?: boolean }) {
  const t = useTranslations('riesgo.niveles');
  const n = nivelVisibleRiesgo(inst);
  return <><span aria-hidden="true">{ICONO_NIVEL[n]}</span> {t(n)}{conNota ? ` ${t(`nota${n}`)}` : ''}</>;
}

export function InsigniaCgc({ valor, conIcono = true }: { valor: string; conIcono?: boolean }) {
  const t = useTranslations('riesgo.cgc');
  const c = estadoCgc(valor);
  return (
    <span className={`badge-cgc ${CLASE_CGC[c]}`}>
      {conIcono ? <i className={`fas ${ICONO_CGC[c]}`} aria-hidden="true" /> : null}{t(c)}
    </span>
  );
}
