'use client';
// Aparición suave al hacer scroll (la clase .fade-up del sitio heredado). En el HTML estático el
// contenido es visible (sin JavaScript no queda oculto); al hidratar, lo que está fuera de la
// pantalla se oculta y aparece al entrar. Sin animación si se pide menos movimiento.
import { useEffect, useRef, useState, type ElementType, type ReactNode } from 'react';

export function Aparecer({ as: Etiqueta = 'div', className = '', children }: { as?: ElementType; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [estado, setEstado] = useState<'inicial' | 'oculto' | 'visible'>('inicial');

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const caja = el.getBoundingClientRect();
    if (caja.top < window.innerHeight && caja.bottom > 0) return;
    setEstado('oculto');
    const obs = new IntersectionObserver((entradas) => {
      if (entradas.some((e) => e.isIntersecting)) {
        setEstado('visible');
        obs.disconnect();
      }
    }, { threshold: 0.05, rootMargin: '0px 0px 100px 0px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const clase = estado === 'inicial' ? '' : estado === 'oculto' ? ' fade-up' : ' fade-up visible';
  return <Etiqueta ref={ref} className={`${className}${clase}`.trim() || undefined}>{children}</Etiqueta>;
}
