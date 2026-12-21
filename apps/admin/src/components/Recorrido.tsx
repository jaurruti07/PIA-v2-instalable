'use client';
// Recorrido guiado de cada pantalla del panel («Cómo funciona esta pantalla»), con el mismo aspecto y comportamiento que el recorrido del sitio público
// (apps/publico/src/features/recorrido, portado aquí: no se importa entre aplicaciones; el cálculo de
// la posición, posicionRecorrido, es el mismo de @pia/datos).
//
// - Contenido: los pasos de la pantalla en @/lib/ayuda (la misma fuente que la página Ayuda y
//   docs/manual-de-usuario.md), filtrados por lo que la cuenta puede hacer (recorridoVisible). Cada
//   paso señala un control real (`ancla`); si un paso es de otra pestaña de la pantalla, el recorrido
//   la abre y al terminar vuelve a la que estaba. Si el control no está a la vista (lista vacía…), el
//   paso se explica igual, sin señalar nada.
//   Un paso sin `ancla` es una EXPLICACIÓN: globo centrado, sin recuadro, marcado «Explicación».
// - Dos recorridos por pantalla: el ESENCIAL (≤ 8 pasos: qué es, buscar, agregar, editar, dónde lo ve el
//   público, dónde está el resto) y «Todas las opciones» (cada configuración y caso especial). Botones
//   del encabezado (BotonRecorrido) y enlaces de la Ayuda (?recorrido=1 / ?recorrido=completo).
// - El esencial se abre solo la PRIMERA vez que la cuenta entra a la pantalla (por cuenta y pantalla en
//   localStorage; se marca visto al abrirse), salvo que la persona ya haya empezado a trabajar (tecla,
//   clic o foco en un campo antes de que se abra): entonces no la interrumpe y el botón del encabezado
//   lo ofrece con la marca «Nuevo». No se abre con cambios sin guardar ni con un diálogo abierto.
//   `localStorage.pia_admin_recorridos_automaticos = 'no'` evita la apertura automática en ese
//   navegador (lo usan las pruebas e2e; los botones siguen funcionando).
// - Ubicación (ubicarRecorrido / desplazamientoRecorrido de @pia/datos): al empezar cada paso la página
//   se desplaza lo justo para que el control quede ENTERO a la vista, bajo la barra superior fija y sin
//   el globo encima; el globo va debajo, encima o al costado del control (en pantallas bajas y
//   apaisadas, al costado y compacto), o abajo de la ventana con el control justo encima. Nunca lo tapa.
// - Accesibilidad: <dialog> modal nativo (el resto inerte) con el foco atrapado en el globo (Tab y
//   Mayús+Tab dan la vuelta), Esc, «Salir» o Atrás del navegador lo cierran sin salir de la pantalla,
//   ←/→ cambian de paso, el contenido se anuncia (aria-live) y el foco vuelve al botón que lo abrió (tras
//   abrirse solo, al botón «Cómo funciona esta pantalla»). Sin estilos en línea: posiciones por CSSOM.
import { usePathname } from 'next/navigation';
import {
  createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode
} from 'react';
import { desplazamientoRecorrido, seguirElemento, ubicarRecorrido, vistaRecorrido } from '@pia/datos';
import type { Pantalla, PerfilOperador } from '@pia/datos/admin';
import { ayudaDePantalla, recorridoVisible, type ModoRecorrido, type PasoAyuda } from '@/lib/ayuda';
import { useAvisos, ZonaAvisos } from './Avisos';
import { cambiarUrlSinHistorial, useCerrarConAtras, useHayCambiosSinGuardar } from './CambiosPendientes';
import { Icono } from './Icono';
import '@/styles/recorrido.css';

/** Parámetro de la dirección que abre el recorrido al entrar (enlaces de la Ayuda). */
export const PARAMETRO_RECORRIDO = 'recorrido';
/** Preferencia del navegador: 'no' = no abrir los recorridos solos (las pruebas e2e la ponen). */
const CLAVE_AUTOMATICOS = 'pia_admin_recorridos_automaticos';
const ESPERA_INICIO_MS = 900;
const ESPERA_ANCLA_MS = 2500;

