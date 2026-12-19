import type { Metadata } from 'next';
import '@/styles/contenido-sitio.css';
import { Apariencia } from './Apariencia';

export const metadata: Metadata = { title: 'KPIs e imágenes de fondo' };

export default function PaginaApariencia() {
  return <Apariencia />;
}
