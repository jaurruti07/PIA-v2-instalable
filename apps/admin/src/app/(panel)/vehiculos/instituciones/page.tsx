import type { Metadata } from 'next';
import { Instituciones } from './Instituciones';

export const metadata: Metadata = { title: 'Instituciones vehiculares' };

export default function PaginaInstituciones() {
  return <Instituciones />;
}
