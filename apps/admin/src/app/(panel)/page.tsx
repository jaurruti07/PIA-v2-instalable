import type { Metadata } from 'next';
import { Tablero } from './Tablero';

export const metadata: Metadata = { title: 'Tablero' };

export default function PaginaTablero() {
  return <Tablero />;
}
