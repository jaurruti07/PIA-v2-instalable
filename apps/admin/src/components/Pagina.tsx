'use client';
// Piezas comunes de las pantallas: encabezado (h1, descripción, acción principal a la derecha,
// «Cómo funciona esta pantalla» (recorrido guiado), «Ver en el sitio público» y «Más acciones» con las exportaciones), franja de visibilidad pública del
// módulo y pastillas de estado (siempre con texto, nunca solo color).
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { puedeVerPantalla } from '@pia/datos/admin';
import { datos } from '@/lib/datos';
import { rutaDe } from '@/lib/rutas';
import { CUANDO_SE_VE } from '@/lib/sitioPublico';
import { useCarga } from '@/lib/useCarga';
import { Desplegable } from './Desplegable';
import { PestanasModulo, useEspacioModulo } from './EspacioModulo';
import { EnlaceSitioPublico } from './EnlaceSitioPublico';
import { Icono } from './Icono';
import { BotonRecorrido } from './Recorrido';
import { useSesion } from './Sesion';
import '@/styles/experiencia.css';

export type TonoPastilla = 'verde' | 'neutro' | 'ambar' | 'azul' | 'rojo';

/** Estado con texto y color: verde Visible/Activo, neutro Oculta/Inactivo, ámbar pendiente, azul editado, rojo error. */
export function Pastilla({ tono, children }: { tono: TonoPastilla; children: ReactNode }) {
  return <span className={`pastilla pastilla-${tono}`}>{children}</span>;
}

interface PropsEncabezado {
  titulo: string;
  descripcion?: ReactNode;
  /** Acción principal (un solo botón primario). */
  principal?: ReactNode;
  /** Acciones secundarias (exportaciones…) dentro de «Más acciones». */
  masAcciones?: ReactNode;
  /** Otros botones secundarios visibles (p. ej. enlaces a pantallas hermanas). */
  secundarias?: ReactNode;
  /** Muestra «Ver en el sitio público» de la pantalla (si tiene página pública). Por omisión, sí. */
  sitioPublico?: boolean;
}

export function EncabezadoPagina({ titulo, descripcion, principal, masAcciones, secundarias, sitioPublico = true }: PropsEncabezado) {
  const ruta = rutaDe(usePathname());
  const publica = sitioPublico ? ruta?.publica : undefined;
  // En el espacio de un módulo, las acciones del encabezado (nuevo, exportar) son de los registros:
  // fuera de esa pestaña no se muestran (cada pestaña trae las suyas).
  const espacio = useEspacioModulo();
  const deRegistros = !espacio || espacio.activa === 'registros';
  return (
    <>
      <header className="encabezado-pagina">
        <div className="encabezado-pagina-texto">
          <h1>{titulo}</h1>
          {descripcion ? <p className="descripcion-pagina">{descripcion}</p> : null}
        </div>
        <div className="acciones-pagina">
          <BotonRecorrido />
          {publica !== undefined ? <EnlaceSitioPublico ruta={publica} /> : null}
          {deRegistros ? secundarias : null}
          {deRegistros && masAcciones ? (
            <Desplegable className="mas-acciones" etiqueta={<>Más acciones <Icono nombre="flecha" /></>}>{masAcciones}</Desplegable>
          ) : null}
          {deRegistros ? principal : null}
        </div>
      </header>
      {ruta?.pagina ? <FranjaVisibilidad pagina={ruta.pagina} /> : null}
      <PestanasModulo />
    </>
  );
}

const cargarVisibilidad = () => datos().visibilidadPublicada();

/** «Visible en el portal» / «Oculta (en preparación)»: una lectura del paquete público por pantalla. */
function FranjaVisibilidad({ pagina }: { pagina: keyof Awaited<ReturnType<typeof cargarVisibilidad>> }) {
  const estado = useSesion();
  const { valor } = useCarga(cargarVisibilidad);
  if (!valor) return null;
  const visible = valor[pagina];
  const puedeCambiar = estado.tipo === 'activo' && puedeVerPantalla(estado.perfil, 'paginas');
  return (
    <p className={`franja-visibilidad ${visible ? 'franja-visible' : 'franja-oculta'}`} data-prueba="franja-visibilidad">
      <Icono nombre={visible ? 'ojo' : 'ojoTachado'} />
      <span>
        <strong>{visible ? 'Visible en el portal' : 'Oculta (en preparación)'}</strong>
        {visible ? ` — ${CUANDO_SE_VE}` : ' — la ciudadanía no ve esta página (quien la abra va a la portada); puede preparar el contenido.'}
      </span>
      {puedeCambiar ? <Link href="/paginas/">Cambiar en Visibilidad de páginas</Link> : null}
    </p>
  );
}

interface PropsExportar {
  /** `todos`: true = todos los registros; false = solo los que deja ver el filtro de búsqueda. */
  onExportar: (formato: 'csv' | 'json', todos: boolean) => void;
  deshabilitado?: boolean;
  /** Registros que muestra la lista con el filtro actual. */
  filtrados?: number | undefined;
  /** Registros en total. Con ambos, cada botón dice qué exporta («Exportar 14 registros filtrados»…). */
  total?: number | undefined;
  /** Palabra para los registros («registros», «tableros»…). */
  unidad?: string;
  /** La unidad es femenina («las 68 instituciones filtradas»). */
  femenino?: boolean;
}

/**
 * Exportaciones para «Más acciones». Cada botón dice qué va a exportar: sin filtro, «Exportar los 68
 * registros (CSV)»; con un filtro de búsqueda activo, además «Exportar 14 registros filtrados (CSV)».
 * Sin cifras (pantallas que no las pasan): «Exportar CSV» / «Exportar JSON» de lo que se ve.
 */
export function BotonesExportar({ onExportar, deshabilitado = false, filtrados, total, unidad = 'registros', femenino = false }: PropsExportar) {
  if (total === undefined || filtrados === undefined) {
    return (
      <>
        <button type="button" className="opcion" onClick={() => onExportar('csv', false)} disabled={deshabilitado}>
          <Icono nombre="descargar" /> Exportar CSV
        </button>
        <button type="button" className="opcion" onClick={() => onExportar('json', false)} disabled={deshabilitado}>
          <Icono nombre="descargar" /> Exportar JSON
        </button>
      </>
    );
  }
  const conFiltro = filtrados < total;
  const boton = (formato: 'csv' | 'json', todos: boolean) => (
    <button key={`${formato}-${String(todos)}`} type="button" className="opcion" onClick={() => onExportar(formato, todos)}
      disabled={todos ? !total : !filtrados}>
      <Icono nombre="descargar" /> {todos ? `Exportar ${femenino ? 'las' : 'los'} ${total} ${unidad}` : `Exportar ${filtrados} ${unidad} ${femenino ? 'filtradas' : 'filtrados'}`} ({formato.toUpperCase()})
    </button>
  );
  return <>{conFiltro ? [boton('csv', false), boton('json', false)] : null}{boton('csv', true)}{boton('json', true)}</>;
}
