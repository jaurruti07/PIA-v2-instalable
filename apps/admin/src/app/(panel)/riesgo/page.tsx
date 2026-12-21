import type { Metadata } from 'next';
import { EspacioModulo } from '@/components/EspacioModulo';
import { Riesgo } from './Riesgo';

export const metadata: Metadata = { title: 'Riesgo en la Mira' };

export default function PaginaRiesgo() {
  return <EspacioModulo modulo="riesgo"><Riesgo /></EspacioModulo>;
}
