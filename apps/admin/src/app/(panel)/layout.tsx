import type { ReactNode } from 'react';
import { Marco } from '@/components/Marco';

export default function DisenoPanel({ children }: { children: ReactNode }) {
  return <Marco>{children}</Marco>;
}
