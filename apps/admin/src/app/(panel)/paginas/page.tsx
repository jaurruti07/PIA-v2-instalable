import type { Metadata } from 'next';
import { Visibilidad } from './Visibilidad';

export const metadata: Metadata = { title: 'Visibilidad de páginas' };

export default function PaginaVisibilidad() {
  return <Visibilidad />;
}
