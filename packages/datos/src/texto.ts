/** Texto de un valor externo: solo cadenas y números se convierten; cualquier otra cosa es ''. */
export function toText(raw: unknown): string {
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw);
  return '';
}
