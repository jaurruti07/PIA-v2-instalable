// Diseño raíz del panel: español, sin indexación, sin fuentes ni recursos de terceros.
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { ProveedorAvisos } from '@/components/Avisos';
import { ProveedorConfirmar } from '@/components/Confirmar';
import { ProveedorSesion } from '@/components/Sesion';
import '@/styles/admin.css';

export const metadata: Metadata = {
  title: { default: 'Panel de administración | PIA', template: '%s | Panel PIA' },
  robots: { index: false, follow: false, nocache: true },
  referrer: 'no-referrer'
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function DisenoRaiz({ children }: { children: ReactNode }) {
  return (
    <html lang="es-GT">
      <body>
        <ProveedorAvisos>
          <ProveedorConfirmar>
            <ProveedorSesion>{children}</ProveedorSesion>
          </ProveedorConfirmar>
        </ProveedorAvisos>
      </body>
    </html>
  );
}
