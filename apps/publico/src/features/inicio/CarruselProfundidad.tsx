'use client';
// "Accede a nuestras plataformas": carrusel en profundidad (coverflow). Cada tarjeta recibe su
// distancia a la activa en `data-pos` (-4…4, con vuelta) y el CSS la ubica (sin estilos en línea);
// el movimiento es una transición CSS entre posiciones. Flechas, puntos, teclado (←/→), deslizar,
// avance automático cada 3,5 s (pausable; se detiene con puntero, foco o menos movimiento).
import { useEffect, useRef, useState, type PointerEvent as EventoPuntero } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { distanciaCircular } from '@pia/datos';
import { useVisibilidadPaginas } from '@/lib/visibilidad';
import { esExterna, hrefPlataforma, plataformasVisibles, type Plataforma } from './plataformas';
import { useTextosFijosInicio, useTextosInicio } from './useTextosInicio';

const INTERVALO = 3500;
const UMBRAL_DESLIZAR = 40;

function useTextosAcceso() {
  const te = useTextosInicio();
  const tf = useTextosFijosInicio();
  return (p: Plataforma) => p.clave === 'vehiculos'
    ? { name: tf('acceso.vehiculos.name'), desc: tf('acceso.vehiculos.desc'), pill: tf('acceso.vehiculos.pill') }
    : { name: te(`acceso.${p.clave}.name`), desc: te(`acceso.${p.clave}.desc`), pill: te(`acceso.${p.clave}.pill`) };
}

