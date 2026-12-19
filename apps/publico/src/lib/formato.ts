// Formato de fechas y números según el idioma de la página. Intl no tiene datos para los idiomas
// mayas: en esos casos se usa el formato de Guatemala en español.
import type { Idioma } from '@/i18n/idiomas';

export function localeFormato(idioma: string): string {
  return idioma === 'en' ? 'en' : 'es-GT';
}

/** Fecha y hora de una marca ISO, o '—' si no hay; si no es una fecha válida se muestra tal cual. */
export function formatearFechaHora(iso: string, idioma: Idioma | string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(localeFormato(idioma), {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    timeZone: 'America/Guatemala'
  }).format(d);
}

/** Porcentaje con dos decimales y punto decimal (igual que el sitio heredado: "42.86"). */
export function dosDecimales(n: number): string {
  return n.toFixed(2);
}
