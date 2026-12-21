'use client';
// «Esta pantalla tiene cambios sin guardar»: UN solo mecanismo para todo el panel.
//
// Quien tiene cambios sin guardar lo declara con useCambiosSinGuardar(sucio): los diálogos de
// formulario (Dialogo.tsx lo hace por todos) y los editores en línea (Textos e idiomas, Diccionario y
// guías de la Guía multilingüe, estado de recolección de Riesgo, imágenes de KPIs e imágenes, cambio de
// contraseña, vista previa de una importación de Excel). Mientras haya alguno, antes de salir se
// pregunta «Hay cambios sin guardar» (Seguir editando / Descartar cambios) al:
// - seguir cualquier enlace interno: menú, migas de pan, enlaces de las pantallas (captura del clic
//   antes que el <Link> de Next);
// - cerrar la sesión desde «Mi cuenta» (Marco llama a confirmarSalida());
// - ir atrás o adelante en el historial. Invariante: mientras haya cambios, la entrada de arriba es un
//   CENTINELA con la misma URL (se apila en cuanto aparece el primer cambio, venga la persona de donde
//   venga). El aviso de «popstate» se escucha en fase de captura, ANTES que el router de Next, y se
//   detiene: la pantalla no se mueve aunque el navegador ya haya cambiado de entrada. Se vuelve a apilar
//   el centinela (con la URL de la pantalla si el navegador llegó a otra) y se pregunta; al descartar se
//   retrocede de verdad. La autorización de salir sirve para UNA navegación: la consume el siguiente
//   «popstate» o el fin de los cambios, nunca queda puesta para la pantalla;
// - recargar o cerrar la pestaña (beforeunload: el navegador muestra su propio aviso).
// Cuando ya no hay cambios, el centinela NO se quita con history.back() (eso competía con
// router.replace, p. ej. al cerrarse la sesión): pasa a ser una entrada DUPLICADA de la misma pantalla
// y el siguiente Atrás desde ella sigue de largo hasta la pantalla anterior. Para que esas marcas no se
// pierdan, lo que cambia la URL sin apilar historial dentro de una pantalla (las pestañas) usa
// cambiarUrlSinHistorial(), no router.replace (que borra el estado propio de la entrada).
// Diálogos abiertos (useCerrarConAtras, Dialogo.tsx lo hace por todos los formularios): también
// mantienen el centinela, y Atrás SOLO cierra el diálogo de arriba (con su propia pregunta si tiene
// cambios), sin salir de la pantalla.
// La inactividad y el límite de 12 horas cierran la sesión sin preguntar (es la regla de seguridad).
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useConfirmar } from './Confirmar';

interface Guardia {
  /** Marca (o desmarca) una fuente con cambios sin guardar. */
  fijar: (id: string, sucio: boolean) => void;
  /** true si se puede salir: no hay cambios, o la persona eligió descartarlos. */
  confirmarSalida: () => Promise<boolean>;
  /**
   * Para cambios dentro de la misma pantalla que desmontan un editor (otra pestaña, otro idioma, otra
   * página de la lista): pregunta solo si hay cambios sin guardar; no autoriza salir de la pantalla.
   */
  confirmarDescarte: (mensaje?: string) => Promise<boolean>;
  /** Registra (o retira, con null) el cierre de un diálogo abierto: Atrás lo cierra a él. */
  registrarCierre: (id: string, cerrar: (() => void) | null) => void;
  /** true si ahora mismo hay cambios sin guardar (el recorrido guiado no se abre entonces). */
  hayCambios: () => boolean;
}

const Contexto = createContext<Guardia>({
  fijar: () => undefined, confirmarSalida: () => Promise.resolve(true), confirmarDescarte: () => Promise.resolve(true),
  registrarCierre: () => undefined, hayCambios: () => false
});

/** Texto único de la confirmación (también la usan los diálogos al cerrarse con cambios). */
export const CONFIRMAR_DESCARTE = Object.freeze({
  titulo: 'Hay cambios sin guardar',
  mensaje: 'Si sale ahora, se perderán los cambios que hizo y no ha guardado.',
  accion: 'Descartar cambios',
  cancelar: 'Seguir editando',
  peligro: true
});

