import type { Metadata } from 'next';
import { EspacioModulo } from '@/components/EspacioModulo';
import { Tableros } from './Tableros';

export const metadata: Metadata = { title: 'Tu Gobierno en Números' };

export default function PaginaTableros() {
  return <EspacioModulo modulo="tableros"><Tableros /></EspacioModulo>;
}
