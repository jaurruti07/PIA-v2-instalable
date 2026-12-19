import type { Metadata } from 'next';
import { CambioContrasena } from './CambioContrasena';

export const metadata: Metadata = { title: 'Cambiar contraseña' };

export default function PaginaContrasena() {
  return <CambioContrasena />;
}
