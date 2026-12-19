import type { Metadata } from 'next';
import '@/styles/contenido-sitio.css';
import { GuiaMultilingue } from './GuiaMultilingue';

export const metadata: Metadata = { title: 'Guía multilingüe' };

export default function PaginaGuiaMultilingue() {
  return <GuiaMultilingue />;
}
