import type { Metadata } from 'next';
import { Directorio } from './Directorio';

export const metadata: Metadata = { title: 'Directorio de Acceso al Ejecutivo' };

export default function PaginaDirectorio() {
  return <Directorio />;
}