/** Clave de «ya visto» por cuenta y pantalla. */
function claveRecorridoAdmin(uid: string, pantalla: Pantalla): string {
  return `pia_admin_recorrido_visto_v1:${uid}:${pantalla}`;
}

interface Contexto {
  /** Abre un recorrido de la pantalla actual (null si la pantalla no tiene). */
  abrir: ((modo: ModoRecorrido) => void) | null;
  /** La pantalla tiene «Todas las opciones» (pasos fuera del esencial). */
  hayCompleto: boolean;
  /** El recorrido no se abrió solo porque la persona ya estaba trabajando: el botón lo ofrece. */
  sugerido: boolean;
}
const ContextoRecorrido = createContext<Contexto>({ abrir: null, hayCompleto: false, sugerido: false });

const normal = (t: string) => t.replace(/\s+/g, ' ').trim().toLocaleLowerCase('es');

function esVisible(el: Element): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.closest('[hidden], .recorrido-admin')) return false;
  return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && el.getBoundingClientRect().width > 0;
}

/** Elemento que señala un paso (`boton:`, `campo:`, `pestana:`, `css:`; alternativas con ` || `). */
function buscarAncla(ancla: string | undefined): HTMLElement | null {
  if (!ancla) return null;
  for (const opcion of ancla.split(' || ')) {
    const corte = opcion.indexOf(':');
    const tipo = opcion.slice(0, corte);
    const valor = normal(opcion.slice(corte + 1));
    let candidatos: Element[] = [];
    if (tipo === 'css') candidatos = [...document.querySelectorAll(opcion.slice(corte + 1))];
    else if (tipo === 'boton') {
      candidatos = [...document.querySelectorAll('main button, main a, main summary')]
        .filter((e) => e.getAttribute('role') !== 'tab' && normal((e as HTMLElement).innerText).startsWith(valor));
    } else if (tipo === 'campo') {
      candidatos = [...document.querySelectorAll('main label')]
        .filter((l) => normal((l as HTMLElement).innerText).replace(/\s*\*$/, '').startsWith(valor))
        .map((l) => l.closest('.campo') ?? l.parentElement ?? l);
    } else if (tipo === 'pestana') {
      candidatos = [...document.querySelectorAll('main [role="tab"]')].filter((t) => normal((t as HTMLElement).innerText) === valor);
    }
    const el = candidatos.find(esVisible);
    if (el instanceof HTMLElement) return el;
  }
  return null;
}

function pestanaPorNombre(nombre: string): HTMLElement | null {
  const t = [...document.querySelectorAll<HTMLElement>('main [role="tab"]')].find((x) => normal(x.innerText) === normal(nombre));
  return t ?? null;
}

function pestanaActiva(): string {
  const t = document.querySelector<HTMLElement>('main [role="tab"][aria-selected="true"]');
  return t ? t.innerText.trim() : '';
}

function leer(clave: string): string | null {
  try {
    return localStorage.getItem(clave);
  } catch {
    return '1'; // Sin almacenamiento: no abrir solo en cada visita.
  }
}

function guardar(clave: string): void {
  try {
    localStorage.setItem(clave, '1');
  } catch {
    // Sin almacenamiento: se volverá a ofrecer.
  }
}

/** Ruta sin la barra final (usePathname y location.pathname difieren en ella). */
const sinBarra = (r: string) => r.replace(/\/+$/, '') || '/';

const movimientoReducido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const esperar = (ms: number) => new Promise<void>((r) => { window.setTimeout(r, ms); });

/**
 * Borde inferior de la barra superior fija (lo que tapa la parte de arriba de la ventana). Si el
 * control señalado está DENTRO de la barra (la ruta de navegación en el teléfono), no la tapa: 0.
 */
function bordeSuperior(alto: number, control?: Element | null): number {
  const barra = document.querySelector('.barra-superior');
  if (control && barra?.contains(control)) return 0;
  if (!(barra instanceof HTMLElement) || !['sticky', 'fixed'].includes(getComputedStyle(barra).position)) return 0;
  return Math.max(0, Math.min(alto / 2, barra.getBoundingClientRect().bottom));
}

