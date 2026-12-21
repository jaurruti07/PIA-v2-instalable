import type { Metadata } from 'next';
import { EspacioModulo } from '@/components/EspacioModulo';
import { Directorio } from './Directorio';

export const metadata: Metadata = { title: 'Directorio de Acceso al Ejecutivo' };

export default function PaginaDirectorio() {
  return <EspacioModulo modulo="directorio"><Directorio /></EspacioModulo>;
}
