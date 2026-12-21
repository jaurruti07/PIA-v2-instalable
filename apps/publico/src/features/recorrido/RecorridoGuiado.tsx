'use client';
// Recorrido guiado interactivo (port de js/pia-tour.js del heredado, commit 7a2d6a8 de origin/main):
// botón flotante «Recorrido guiado» abajo a la izquierda; al abrirse oscurece la página, resalta un
// elemento por paso y muestra un globo con Anterior / Siguiente / Salir. Se abre solo la primera vez
// que se visita cada página (se recuerda en localStorage, como el heredado) y se puede abrir cuando se
// quiera con el botón.
//
// Accesibilidad: es un <dialog> modal nativo (el navegador atrapa el foco y vuelve inerte el resto de
// la página), Esc cierra, las flechas cambian de paso, el contenido de cada paso se anuncia (región
// aria-live) y el foco vuelve al botón que lo abrió. Con `prefers-reduced-motion` no hay
// desplazamientos animados ni transiciones. Sin HTML inyectado: los textos salen de los catálogos.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ANCHO_MOVIL_RECORRIDO, claveRecorridoVisto, posicionRecorrido, seguirElemento, vistaRecorrido, type PaginaRecorrido } from '@pia/datos';
import { usePathname } from '@/i18n/navigation';
import { cuandoDecidaAnalitica } from '@/features/analitica/analitica';
import { visitas } from '@/lib/datos';
import { paginaDeRuta } from '@/lib/rutas';
import { PASOS_RECORRIDO, type PasoRecorrido } from './pasos';
import './recorrido.css';

/** Espera antes del inicio automático (la del heredado): da tiempo a que la página pinte sus datos. */
const ESPERA_INICIO_MS = 900;

interface PasoActivo extends PasoRecorrido {
  elemento: Element;
}

function paginaRecorrido(ruta: string): PaginaRecorrido | null {
  const clave = paginaDeRuta(ruta);
  if (!clave) return null;
  return clave === 'inicio' ? 'portal' : clave;
}

