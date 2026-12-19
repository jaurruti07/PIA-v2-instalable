import type { Metadata } from 'next';
import { Vehiculos } from './Vehiculos';

export const metadata: Metadata = { title: 'Vehículos' };

export default function PaginaVehiculos() {
  return <Vehiculos />;
}