/**
 * Declara que el componente tiene (o ya no tiene) cambios sin guardar. Al desmontarse se retira.
 * En efecto de diseño (antes de pintar), no en useEffect: así la guarda cambia en el mismo momento que
 * lo que se ve (la insignia «Sin guardar»). Con useEffect quedaba un cuadro de atraso y un Atrás pulsado
 * justo después de borrar lo escrito todavía encontraba la pantalla «con cambios» (e2e
 * cambios-sin-guardar «escribir y borrar»).
 */
export function useCambiosSinGuardar(sucio: boolean): void {
  const { fijar } = useContext(Contexto);
  const id = useId();
  useLayoutEffect(() => {
    fijar(id, sucio);
    return () => fijar(id, false);
  }, [fijar, id, sucio]);
}

/** Mientras `abierto`, Atrás del navegador llama a `cerrar` (el diálogo decide si pregunta) y no sale. */
export function useCerrarConAtras(abierto: boolean, cerrar: () => void): void {
  const { registrarCierre } = useContext(Contexto);
  const id = useId();
  const vigente = useRef(cerrar);
  useEffect(() => { vigente.current = cerrar; });
  useEffect(() => {
    if (!abierto) return;
    registrarCierre(id, () => vigente.current());
    return () => registrarCierre(id, null);
  }, [abierto, id, registrarCierre]);
}

/** Consulta (en el momento) si hay cambios sin guardar en la pantalla. */
export function useHayCambiosSinGuardar(): () => boolean {
  return useContext(Contexto).hayCambios;
}

/** Pregunta antes de salir si hay cambios sin guardar; true = se puede salir. */
export function useConfirmarSalida(): () => Promise<boolean> {
  return useContext(Contexto).confirmarSalida;
}

/** Pregunta antes de un cambio dentro de la pantalla que descartaría lo no guardado; true = seguir. */
export function useConfirmarDescarte(): (mensaje?: string) => Promise<boolean> {
  return useContext(Contexto).confirmarDescarte;
}

const MARCA = '__piaCambiosSinGuardar';
/** Centinela que ya no protege nada (los cambios se guardaron o descartaron): duplicado de la URL. */
const DUPLICADO = '__piaDuplicado';
/** Claves con que el router de Next marca sus entradas del historial. */
const CLAVES_NEXT = ['__NA', '__PRIVATE_NEXTJS_INTERNALS_TREE'] as const;
/** Tiempo para que Next termine de mostrar la entrada a la que se volvió tras descartar. */
const ESPERA_TRAS_DESCARTAR_MS = 150;

type Estado = Record<string, unknown>;

function tiene(estado: unknown, clave: string): boolean {
  return !!estado && typeof estado === 'object' && clave in estado;
}

const esCentinela = (estado: unknown) => tiene(estado, MARCA);

/** Estado actual del historial sin las marcas del guardia, más `extra`. */
function estadoCon(extra: Record<string, true>): Estado {
  const actual = { ...((window.history.state as Estado | null) ?? {}) };
  delete actual[MARCA];
  delete actual[DUPLICADO];
  return { ...actual, ...extra };
}

/**
 * Cambia la URL de la entrada actual sin apilar historial (pestañas de una pantalla) conservando las
 * marcas del guardia. Next sincroniza usePathname/useSearchParams con las llamadas nativas a
 * history.replaceState cuyo estado no trae sus claves internas (las copia él).
 */
export function cambiarUrlSinHistorial(url: string): void {
  const propio = { ...((window.history.state as Estado | null) ?? {}) };
  for (const clave of CLAVES_NEXT) delete propio[clave];
  window.history.replaceState(propio, '', url);
}

/** ¿Hay entradas hacia adelante? (API Navigation; sin ella se supone que sí, lo prudente). */
function puedeAvanzar(): boolean {
  const nav = (window as { navigation?: { canGoForward?: boolean } }).navigation;
  return nav?.canGoForward ?? true;
}

