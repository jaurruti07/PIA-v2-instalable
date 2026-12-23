import type { Metadata } from 'next';
import { DefinirContrasena } from './DefinirContrasena';

export const metadata: Metadata = { title: 'Definir contraseña' };

export default function PaginaDefinirContrasena() {
  return <DefinirContrasena />;
}
