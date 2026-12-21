import type { Metadata } from 'next';
import { Visitas } from './Visitas';

export const metadata: Metadata = { title: 'Visitas' };

export default function PaginaVisitas() {
  return <Visitas />;
}
