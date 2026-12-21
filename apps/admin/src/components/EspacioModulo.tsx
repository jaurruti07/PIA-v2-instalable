'use client';
// Espacio de trabajo de un módulo de contenido (Canales, Directorio, Tableros, Riesgo, Vehículos): como
// en el panel original de la CNC, quien mantiene una página hace todo en un solo lugar, con pestañas
// «Registros | Textos de la página | KPIs | Imágenes de fondo».
//
// - Las pestañas de textos, KPIs e imágenes REUSAN las pantallas globales «Textos e idiomas» y «KPIs e
//   imágenes de fondo» con el filtro fijo en el módulo (mismos permisos: cada una decide qué puede
//   editar la cuenta). Esas pantallas globales siguen para administración y traducción.
// - La pestaña está en la URL (`?pestana=textos|kpis|imagenes`; sin parámetro = registros), así que se
//   puede enlazar, recargar y compartir. Se cambia sin apilar historial (Atrás sale de la pantalla, como
//   esperaría el operador) con cambiarUrlSinHistorial, que conserva las marcas del aviso de cambios.
// - Con cambios sin guardar, cambiar de pestaña pregunta antes (useConfirmarDescarte).
// - La pantalla del módulo sigue igual: EncabezadoPagina dibuja la barra (y oculta las acciones de los
//   registros fuera de esa pestaña) y PanelRegistros muestra su contenido solo en «Registros».
import { usePathname, useSearchParams } from 'next/navigation';
import { createContext, lazy, Suspense, useContext, useMemo, type ReactNode } from 'react';
import { GRUPOS_ES } from '@pia/datos';
import type { ModuloUi } from '@pia/datos/admin';
import { cambiarUrlSinHistorial, useConfirmarDescarte } from './CambiosPendientes';
import { Pestanas, idPanel, idPestana, type Pestana } from './Pestanas';
import '@/styles/contenido-sitio.css';

// Carga diferida: Textos y Apariencia (y sus catálogos) solo se descargan al abrir esas pestañas.
const Textos = lazy(() => import('@/app/(panel)/textos/Textos').then((m) => ({ default: m.Textos })));
const Apariencia = lazy(() => import('@/app/(panel)/apariencia/Apariencia').then((m) => ({ default: m.Apariencia })));

export type ModuloEspacio = Extract<ModuloUi, 'canales' | 'directorio' | 'tableros' | 'riesgo' | 'vehiculos'>;
type PestanaModulo = 'registros' | 'textos' | 'kpis' | 'imagenes';

const PESTANAS: readonly Pestana<PestanaModulo>[] = [
  { id: 'registros', nombre: 'Registros', icono: 'documento' },
  { id: 'textos', nombre: 'Textos de la página', icono: 'texto' },
  { id: 'kpis', nombre: 'KPIs', icono: 'cifras' },
  { id: 'imagenes', nombre: 'Imágenes de fondo', icono: 'imagen' }
];
const PREFIJO = 'modulo';

/** Valor de `?pestana=` (desconocido o ausente = registros). */
function pestanaDeUrl(valor: string | null): PestanaModulo {
  return valor === 'textos' || valor === 'kpis' || valor === 'imagenes' ? valor : 'registros';
}

interface Espacio {
  modulo: ModuloEspacio;
  activa: PestanaModulo;
  cambiar: (p: PestanaModulo) => void;
}

const Contexto = createContext<Espacio | null>(null);

/** Pestaña activa del espacio del módulo (null fuera de un espacio de módulo). */
export function useEspacioModulo(): Espacio | null {
  return useContext(Contexto);
}

function Proveedor({ modulo, children }: { modulo: ModuloEspacio; children: ReactNode }) {
  const parametros = useSearchParams();
  const ruta = usePathname();
  const confirmarDescarte = useConfirmarDescarte();
  const activa = pestanaDeUrl(parametros.get('pestana'));
  const valor = useMemo<Espacio>(() => ({
    modulo,
    activa,
    cambiar: (p) => {
      if (p === activa) return;
      void confirmarDescarte().then((ok) => {
        if (ok) cambiarUrlSinHistorial(p === 'registros' ? ruta : `${ruta}?pestana=${p}`);
      });
    }
  }), [modulo, activa, confirmarDescarte, ruta]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

/** Envuelve la pantalla de un módulo (en su page.tsx). */
export function EspacioModulo({ modulo, children }: { modulo: ModuloEspacio; children: ReactNode }) {
  // useSearchParams en una exportación estática exige un límite de Suspense.
  return <Suspense fallback={null}><Proveedor modulo={modulo}>{children}</Proveedor></Suspense>;
}

/**
 * Barra de pestañas y, fuera de «Registros», el contenido de la pestaña. La dibuja EncabezadoPagina
 * justo debajo del encabezado.
 */
export function PestanasModulo() {
  const espacio = useEspacioModulo();
  if (!espacio) return null;
  const { modulo, activa, cambiar } = espacio;
  return (
    <>
      <Pestanas pestanas={PESTANAS} activa={activa} onCambiar={cambiar} etiqueta="Partes de la página" prefijo={PREFIJO} className="pestanas-modulo" />
      {activa === 'registros' ? null : (
        <div role="tabpanel" id={idPanel(PREFIJO, activa)} aria-labelledby={idPestana(PREFIJO, activa)} className="panel-pestana">
          <Suspense fallback={<p role="status">Cargando…</p>}>
            {activa === 'textos'
              ? <Textos espacios={GRUPOS_ES[modulo]} incrustado />
              : <Apariencia modulo={modulo} parte={activa} />}
          </Suspense>
        </div>
      )}
    </>
  );
}

/**
 * Contenido de la pestaña «Registros». `principal` marca el bloque que hace de tabpanel (uno por
 * pantalla); los demás bloques (configuración, diálogos) solo se ocultan fuera de «Registros».
 */
export function PanelRegistros({ children, principal = false }: { children: ReactNode; principal?: boolean }) {
  const espacio = useEspacioModulo();
  if (!espacio) return <>{children}</>;
  if (espacio.activa !== 'registros') return null;
  if (!principal) return <>{children}</>;
  return (
    <div role="tabpanel" id={idPanel(PREFIJO, 'registros')} aria-labelledby={idPestana(PREFIJO, 'registros')} className="panel-pestana">
      {children}
    </div>
  );
}
