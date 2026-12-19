import type { Metadata } from 'next';
import { Tableros } from './Tableros';

export const metadata: Metadata = { title: 'Tu Gobierno en Números' };

export default function PaginaTableros() {
  return <Tableros />;
}