function esVisible(el: Element): boolean {
  const estilo = window.getComputedStyle(el);
  if (estilo.display === 'none' || estilo.visibility === 'hidden' || Number.parseFloat(estilo.opacity) === 0) return false;
  if (el.closest('[hidden], [inert]')) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function elementoDe(paso: PasoRecorrido): Element | null {
  for (const selector of paso.selectores) {
    const el = document.querySelector(selector);
    if (el && esVisible(el)) return el;
  }
  return null;
}

function pasosVisibles(pagina: PaginaRecorrido): PasoActivo[] {
  const lista: PasoActivo[] = [];
  for (const paso of PASOS_RECORRIDO[pagina]) {
    const elemento = elementoDe(paso);
    if (elemento) lista.push({ ...paso, elemento });
  }
  return lista;
}

function leerVisto(pagina: PaginaRecorrido): boolean {
  try {
    return localStorage.getItem(claveRecorridoVisto(pagina)) === '1';
  } catch {
    return true; // Sin almacenamiento (modo privado estricto): no abrir solo en cada visita.
  }
}

function marcarVisto(pagina: PaginaRecorrido) {
  try {
    localStorage.setItem(claveRecorridoVisto(pagina), '1');
  } catch {
    // Sin almacenamiento: se volverá a ofrecer en la próxima visita.
  }
}

/** Si, en su lugar actual, el globo quedaría encima del elemento (no cabe a ningún lado). */
function globoTapaElemento(r: DOMRect, vista: { ancho: number; alto: number }, g: HTMLElement | null): boolean {
  if (!g || vista.ancho <= ANCHO_MOVIL_RECORRIDO) return false;
  const m = g.getBoundingClientRect();
  const alto = m.height || 210;
  const ancho = m.width || 356;
  const p = posicionRecorrido({ arriba: r.top, izquierda: r.left, ancho: r.width, alto: r.height }, vista, { ancho, alto });
  if (!p.globo) return false;
  const { arriba, izquierda } = p.globo;
  return arriba < p.foco.arriba + p.foco.alto && arriba + alto > p.foco.arriba
    && izquierda < p.foco.izquierda + p.foco.ancho && izquierda + ancho > p.foco.izquierda;
}

function movimientoReducido(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function RecorridoGuiado() {
  const ruta = usePathname();
  const pagina = paginaRecorrido(ruta);
  if (!pagina) return null;
  // La clave reinicia el estado al navegar a otra página.
  return <Recorrido key={pagina} pagina={pagina} />;
}

function Recorrido({ pagina }: { pagina: PaginaRecorrido }) {
  const t = useTranslations('comun.recorrido');
  const dialogo = useRef<HTMLDialogElement>(null);
  const foco = useRef<HTMLDivElement>(null);
  const globo = useRef<HTMLDivElement>(null);
  const siguiente = useRef<HTMLButtonElement>(null);
  const [pasos, setPasos] = useState<PasoActivo[]>([]);
  const [indice, setIndice] = useState(0);
  const activo = pasos.length > 0;
  const tituloId = useId();
  const descripcionId = useId();

  const iniciar = useCallback((automatico = false) => {
    const lista = pasosVisibles(pagina);
    if (lista.length === 0) return false;
    setIndice(0);
    setPasos(lista);
    // Auditoría de visitas: distingue el inicio automático del que pide la persona con el botón.
    visitas().evento('recorrido', { detalle: automatico ? 'automatico' : 'abierto' });
    return true;
  }, [pagina]);

  const terminar = useCallback(() => {
    marcarVisto(pagina);
    setPasos([]);
  }, [pagina]);

  // Inicio automático en la primera visita a la página, si no hay otro diálogo abierto. Se marca como
  // visto al abrirse solo (el heredado lo marcaba al cerrarlo: quien recargaba o cambiaba de página sin
  // cerrarlo lo volvía a ver en cada visita). El botón flotante lo vuelve a abrir cuando se quiera.
  useEffect(() => {
    if (leerVisto(pagina)) return;
    let temporizador = 0;
    // Espera la decisión sobre Google Analytics: no abrirse encima de su barra de consentimiento.
    const cancelar = cuandoDecidaAnalitica(() => {
      temporizador = window.setTimeout(() => {
        if (leerVisto(pagina) || document.querySelector('dialog[open]')) return;
        marcarVisto(pagina);
        iniciar(true);
      }, ESPERA_INICIO_MS);
    });
    return () => { cancelar(); window.clearTimeout(temporizador); };
  }, [pagina, iniciar]);

  // Abrir / cerrar el <dialog> modal.
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (activo && !d.open) d.showModal();
    if (!activo && d.open) d.close();
  }, [activo]);

  const paso = pasos[indice];

  // Coloca el foco y el globo sobre el elemento del paso (CSSOM: la CSP no admite estilos en línea).
  const posicionar = useCallback(() => {
    const el = paso?.elemento;
    const f = foco.current;
    const g = globo.current;
    if (!el || !f || !g) return;
    const r = el.getBoundingClientRect();
    const vista = vistaRecorrido();
    const medida = g.getBoundingClientRect();
    const p = posicionRecorrido(
      { arriba: r.top, izquierda: r.left, ancho: r.width, alto: r.height },
      vista,
      { ancho: medida.width || 356, alto: medida.height || 210 }
    );
    f.style.top = `${p.foco.arriba}px`;
    f.style.left = `${p.foco.izquierda}px`;
    f.style.width = `${p.foco.ancho}px`;
    f.style.height = `${p.foco.alto}px`;
    if (p.globo && vista.ancho > ANCHO_MOVIL_RECORRIDO) {
      g.style.top = `${p.globo.arriba}px`;
      g.style.left = `${p.globo.izquierda}px`;
    } else {
      g.style.removeProperty('top');
      g.style.removeProperty('left');
    }
  }, [paso]);

  // Al cambiar de paso: llevar el elemento a la vista, posicionar y enfocar el botón principal.
  useEffect(() => {
    if (!paso) return;
    const el = paso.elemento.isConnected ? paso.elemento : elementoDe(paso);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const fijo = window.getComputedStyle(el).position === 'fixed';
    const vista = vistaRecorrido();
    const comportamiento: ScrollBehavior = movimientoReducido() ? 'auto' : 'smooth';
    const fuera = r.top < 70 || r.bottom > vista.alto - 70;
    // Dónde quedaría tras centrarlo (lo que hace scrollIntoView con block 'center').
    const centrado = new DOMRect(r.left, (vista.alto - r.height) / 2, r.width, r.height);
    if (!fijo && globoTapaElemento(fuera ? centrado : r, vista, globo.current)) {
      // Pantalla baja (teléfono apaisado, ronda 6): centrado, el globo no cabía ni arriba ni abajo y se
      // ponía encima del elemento (la caja de la placa). Se sube el elemento justo bajo la cabecera fija
      // para dejar el globo debajo.
      const cabecera = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
      window.scrollBy({ top: r.top - Math.max(cabecera, 0) - 8, behavior: comportamiento });
    } else if (!fijo && fuera) {
      el.scrollIntoView({ behavior: comportamiento, block: 'center', inline: 'nearest' });
    }
    posicionar();
    siguiente.current?.focus();
    // Un segundo cálculo cuando terminó el desplazamiento suave (mismo margen que el heredado).
    const temporizador = window.setTimeout(posicionar, 320);
    return () => window.clearTimeout(temporizador);
  }, [paso, posicionar]);

  // El foco y el globo siguen al elemento en todo momento: desplazamiento (ventana o contenedores),
  // tamaño de la ventana, zoom y cambios de diseño (seguirElemento, un cálculo por cuadro). Sin
  // transición en ese seguimiento: solo al pasar de un paso a otro (clase cambiando-paso).
  const ultimoPosicionar = useRef(posicionar);
  const ultimoElemento = useRef<Element | null>(null);
  useEffect(() => {
    ultimoPosicionar.current = posicionar;
    ultimoElemento.current = paso?.elemento ?? null;
  });
  useEffect(() => {
    if (!activo) return;
    return seguirElemento(() => ultimoElemento.current, () => ultimoPosicionar.current());
  }, [activo]);
  // Marca del elemento señalado (las pruebas e2e comparan su posición con la del foco).
  useEffect(() => {
    const el = activo ? paso?.elemento : null;
    if (!el) return;
    el.setAttribute('data-recorrido-objetivo', '');
    return () => el.removeAttribute('data-recorrido-objetivo');
  }, [activo, paso]);
  useEffect(() => {
    const d = dialogo.current;
    if (!d || !activo) return;
    d.classList.add('cambiando-paso');
    const t = window.setTimeout(() => d.classList.remove('cambiando-paso'), 320);
    return () => window.clearTimeout(t);
  }, [indice, activo]);

  const total = pasos.length;
  const ultimo = indice === total - 1;
  const avanzar = useCallback(() => {
    if (indice < total - 1) setIndice(indice + 1);
    else {
      visitas().evento('recorrido', { detalle: 'terminado' });
      terminar();
    }
  }, [indice, total, terminar]);
  const retroceder = useCallback(() => {
    if (indice > 0) setIndice(indice - 1);
  }, [indice]);

  // Flechas para cambiar de paso (Esc lo maneja el evento `cancel` del <dialog>).
  useEffect(() => {
    const d = dialogo.current;
    if (!d || !activo) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); avanzar(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); retroceder(); }
    };
    d.addEventListener('keydown', alTeclear);
    return () => d.removeEventListener('keydown', alTeclear);
  }, [activo, avanzar, retroceder]);

  const texto = (sufijo: 'titulo' | 'descripcion') =>
    paso ? t(`pasos.${pagina}.${paso.id}.${sufijo}` as Parameters<typeof t>[0]) : '';

  return (
    <>
      {/* Siempre montado: al cerrar el diálogo el navegador le devuelve el foco. */}
      <button type="button" className="recorrido-boton" aria-label={t('abrirEtiqueta')} title={t('abrir')} onClick={() => { iniciar(); }}>
        <i className="fas fa-compass" aria-hidden="true" />
        <span className="recorrido-boton-texto">{t('abrir')}</span>
      </button>
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- clic fuera del globo para salir; con teclado se sale con Esc (onCancel) o el botón Salir */}
      <dialog
        ref={dialogo}
        className="recorrido"
        aria-label={t('dialogo')}
        aria-describedby={descripcionId}
        onClose={() => { if (activo) terminar(); }}
        onCancel={(e) => { e.preventDefault(); terminar(); }}
        onClick={(e) => { if (e.target === e.currentTarget) terminar(); }}
      >
        <div className="recorrido-foco" ref={foco} aria-hidden="true" />
        {paso ? (
          <div className="recorrido-globo" ref={globo}>
            <progress className="recorrido-progreso" value={indice + 1} max={total} aria-hidden="true" />
            <div className="recorrido-cabecera">
              <p className="recorrido-meta">
                <span>{t(`paginas.${pagina}`)}</span>
                <span className="recorrido-meta-sep" aria-hidden="true">·</span>
                <span>{t('paso', { n: indice + 1, total })}</span>
              </p>
              <button type="button" className="recorrido-cerrar" aria-label={t('salirEtiqueta')} title={t('salir')} onClick={terminar}>
                <i className="fas fa-times" aria-hidden="true" />
              </button>
            </div>
            <div className="recorrido-cuerpo" aria-live="polite" aria-atomic="true">
              <div className="recorrido-titulo-fila">
                <span className="recorrido-icono" aria-hidden="true"><i className={paso.icono} /></span>
                <h2 className="recorrido-titulo" id={tituloId}>{texto('titulo')}</h2>
              </div>
              <p className="recorrido-descripcion" id={descripcionId}>{texto('descripcion')}</p>
            </div>
            <p className="sr-only">{t('ayudaTeclado')}</p>
            <div className="recorrido-pie">
              <div className="recorrido-puntos" aria-hidden="true">
                {pasos.map((p, i) => <span key={p.id} className={`recorrido-punto${i === indice ? ' activo' : ''}`} />)}
              </div>
              <div className="recorrido-acciones">
                <button type="button" className="recorrido-btn recorrido-btn-salir" onClick={terminar}>{t('salir')}</button>
                {indice > 0 ? (
                  <button type="button" className="recorrido-btn recorrido-btn-anterior" onClick={retroceder}>{t('anterior')}</button>
                ) : null}
                <button type="button" ref={siguiente} className="recorrido-btn recorrido-btn-siguiente" onClick={avanzar}>
                  {ultimo ? t('finalizar') : t('siguiente')}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
