const FECHA = new Intl.DateTimeFormat('es-GT', { dateStyle: 'medium', timeStyle: 'short' });
const NUMERO = new Intl.NumberFormat('es-GT');

/** Fecha ISO legible ('—' si no hay o no es válida). */
export function fecha(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : FECHA.format(d);
}

export function numero(n: number | null | undefined): string {
  return typeof n === 'number' && Number.isFinite(n) ? NUMERO.format(n) : '—';
}

/** «1 cambio», «3 cambios»: número con separador de miles y la forma que corresponde (nunca «cambio(s)»). */
export function plural(n: number, uno: string, varios: string): string {
  return `${numero(n)} ${n === 1 ? uno : varios}`;
}