/** Controles que reciben el foco dentro del globo (para atraparlo con Tab). */
const ENFOCABLES = 'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Señales de que la persona ya empezó a trabajar (no abrir el recorrido encima). */
const INTERACCIONES = ['keydown', 'pointerdown', 'focusin'] as const;
const CAMPO = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';

/** El recorrido de la pantalla actual y su apertura automática. Va dentro del marco del panel. */
export function ProveedorRecorrido({ pantalla, perfil, children }: { pantalla: Pantalla | undefined; perfil: PerfilOperador; children: ReactNode }) {
  const ayuda = ayudaDePantalla(pantalla);
  const esencial = useMemo(() => (ayuda ? recorridoVisible(ayuda, perfil, 'esencial') : []), [ayuda, perfil]);
  const completo = useMemo(() => (ayuda ? recorridoVisible(ayuda, perfil, 'completo') : []), [ayuda, perfil]);
  const hayCompleto = completo.length > 1;
  // Ruta y recorrido abiertos: al ir a otra pantalla deja de valer (el recorrido se cierra).
  const [abierto, setAbierto] = useState<{ ruta: string; modo: ModoRecorrido } | null>(null);
  // Ruta en que el recorrido se ofreció en el botón en vez de abrirse solo.
  const [sugeridoEn, setSugeridoEn] = useState<string | null>(null);
  // Elemento que tenía el foco al abrir (vuelve ahí al terminar).
  const origen = useRef<HTMLElement | null>(null);
  const hayCambios = useHayCambiosSinGuardar();
  const avisar = useAvisos();
  const ruta = usePathname();

  const abrirEn = useCallback((modo: ModoRecorrido, desde: Element | null) => {
    origen.current = desde instanceof HTMLElement && desde !== document.body ? desde : null;
    if (pantalla) guardar(claveRecorridoAdmin(perfil.uid, pantalla));
    setSugeridoEn(null);
    setAbierto({ ruta: sinBarra(window.location.pathname), modo });
  }, [pantalla, perfil.uid]);

  const abrir = useCallback((modo: ModoRecorrido) => {
    if (!esencial.length) return;
    if (hayCambios()) {
      avisar('Guarde o descarte los cambios de la pantalla antes de ver el recorrido.', 'info');
      return;
    }
    if (document.querySelector('dialog[open]')) return;
    abrirEn(modo, document.activeElement);
  }, [esencial.length, hayCambios, avisar, abrirEn]);

  // Primera visita de la cuenta a la pantalla, o pedido desde la Ayuda (?recorrido=1 o =completo).
  useEffect(() => {
    if (!pantalla || !esencial.length) return;
    const clave = claveRecorridoAdmin(perfil.uid, pantalla);
    // Sin useSearchParams (en la exportación estática obligaría a un Suspense): se lee la dirección.
    const parametro = new URLSearchParams(window.location.search).get(PARAMETRO_RECORRIDO);
    const pedido = parametro === '1' || parametro === 'completo';
    const automatico = leer(CLAVE_AUTOMATICOS) !== 'no' && leer(clave) !== '1';
    if (!pedido && !automatico) return;
    // Si la persona empieza a trabajar antes de que se abra, no se le pone encima.
    let interactuo = false;
    const alInteractuar = (e: Event) => {
      if (!e.isTrusted) return;
      if (e.type === 'focusin' && !(e.target instanceof Element && e.target.matches(CAMPO))) return;
      interactuo = true;
    };
    const escuchar = !pedido;
    if (escuchar) for (const t of INTERACCIONES) document.addEventListener(t, alInteractuar, true);
    const quitar = () => { if (escuchar) for (const t of INTERACCIONES) document.removeEventListener(t, alInteractuar, true); };
    const t = window.setTimeout(() => {
      quitar();
      if (pedido) {
        const url = new URL(window.location.href);
        url.searchParams.delete(PARAMETRO_RECORRIDO);
        cambiarUrlSinHistorial(`${url.pathname}${url.search}${url.hash}`);
      }
      if (interactuo || hayCambios() || document.querySelector('dialog[open]')) {
        if (!pedido) setSugeridoEn(sinBarra(window.location.pathname));
        return;
      }
      abrirEn(parametro === 'completo' && hayCompleto ? 'completo' : 'esencial', null);
    }, ESPERA_INICIO_MS);
    return () => { quitar(); window.clearTimeout(t); };
  }, [pantalla, ruta, perfil.uid, esencial.length, hayCompleto, hayCambios, abrirEn]);

  const vigente = abierto?.ruta === sinBarra(ruta) ? abierto.modo : null;
  const sugerido = sugeridoEn !== null && sugeridoEn === sinBarra(ruta);

  const terminar = useCallback(() => {
    setAbierto(null);
    // El foco vuelve al botón que lo abrió; si se abrió solo, al botón que lo repite.
    const destino = origen.current?.isConnected ? origen.current : document.querySelector<HTMLElement>('main [data-prueba="abrir-recorrido"]');
    origen.current = null;
    window.setTimeout(() => destino?.focus(), 0);
  }, []);

  const valor = useMemo<Contexto>(() => ({ abrir: esencial.length ? abrir : null, hayCompleto, sugerido }), [abrir, esencial.length, hayCompleto, sugerido]);
  return (
    <ContextoRecorrido.Provider value={valor}>
      {children}
      {vigente && ayuda ? (
        <Recorrido
          key={vigente}
          titulo={vigente === 'completo' ? `${ayuda.titulo} · todas las opciones` : ayuda.titulo}
          pasos={vigente === 'completo' ? completo : esencial}
          onTerminar={terminar}
          onCompleto={vigente === 'esencial' && hayCompleto ? () => setAbierto({ ruta: sinBarra(ruta), modo: 'completo' }) : undefined}
        />
      ) : null}
    </ContextoRecorrido.Provider>
  );
}

