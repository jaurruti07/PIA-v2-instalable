'use client';
// Marco de las pantallas sin sesión (ingreso y definición de la contraseña): panel institucional (navy) a
// la izquierda y tarjeta del formulario a la derecha; una sola columna en pantallas angostas.
import type { ReactNode } from 'react';
import { ETIQUETA_ENTORNO } from '@/lib/datos';
import { urlSitioPublico } from '@/lib/sitioPublico';
import { Icono } from './Icono';

export function MarcoIngreso({ children }: { children: ReactNode }) {
  const portal = urlSitioPublico('es');
  return (
    <main id="contenido" className="pagina-ingreso">
      <div className="ingreso-institucional">
        <img src="/img/L1.webp" alt="Gobierno de la República de Guatemala" width={240} height={96} />
        <img src="/img/logoPIA.webp" alt="PIA, Portal Integridad Activa" width={280} height={56} className="logo-pia" />
        <p className="ingreso-lema">Portal de Integridad Activa · Comisión Nacional contra la Corrupción</p>
        {ETIQUETA_ENTORNO ? <p className="pastilla-entorno">{ETIQUETA_ENTORNO}</p> : null}
      </div>
      <div className="ingreso-formulario">
        <div className="tarjeta-ingreso">
          <h1>Panel de administración</h1>
          <p className="subtitulo">Acceso para el personal que actualiza el portal.</p>
          {children}
          <p className="aviso-acceso"><Icono nombre="candado" /> Uso exclusivo de personal autorizado. Los ingresos y cierres de sesión quedan registrados.</p>
          {portal ? <p className="volver-portal"><a href={portal}>Volver al portal público</a></p> : null}
        </div>
      </div>
    </main>
  );
}
