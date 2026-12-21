import type { Metadata } from 'next';
import { EspacioModulo } from '@/components/EspacioModulo';
import { Vehiculos } from './Vehiculos';

export const metadata: Metadata = { title: 'Vehículos' };

export default function PaginaVehiculos() {
  return <EspacioModulo modulo="vehiculos"><Vehiculos /></EspacioModulo>;
}