/**
 * Botones del encabezado de cada pantalla con recorrido: «Cómo funciona esta pantalla» (el esencial) y
 * «Todas las opciones» (el completo). Si el recorrido no se abrió solo porque la persona ya estaba
 * trabajando, el primero lleva la marca «Nuevo».
 */
export function BotonRecorrido() {
  const { abrir, hayCompleto, sugerido } = useContext(ContextoRecorrido);
  if (!abrir) return null;
  return (
    <span className="botones-recorrido">
      <button
        type="button"
        className={`boton secundario boton-recorrido${sugerido ? ' sugerido' : ''}`}
        onClick={() => abrir('esencial')}
        data-prueba="abrir-recorrido"
      >
        <Icono nombre="ayuda" /> Cómo funciona esta pantalla
        {sugerido ? <span className="recorrido-nuevo" data-prueba="recorrido-sugerido">Nuevo<span className="solo-lectores">: recorrido sin ver</span></span> : null}
      </button>
      {hayCompleto ? (
        <button type="button" className="boton secundario boton-recorrido-completo" onClick={() => abrir('completo')} data-prueba="abrir-recorrido-completo">
          Todas las opciones
        </button>
      ) : null}
    </span>
  );
}

interface PropsRecorrido {
  titulo: string;
  pasos: readonly PasoAyuda[];
  onTerminar: () => void;
  /** Pasa del esencial a «Todas las opciones» (último paso del esencial). */
  onCompleto?: (() => void) | undefined;
}

