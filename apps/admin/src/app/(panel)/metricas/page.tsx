import type { Metadata } from 'next';
import { Metricas } from './Metricas';

export const metadata: Metadata = { title: 'Métricas de portada' };

export default function PaginaMetricas() {
  return <Metricas />;
}
