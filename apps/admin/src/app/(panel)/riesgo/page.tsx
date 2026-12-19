import type { Metadata } from 'next';
import { Riesgo } from './Riesgo';

export const metadata: Metadata = { title: 'Riesgo en la Mira' };

export default function PaginaRiesgo() {
  return <Riesgo />;
}