export function ProveedorCambios({ children }: { children: ReactNode }) {
  const confirmar = useConfirmar();
  const router = useRouter();
  const ruta = usePathname();
  const sucias = useRef(new Set<string>());
  /** Diálogos abiertos, el último arriba: Atrás cierra ese. */
  const cierres = useRef<{ id: string; cerrar: () => void }[]>([]);
  const [hay, setHay] = useState(false);
  /** Salida autorizada (se descartaron los cambios) para UNA navegación. */
  const autorizada = useRef(false);
  /** Pantalla protegida: URL y estado de su entrada real, tomados al apilar el centinela. */
  const pagina = useRef<{ url: string; ruta: string; estado: Estado } | null>(null);
  /** Ruta (pathname) de la entrada duplicada en la que se está (centinela ya sin cambios), o null. */
  const enDuplicado = useRef<string | null>(null);
  const preguntando = useRef<Promise<boolean> | null>(null);

  /** ¿Hay algo que proteger del botón Atrás (cambios sin guardar o un diálogo abierto)? */
  const protegido = useCallback(() => sucias.current.size > 0 || cierres.current.length > 0, []);

  /** Apila el centinela si hay algo que proteger y la entrada de arriba no lo es. */
  const armar = useCallback(() => {
    if (!protegido() || esCentinela(window.history.state)) return;
    enDuplicado.current = null;
    pagina.current = { url: window.location.href, ruta: window.location.pathname, estado: estadoCon({}) };
    // Sobre un duplicado de una vez anterior se reutiliza la entrada (no se apilan duplicados), salvo que
    // haya entradas adelante: apilar las corta y así Adelante no puede salir de la pantalla.
    if (tiene(window.history.state, DUPLICADO) && !puedeAvanzar()) window.history.replaceState(estadoCon({ [MARCA]: true }), '');
    else window.history.pushState(estadoCon({ [MARCA]: true }), '');
  }, [protegido]);

  /** Ya sin cambios: el centinela de arriba (si se sigue en la pantalla) pasa a ser un duplicado. */
  const desarmar = useCallback(() => {
    autorizada.current = false;
    pagina.current = null;
    // Sin history.back(): una navegación programada en el mismo momento (cierre de sesión) se perdería.
    if (esCentinela(window.history.state)) {
      window.history.replaceState(estadoCon({ [DUPLICADO]: true }), '');
      enDuplicado.current = window.location.pathname;
    }
  }, []);

  /** Aplica un cambio de lo protegido y arma o desarma el centinela al empezar o terminar. */
  const cambiar = useCallback((aplicar: () => void) => {
    const antes = protegido();
    aplicar();
    const ahora = protegido();
    if (!antes && ahora) {
      autorizada.current = false;
      armar();
    } else if (antes && !ahora) desarmar();
    setHay(sucias.current.size > 0);
  }, [armar, desarmar, protegido]);

  const fijar = useCallback((id: string, sucio: boolean) => {
    cambiar(() => {
      if (sucio) sucias.current.add(id);
      else sucias.current.delete(id);
    });
  }, [cambiar]);

  const registrarCierre = useCallback((id: string, cerrar: (() => void) | null) => {
    cambiar(() => {
      cierres.current = cierres.current.filter((c) => c.id !== id);
      if (cerrar) cierres.current.push({ id, cerrar });
    });
  }, [cambiar]);

  const confirmarSalida = useCallback(async () => {
    if (!sucias.current.size || autorizada.current) return true;
    preguntando.current ??= confirmar(CONFIRMAR_DESCARTE).finally(() => { preguntando.current = null; });
    const salir = await preguntando.current;
    if (salir) autorizada.current = true;
    return salir;
  }, [confirmar]);
  const confirmarSalidaVigente = useRef(confirmarSalida);
  useEffect(() => { confirmarSalidaVigente.current = confirmarSalida; }, [confirmarSalida]);

  const confirmarDescarte = useCallback(async (mensaje?: string) => {
    if (!sucias.current.size) return true;
    return confirmar(mensaje ? { ...CONFIRMAR_DESCARTE, mensaje } : CONFIRMAR_DESCARTE);
  }, [confirmar]);

  // Una ruta nueva no está sobre un duplicado de la anterior.
  useEffect(() => {
    enDuplicado.current = null;
  }, [ruta]);

  // Atrás / adelante. En captura: corre antes que el router de Next y puede impedir que cambie la pantalla.
  useEffect(() => {
    const alPop = (e: PopStateEvent) => {
      if (autorizada.current) {
        // La salida que se autorizó al descartar: Next muestra la entrada de destino.
        autorizada.current = false;
        const desde = pagina.current?.ruta ?? null;
        window.setTimeout(() => {
          if (!protegido()) return;
          // Se cayó en otra entrada de la MISMA pantalla con el editor aún abierto: se sigue saliendo.
          if (desde && window.location.pathname === desde) {
            autorizada.current = true;
            window.history.back();
          } else armar();
        }, ESPERA_TRAS_DESCARTAR_MS);
        return;
      }
      if (!protegido()) {
        // Atrás desde la entrada duplicada llega a la misma pantalla: se sigue una entrada más.
        const dup = enDuplicado.current;
        enDuplicado.current = null;
        if (dup && window.location.pathname === dup && !tiene(e.state, DUPLICADO)) window.history.back();
        return;
      }
      const p = pagina.current;
      if (!p) return;
      // Adelante hasta el centinela de esta misma pantalla: no se sale.
      if (esCentinela(e.state) && window.location.href === p.url) return;
      // Se intenta salir: Next no se entera y la pantalla no se mueve; se vuelve a apilar el centinela.
      e.stopImmediatePropagation();
      const enLaPantalla = window.location.href === p.url;
      if (enLaPantalla) window.history.pushState(estadoCon({ [MARCA]: true }), '');
      else window.history.pushState({ ...p.estado, [MARCA]: true }, '', p.url);
      // Con un diálogo abierto, Atrás solo lo cierra (si tiene cambios, él mismo pregunta).
      const dialogo = cierres.current.at(-1);
      if (dialogo) {
        dialogo.cerrar();
        return;
      }
      // Descartar: se retrocede de verdad (el centinela y, si se volvió a la entrada real, también ella).
      const pasos = enLaPantalla ? 2 : 1;
      void confirmarSalidaVigente.current().then((salir) => {
        if (salir) window.history.go(-pasos);
      });
    };
    window.addEventListener('popstate', alPop, true);
    return () => window.removeEventListener('popstate', alPop, true);
  }, [armar, protegido]);

  // Recargar o cerrar la pestaña.
  useEffect(() => {
    if (!hay) return;
    const aviso = (e: BeforeUnloadEvent) => {
      if (!autorizada.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [hay]);

  // Enlaces internos (menú, migas, pantallas): se captura el clic antes que el <Link> de Next.
  useEffect(() => {
    if (!hay) return;
    const alClic = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!(a instanceof HTMLAnchorElement) || a.target === '_blank' || a.hasAttribute('download')) return;
      const destino = new URL(a.href, window.location.href);
      if (destino.origin !== window.location.origin) return;
      if (destino.pathname === window.location.pathname && destino.search === window.location.search) return;
      if (autorizada.current) return;
      e.preventDefault();
      e.stopPropagation();
      void confirmarSalida().then((salir) => {
        if (!salir) return;
        const url = `${destino.pathname}${destino.search}${destino.hash}`;
        // El destino ocupa el lugar del centinela: Atrás desde él vuelve a esta pantalla, sin duplicado.
        if (esCentinela(window.history.state)) router.replace(url);
        else router.push(url);
      });
    };
    document.addEventListener('click', alClic, true);
    return () => document.removeEventListener('click', alClic, true);
  }, [hay, confirmarSalida, router]);

  const hayCambios = useCallback(() => sucias.current.size > 0, []);
  const valor = useMemo<Guardia>(
    () => ({ fijar, confirmarSalida, confirmarDescarte, registrarCierre, hayCambios }),
    [fijar, confirmarSalida, confirmarDescarte, registrarCierre, hayCambios]
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
