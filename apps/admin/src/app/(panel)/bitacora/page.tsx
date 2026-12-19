import type { Metadata } from 'next';
import { Bitacora } from './Bitacora';

export const metadata: Metadata = { title: 'Bitácora' };

export default function PaginaBitacora() {
  return <Bitacora />;
}
