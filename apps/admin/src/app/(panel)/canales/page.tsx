import type { Metadata } from 'next';
import { Canales } from './Canales';

export const metadata: Metadata = { title: 'Canales por la Integridad' };

export default function PaginaCanales() {
  return <Canales />;
}
