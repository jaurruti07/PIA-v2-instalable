import type { Metadata } from 'next';
import { Ingreso } from './Ingreso';

export const metadata: Metadata = { title: 'Ingresar' };

export default function PaginaIngreso() {
  return <Ingreso />;
}
