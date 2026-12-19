import type { Metadata } from 'next';
import { Metricas } from './Metricas';

export const metadata: Metadata = { title: 'Métricas del portal' };

export default function PaginaMetricas() {
  return <Metricas />;
}
