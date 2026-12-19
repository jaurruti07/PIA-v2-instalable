import type { Metadata } from 'next';
import '@/styles/contenido-sitio.css';
import { Textos } from './Textos';

export const metadata: Metadata = { title: 'Textos e idiomas' };

export default function PaginaTextos() {
  return <Textos />;
}
