// Diseño raíz del panel: español, sin indexación, sin recursos de terceros. Las fuentes del sitio
// público (Sora y DM Sans, licencia OFL) se sirven desde el propio panel con @fontsource.
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { ProveedorAvisos } from '@/components/Avisos';
import { ProveedorCambios } from '@/components/CambiosPendientes';
import { ProveedorConfirmar } from '@/components/Confirmar';
import { ProveedorReautenticar } from '@/components/Reautenticar';
import { ProveedorSesion } from '@/components/Sesion';
import '@fontsource/sora/600.css';
import '@fontsource/sora/700.css';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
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
            <ProveedorCambios>
              <ProveedorReautenticar>
                <ProveedorSesion>{children}</ProveedorSesion>
              </ProveedorReautenticar>
            </ProveedorCambios>
          </ProveedorConfirmar>
        </ProveedorAvisos>
      </body>
    </html>
  );
}
