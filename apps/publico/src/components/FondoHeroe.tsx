'use client';
// Carrusel de imágenes de fondo del encabezado de cada página.
//
// Las imágenes por defecto se dibujan en el HTML estático; si el paquete `ui_config` trae fondos
// activos para el módulo, los reemplaza (solo URLs seguras: /img/…, /uploads/backgrounds/… o https).
// Son <img> (no background-image en línea) para no requerir estilos en línea bajo la CSP.
import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { safeImageUrl } from '@pia/datos';
import { useBundle } from '@/lib/useBundle';
import { urlImagen } from '@/lib/imagenes';

export interface Fondo { url: string; titulo: string }

const INTERVALO_MS = 5000;

export function FondoHeroe({ modulo, porDefecto }: { modulo: string; porDefecto: readonly Fondo[] }) {
  const t = useTranslations('comun.heroe');
  const ui = useBundle('ui_config');
  const [actual, setActual] = useState(0);
  const [reinicio, setReinicio] = useState(0);
  // Imágenes que no cargaron (p. ej. un fondo del panel que ya no existe): salen del carrusel.
  const [fallidas, setFallidas] = useState<ReadonlySet<string>>(() => new Set());

  const configurados = useMemo<readonly Fondo[]>(() => {
    if (ui.estado !== 'listo' || !ui.datos) return porDefecto;
    const lista = (ui.datos.backgrounds[modulo] ?? [])
      .filter((b) => b.activo)
      .sort((a, b) => a.orden - b.orden)
      .map((b) => ({ url: safeImageUrl(b.url), titulo: b.titulo }))
      .filter((b): b is Fondo => b.url !== null);
    return lista.length > 0 ? lista : porDefecto;
  }, [ui, modulo, porDefecto]);

  const fondos = useMemo(() => {
    const vivos = configurados.filter((f) => !fallidas.has(f.url));
    return vivos.length > 0 ? vivos : porDefecto;
  }, [configurados, fallidas, porDefecto]);

  useEffect(() => {
    if (fondos.length < 2) return;
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducido) return;
    const id = setInterval(() => setActual((i) => (i + 1) % fondos.length), INTERVALO_MS);
    return () => clearInterval(id);
  }, [fondos, reinicio]);

  // Si cambia la lista (llegan los fondos del panel), el índice se acota a la nueva lista.
  const indice = fondos.length > 0 ? actual % fondos.length : 0;

  return (
    <>
      <div className="hero-bg-slider" aria-hidden="true">
        {fondos.map((f, i) => (
          <img
            key={`${f.url}-${i}`}
            src={urlImagen(f.url)}
            alt=""
            className={`hero-slide${i === indice ? ' active' : ''}`}
            loading={i === 0 ? 'eager' : 'lazy'}
            decoding="async"
            onError={() => setFallidas((previas) => new Set(previas).add(f.url))}
          />
        ))}
      </div>
      {fondos.length > 1 ? (
        <div className="hero-slider-dots" role="group" aria-label={t('controles')}>
          {fondos.map((f, i) => (
            <button
              key={`${f.url}-${i}`}
              type="button"
              className={`hero-dot${i === indice ? ' active' : ''}`}
              aria-label={f.titulo || t('diapositiva', { numero: i + 1 })}
              aria-pressed={i === indice}
              onClick={() => { setActual(i); setReinicio((n) => n + 1); }}
            />
          ))}
        </div>
      ) : null}
    </>
  );
}
