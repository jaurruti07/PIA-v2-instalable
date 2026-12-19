'use client';
// Preferencias de accesibilidad visual (alto contraste y tamaño de texto), compartidas por todas
// las páginas. Se aplican como clase / atributo de <html> (sin estilos en línea, por la CSP) y se
// recuerdan en localStorage (`pia_accesibilidad`) para que sigan al cambiar de página.
//
//   const { altoContraste, tamano } = usePreferenciasAccesibilidad();
//   alternarContraste(); cambiarTamano(+1); cambiarTamano(-1); restablecerTamano();
//
// Los estilos están en src/styles/base.css (`html.alto-contraste`, `html[data-tamano-texto]`).
import { useSyncExternalStore } from 'react';

export const TAMANOS_TEXTO = [90, 100, 110, 120, 130, 140] as const;
export type TamanoTexto = (typeof TAMANOS_TEXTO)[number];

export interface PreferenciasAccesibilidad {
  altoContraste: boolean;
  tamano: TamanoTexto;
}

const CLAVE = 'pia_accesibilidad';
const POR_DEFECTO: PreferenciasAccesibilidad = { altoContraste: false, tamano: 100 };

let actual: PreferenciasAccesibilidad = POR_DEFECTO;
let leidas = false;
const oyentes = new Set<() => void>();

function esTamano(v: unknown): v is TamanoTexto {
  return typeof v === 'number' && (TAMANOS_TEXTO as readonly number[]).includes(v);
}

function leer(): PreferenciasAccesibilidad {
  try {
    const raw = window.localStorage.getItem(CLAVE);
    if (!raw) return POR_DEFECTO;
    const v = JSON.parse(raw) as Partial<PreferenciasAccesibilidad> | null;
    return {
      altoContraste: v?.altoContraste === true,
      tamano: esTamano(v?.tamano) ? v.tamano : 100
    };
  } catch {
    return POR_DEFECTO;
  }
}

function aplicar(p: PreferenciasAccesibilidad) {
  const html = document.documentElement;
  html.classList.toggle('alto-contraste', p.altoContraste);
  if (p.tamano === 100) html.removeAttribute('data-tamano-texto');
  else html.setAttribute('data-tamano-texto', String(p.tamano));
}

function asegurarLeidas() {
  if (leidas || typeof window === 'undefined') return;
  leidas = true;
  actual = leer();
  aplicar(actual);
}

function guardar(p: PreferenciasAccesibilidad) {
  actual = p;
  aplicar(p);
  try {
    if (p.altoContraste === POR_DEFECTO.altoContraste && p.tamano === POR_DEFECTO.tamano) window.localStorage.removeItem(CLAVE);
    else window.localStorage.setItem(CLAVE, JSON.stringify(p));
  } catch { /* almacenamiento deshabilitado: la preferencia dura hasta cambiar de página */ }
  oyentes.forEach((f) => f());
}

export function alternarContraste() {
  asegurarLeidas();
  guardar({ ...actual, altoContraste: !actual.altoContraste });
}

export function cambiarTamano(paso: 1 | -1) {
  asegurarLeidas();
  const i = TAMANOS_TEXTO.indexOf(actual.tamano);
  const j = Math.min(TAMANOS_TEXTO.length - 1, Math.max(0, i + paso));
  guardar({ ...actual, tamano: TAMANOS_TEXTO[j] ?? 100 });
}

export function restablecerTamano() {
  asegurarLeidas();
  guardar({ ...actual, tamano: 100 });
}

export function usePreferenciasAccesibilidad(): PreferenciasAccesibilidad {
  return useSyncExternalStore(
    (f) => { asegurarLeidas(); oyentes.add(f); return () => { oyentes.delete(f); }; },
    () => { asegurarLeidas(); return actual; },
    () => POR_DEFECTO
  );
}
