import type { Metadata } from 'next';
import { GuiaTecnica } from './GuiaTecnica';

export const metadata: Metadata = { title: 'Guía técnica' };

export default function PaginaGuiaTecnica() {
  return <GuiaTecnica />;
}