export function CarruselProfundidad() {
  const te = useTextosInicio();
  const t = useTranslations('inicio.ui');
  const tm = useTranslations('comun.menu');
  const idioma = useLocale();
  const { paginas } = useVisibilidadPaginas();
  const lista = plataformasVisibles(paginas);
  const n = lista.length;
  const textosDe = useTextosAcceso();
  const [activaCruda, setActiva] = useState(0);
  const activa = n ? Math.min(activaCruda, n - 1) : 0;
  const [pausado, setPausado] = useState(false);
  const [encima, setEncima] = useState(false);
  const [conFoco, setConFoco] = useState(false);
  const [reducido, setReducido] = useState(false);
  const arrastre = useRef<{ x: number; y: number; movido: boolean } | null>(null);
  const tarjetasRef = useRef<(HTMLAnchorElement | null)[]>([]);
  const enfocarActiva = useRef(false);

  const ir = (i: number) => { if (n) setActiva(((i % n) + n) % n); };

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const f = () => setReducido(mq.matches);
    f();
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);

  useEffect(() => {
    if (pausado || encima || conFoco || reducido || n < 2) return;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') setActiva((a) => (a + 1) % n);
    }, INTERVALO);
    return () => clearInterval(id);
  }, [pausado, encima, conFoco, reducido, n]);

  // Con teclado, el foco sigue a la tarjeta activa (las demás no son enfocables).
  useEffect(() => {
    if (!enfocarActiva.current) return;
    enfocarActiva.current = false;
    tarjetasRef.current[activa]?.focus();
  }, [activa]);

  const alPresionar = (e: EventoPuntero<HTMLDivElement>) => {
    if (n < 2 || e.button !== 0) return;
    arrastre.current = { x: e.clientX, y: e.clientY, movido: false };
  };
  const alSoltar = (e: EventoPuntero<HTMLDivElement>) => {
    const a = arrastre.current;
    if (!a) return;
    const dx = e.clientX - a.x;
    if (Math.abs(dx) > UMBRAL_DESLIZAR && Math.abs(dx) > Math.abs(e.clientY - a.y)) {
      a.movido = true;
      const ancho = e.currentTarget.offsetWidth;
      const paso = ancho <= 480 ? 100 : ancho <= 768 ? 130 : 200;
      const pasos = Math.max(1, Math.round(Math.abs(dx) / paso));
      ir(activa + (dx < 0 ? pasos : -pasos));
    }
    // El clic que sigue a un arrastre no debe navegar: se limpia después del evento click.
    setTimeout(() => { arrastre.current = null; }, 0);
  };

  if (!n) return null;

  return (
    <section className="section seccion-acceso" aria-labelledby="acceso-titulo">
      <div className="section-header center">
        <p className="section-tag centrado">{te('acceso.tag')}</p>
        <h2 className="section-title" id="acceso-titulo">{te('acceso.title')}</h2>
        <p className="section-sub">{te('acceso.subtitle')}</p>
      </div>

      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- región del carrusel: flechas del teclado y arrastre; los botones del carrusel ofrecen lo mismo */}
      <div
        className="depth-carousel"
        role="region"
        aria-roledescription="carrusel"
        aria-label={t('acceso.carrusel')}
        onMouseEnter={() => setEncima(true)}
        onMouseLeave={() => setEncima(false)}
        onFocus={() => setConFoco(true)}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setConFoco(false); }}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault();
          enfocarActiva.current = (e.target as HTMLElement).classList.contains('depth-carousel__card');
          ir(activa + (e.key === 'ArrowRight' ? 1 : -1));
        }}
        onPointerDown={alPresionar}
        onPointerUp={alSoltar}
        onPointerCancel={() => { arrastre.current = null; }}
      >
        <p className="sr-only" aria-live="polite">
          {lista[activa] && t('acceso.posicion', { numero: activa + 1, total: n, nombre: textosDe(lista[activa]).name })}
        </p>
        <div className="depth-carousel__stage">
          {lista.map((p, i) => {
            const d = distanciaCircular(i, activa, n);
            const esActiva = d === 0;
            const textos = textosDe(p);
            const externa = esExterna(p);
            return (
              <a
                key={p.clave}
                ref={(el) => { tarjetasRef.current[i] = el; }}
                href={hrefPlataforma(p, idioma)}
                className={`depth-carousel__card${esActiva ? ' is-active' : ''}`}
                data-theme={`blue-${p.tema}`}
                data-pos={Math.max(-4, Math.min(4, d))}
                aria-hidden={esActiva ? undefined : true}
                tabIndex={esActiva ? undefined : -1}
                draggable={false}
                {...(externa ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                onClick={(e) => {
                  if (arrastre.current?.movido) { e.preventDefault(); return; }
                  if (!esActiva) { e.preventDefault(); ir(i); }
                }}
              >
                <div className="depth-card-inner">
                  <div className="depth-card-badge"><i className={`fas ${p.icono}`} aria-hidden="true" /></div>
                  <div className="logo-card-name">{textos.name}</div>
                  <div className="logo-card-desc">{textos.desc}</div>
                  <div className="depth-card-footer">
                    <span className="btn-capsula">{textos.pill} <i className="fas fa-arrow-right" aria-hidden="true" /></span>
                  </div>
                  {externa ? <span className="sr-only"> {tm('abreNuevaVentana')}</span> : null}
                </div>
                <span className="depth-carousel__tint" />
              </a>
            );
          })}
        </div>
        {n > 1 ? (
          <>
            <button type="button" className="depth-carousel__arrow depth-carousel__arrow--prev" aria-label={t('acceso.anterior')} onClick={() => ir(activa - 1)}>
              <i className="fas fa-chevron-left" aria-hidden="true" />
            </button>
            <button type="button" className="depth-carousel__arrow depth-carousel__arrow--next" aria-label={t('acceso.siguiente')} onClick={() => ir(activa + 1)}>
              <i className="fas fa-chevron-right" aria-hidden="true" />
            </button>
            <div className="carrusel-controles depth-carousel__controles">
              <button type="button" className="carrusel-pausa carrusel-pausa-claro" aria-pressed={pausado} onClick={() => setPausado((v) => !v)}>
                <i className={`fas ${pausado ? 'fa-play' : 'fa-pause'}`} aria-hidden="true" />
                <span className="sr-only">{pausado ? t('reanudar') : t('pausar')}</span>
              </button>
              <div className="depth-carousel__dots" role="group" aria-label={t('acceso.puntos')}>
                {lista.map((p, i) => (
                  <button
                    key={p.clave}
                    type="button"
                    className={`depth-carousel__dot${i === activa ? ' is-active' : ''}`}
                    aria-label={t('acceso.irA', { numero: i + 1 })}
                    aria-current={i === activa ? 'true' : undefined}
                    onClick={() => ir(i)}
                  />
                ))}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
