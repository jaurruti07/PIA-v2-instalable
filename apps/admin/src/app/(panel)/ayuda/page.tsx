import type { Metadata } from 'next';
import '@/styles/ayuda.css';
import { Ayuda } from './Ayuda';

export const metadata: Metadata = { title: 'Ayuda' };

export default function PaginaAyuda() {
  return <Ayuda />;
}
