import type { Metadata } from 'next';
import { EspacioModulo } from '@/components/EspacioModulo';
import { Canales } from './Canales';

export const metadata: Metadata = { title: 'Canales por la Integridad' };

export default function PaginaCanales() {
  return <EspacioModulo modulo="canales"><Canales /></EspacioModulo>;
}