function Recorrido({ titulo, pasos, onTerminar, onCompleto }: PropsRecorrido) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const foco = useRef<HTMLDivElement>(null);
  const globo = useRef<HTMLDivElement>(null);
  const siguiente = useRef<HTMLButtonElement>(null);
  const cuerpo = useRef<HTMLDivElement>(null);
  // El texto del paso no cabe y queda texto debajo: se muestra la señal «Más» (fundido + indicador).
  const [hayMas, setHayMas] = useState(false);
  const inicial = useRef<string>('');
  const [indice, setIndice] = useState(0);
  const [elemento, setElemento] = useState<HTMLElement | null>(null);
  // Paso cuyo control ya se buscó (para las pruebas: data-ancla del diálogo).
  const [buscado, setBuscado] = useState(-1);
  const tituloId = useId();
  const descripcionId = useId();
  const paso = pasos[indice];
  const total = pasos.length;
  const ultimo = indice === total - 1;
  const explicacion = buscado === indice && !elemento;

  // Abrir el <dialog> modal y recordar la pestaña en que estaba la pantalla.
  // En el teléfono y en pantallas bajas la página gana espacio al final mientras dura el recorrido
  // (recorrido.css), para poder subir un control del final y dejar el globo debajo sin taparlo.
  useEffect(() => {
    inicial.current = pestanaActiva();
    const d = dialogo.current;
    if (d && !d.open) d.showModal();
    document.documentElement.classList.add('recorrido-abierto');
    return () => document.documentElement.classList.remove('recorrido-abierto');
  }, []);

  const cerrar = useCallback(() => {
    const vuelta = inicial.current ? pestanaPorNombre(inicial.current) : null;
    if (vuelta && vuelta.getAttribute('aria-selected') !== 'true') vuelta.click();
    dialogo.current?.close();
  }, []);
  const terminar = useCallback(() => { cerrar(); onTerminar(); }, [cerrar, onTerminar]);
  // Atrás del navegador con el recorrido abierto: solo lo cierra (no sale de la pantalla).
  useCerrarConAtras(true, terminar);

  // Cada paso: abrir su pestaña si hace falta y esperar su control (sin él, el paso es una explicación).
  // Dependencias primitivas: si la pantalla se vuelve a pintar (datos que llegan, otro perfil igual),
  // la búsqueda del paso no se reinicia.
  const ancla = paso?.ancla;
  const pestanaPaso = paso?.pestana;
  const hayPaso = Boolean(paso);
  useEffect(() => {
    if (!hayPaso) return;
    let vigente = true;
    void (async () => {
      const deseada = pestanaPaso ?? inicial.current;
      const pestana = deseada ? pestanaPorNombre(deseada) : null;
      if (pestana && pestana.getAttribute('aria-selected') !== 'true') pestana.click();
      let el = buscarAncla(ancla);
      const hasta = Date.now() + (ancla ? ESPERA_ANCLA_MS : 0);
      while (!el && vigente && Date.now() < hasta) {
        await esperar(100);
        el = buscarAncla(ancla);
      }
      if (vigente) { setElemento(el); setBuscado(indice); }
    })();
    return () => { vigente = false; };
  }, [hayPaso, ancla, pestanaPaso, indice]);

  const posicionar = useCallback(() => {
    const f = foco.current;
    const g = globo.current;
    if (!f || !g) return;
    const vista = vistaRecorrido();
    const medida = g.getBoundingClientRect();
    if (!elemento?.isConnected) {
      // Explicación: el globo centrado, solo el oscurecimiento. Se borra la posición del paso anterior
      // (la puesta por CSSOM gana a la clase y dejaba el «hueco» iluminado sobre el control anterior).
      f.classList.add('sin-objetivo');
      f.style.removeProperty('top');
      f.style.removeProperty('left');
      f.style.removeProperty('width');
      f.style.removeProperty('height');
      g.dataset.lado = 'centro';
      g.style.top = `${Math.max(12, (vista.alto - medida.height) / 2)}px`;
      g.style.left = `${Math.max(12, (vista.ancho - medida.width) / 2)}px`;
      return;
    }
    f.classList.remove('sin-objetivo');
    const r = elemento.getBoundingClientRect();
    const u = ubicarRecorrido({ arriba: r.top, izquierda: r.left, ancho: r.width, alto: r.height }, vista,
      { ancho: medida.width || 356, alto: medida.height || 210 }, bordeSuperior(vista.alto, elemento));
    f.style.top = `${u.foco.arriba}px`;
    f.style.left = `${u.foco.izquierda}px`;
    f.style.width = `${u.foco.ancho}px`;
    f.style.height = `${Math.max(0, u.foco.alto)}px`;
    g.dataset.lado = u.lado;
    g.style.top = `${u.globo.arriba}px`;
    g.style.left = `${u.globo.izquierda}px`;
  }, [elemento]);

  // Al empezar el paso: llevar el control ENTERO a la vista (bajo la barra superior y sin el globo
  // encima, desplazando lo justo) y enfocar «Siguiente».
  useEffect(() => {
    if (!hayPaso) return;
    const el = elemento;
    posicionar();
    const llevar = (suave: boolean) => {
      if (!el?.isConnected) return;
      const vista = vistaRecorrido();
      let r = el.getBoundingClientRect();
      // Fuera de la vista hacia un costado (tabla con desplazamiento horizontal): primero eso.
      if (r.left < 0 || r.right > vista.ancho) {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        r = el.getBoundingClientRect();
      }
      const g = globo.current?.getBoundingClientRect();
      const d = desplazamientoRecorrido({ arriba: r.top, izquierda: r.left, ancho: r.width, alto: r.height }, vista,
        { ancho: g?.width || 356, alto: g?.height || 210 }, bordeSuperior(vista.alto, el),
        { min: -window.scrollY, max: document.documentElement.scrollHeight - window.innerHeight - window.scrollY });
      if (d) window.scrollBy({ top: d, behavior: suave && !movimientoReducido() ? 'smooth' : 'auto' });
    };
    llevar(true);
    siguiente.current?.focus();
    // Segunda pasada cuando terminó el desplazamiento suave: si el globo cambió de alto (texto nuevo,
    // fuentes) o algo interrumpió el desplazamiento, se corrige lo que falte.
    const t = window.setTimeout(() => { llevar(false); posicionar(); }, 400);
    return () => window.clearTimeout(t);
  }, [hayPaso, indice, elemento, posicionar]);

  // El foco y el globo siguen al control en todo momento: desplazamiento (ventana o contenedores),
  // tamaño de la ventana, zoom, avisos o datos que cambian el diseño (seguirElemento, un cálculo por
  // cuadro). Sin transición en ese seguimiento: solo al pasar de un paso a otro (clase cambiando-paso).
  const ultimoPosicionar = useRef(posicionar);
  const ultimoElemento = useRef(elemento);
  useEffect(() => {
    ultimoPosicionar.current = posicionar;
    ultimoElemento.current = elemento;
  });
  useEffect(() => seguirElemento(() => ultimoElemento.current ?? globo.current, () => ultimoPosicionar.current()), []);
  // Marca del control señalado (las pruebas e2e comparan su posición con la del foco).
  useEffect(() => {
    if (!elemento) return;
    elemento.setAttribute('data-recorrido-objetivo', '');
    return () => elemento.removeAttribute('data-recorrido-objetivo');
  }, [elemento]);
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    d.classList.add('cambiando-paso');
    const t = window.setTimeout(() => d.classList.remove('cambiando-paso'), 320);
    return () => window.clearTimeout(t);
  }, [indice]);

  const avanzar = useCallback(() => {
    if (indice < total - 1) { setElemento(null); setIndice(indice + 1); } else terminar();
  }, [indice, total, terminar]);
  const retroceder = useCallback(() => {
    if (indice > 0) { setElemento(null); setIndice(indice - 1); }
  }, [indice]);

  // ←/→ cambian de paso; Tab da la vuelta dentro del globo (y de los avisos del recorrido).
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); avanzar(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); retroceder(); } else if (e.key === 'Tab') {
        const lista = [...d.querySelectorAll<HTMLElement>(ENFOCABLES)].filter((x) => x.getClientRects().length > 0);
        const primero = lista[0];
        const fin = lista.at(-1);
        if (!primero || !fin) return;
        const dentro = e.target instanceof Node && lista.includes(e.target as HTMLElement);
        if (e.shiftKey && (e.target === primero || !dentro)) { e.preventDefault(); fin.focus(); } else if (!e.shiftKey && (e.target === fin || !dentro)) { e.preventDefault(); primero.focus(); }
      }
    };
    d.addEventListener('keydown', alTeclear);
    return () => d.removeEventListener('keydown', alTeclear);
  }, [avanzar, retroceder]);

  // Señal de texto oculto (ronda 6: en el teléfono apaisado hasta 88 px del texto quedaban ocultos sin
  // aviso). Se recalcula al cambiar de paso, al desplazar el texto y al cambiar el tamaño del globo.
  useEffect(() => {
    const c = cuerpo.current;
    if (!c) return;
    const medir = () => setHayMas(c.scrollHeight - c.clientHeight - c.scrollTop > 2);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(c);
    c.addEventListener('scroll', medir, { passive: true });
    return () => { observador.disconnect(); c.removeEventListener('scroll', medir); };
  }, [indice, explicacion]);

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- clic fuera del globo para salir; con teclado, Esc o «Salir»
    <dialog
      ref={dialogo}
      className="recorrido-admin"
      aria-labelledby={tituloId}
      aria-describedby={descripcionId}
      onCancel={(e) => { e.preventDefault(); terminar(); }}
      onClick={(e) => { if (e.target === e.currentTarget) terminar(); }}
      data-prueba="recorrido"
      data-ancla={buscado !== indice ? 'buscando' : elemento ? 'encontrada' : !paso?.ancla ? 'explicacion' : paso.opcional ? 'opcional' : 'falta'}
    >
      <ZonaAvisos />
      <div className="recorrido-foco" ref={foco} aria-hidden="true" />
      {paso ? (
        <div className={`recorrido-globo${explicacion ? ' explicacion' : ''}${hayMas ? ' con-mas' : ''}`} ref={globo}>
          <progress className="recorrido-progreso" value={indice + 1} max={total} aria-hidden="true" />
          <div className="recorrido-cabecera">
            <p className="recorrido-meta">
              <span>{titulo}</span>
              <span className="recorrido-meta-sep" aria-hidden="true">·</span>
              <span data-prueba="recorrido-progreso">{indice + 1} de {total}</span>
            </p>
            <button type="button" className="recorrido-cerrar" aria-label="Salir del recorrido" onClick={terminar}><Icono nombre="cerrar" /></button>
          </div>
          {/* Desplazable con el teclado (tabIndex) cuando el texto no cabe. */}
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- región con desplazamiento propio */}
          <div className="recorrido-cuerpo" ref={cuerpo} aria-live="polite" aria-atomic="true" tabIndex={hayMas ? 0 : -1}>
            {explicacion ? <p className="recorrido-explicacion" data-prueba="recorrido-explicacion">Explicación</p> : null}
            <h2 className="recorrido-titulo" id={tituloId}>{paso.titulo}</h2>
            <p className="recorrido-descripcion" id={descripcionId}>{paso.texto}</p>
          </div>
          {hayMas ? (
            <button type="button" className="recorrido-mas" data-prueba="recorrido-mas" tabIndex={-1} aria-hidden="true"
              onClick={() => cuerpo.current?.scrollBy({ top: cuerpo.current.clientHeight * 0.8, behavior: 'smooth' })}>
              Más <Icono nombre="flecha" />
            </button>
          ) : null}
          <p className="solo-lectores">Use las flechas izquierda y derecha para cambiar de paso, o Esc para salir.</p>
          <div className="recorrido-pie">
            <button type="button" className="recorrido-btn recorrido-btn-salir" onClick={terminar}>Salir</button>
            <div className="recorrido-acciones">
              {indice > 0 ? <button type="button" className="recorrido-btn recorrido-btn-anterior" onClick={retroceder}>Anterior</button> : null}
              {ultimo && onCompleto ? (
                <button type="button" className="recorrido-btn recorrido-btn-anterior" onClick={() => { cerrar(); onCompleto(); }} data-prueba="recorrido-ver-completo">Ver todas las opciones</button>
              ) : null}
              <button type="button" ref={siguiente} className="recorrido-btn recorrido-btn-siguiente" onClick={avanzar}>{ultimo ? 'Terminar' : 'Siguiente'}</button>
            </div>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
