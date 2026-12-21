'use client';
// Tabla común de las pantallas de listas: primera columna como encabezado de fila, acciones a la
// derecha con ícono y texto, contador «N de M», estado vacío con acción y filas de esqueleto (CSS)
// mientras carga.
//
// Ancho (CSS, consulta de contenedor sobre .bloque-tabla): con espacio, tabla con la primera columna y
// las acciones fijas a los lados (las acciones siempre a la vista); angosta (teléfono, tableta o 1024 px
// con el menú lateral), cada fila es una tarjeta con su nombre arriba, cada dato con su encabezado
// (data-etiqueta) y las acciones al pie. Los role explícitos conservan la semántica de tabla para los
// lectores de pantalla aunque el CSS cambie el display. Una sola barra de desplazamiento: la página.
//
// Foco: si la fila con el foco desaparece (se eliminó), el foco pasa al contador de la tabla.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAvisos } from './Avisos';
import { Icono, type NombreIcono } from './Icono';

export interface Columna<T> {
  titulo: string;
  celda: (fila: T) => ReactNode;
  /** Clase de la celda (p. ej. 'placa', 'celda-detalle'). */
  clase?: string;
}

interface Props<T> {
  /** Nombre de la tabla para lectores de pantalla (caption). */
  titulo: string;
  /** La primera columna es el encabezado de cada fila. */
  columnas: readonly Columna<T>[];
  /** undefined = cargando. */
  filas: readonly T[] | undefined;
  clave: (fila: T) => string;
  acciones?: (fila: T) => ReactNode;
  /** Total antes de filtrar (la «M» de «N de M»). */
  total?: number | undefined;
  /** Sustantivo del contador («registros», «instituciones»…). */
  unidad: string;
  /** Texto del contador en lugar de «N de M unidad.». */
  contador?: ReactNode;
  vacio: { mensaje: string; accion?: ReactNode };
  error?: string | undefined;
  compacta?: boolean;
}

export function Tabla<T>({ titulo, columnas, filas, clave, acciones, total, unidad, contador, vacio, error, compacta = false }: Props<T>) {
  const bloque = useRef<HTMLDivElement>(null);
  const refContador = useRef<HTMLParagraphElement>(null);
  const ultimoFoco = useRef<Element | null>(null);

  useEffect(() => {
    const b = bloque.current;
    if (!b) return;
    const alEnfocar = (e: FocusEvent) => { ultimoFoco.current = e.target instanceof Element ? e.target : null; };
    b.addEventListener('focusin', alEnfocar);
    return () => b.removeEventListener('focusin', alEnfocar);
  }, []);

  // La fila con el foco (o desde la que se abrió un diálogo) ya no existe: el foco no se pierde al <body>.
  useEffect(() => {
    const previo = ultimoFoco.current;
    if (!previo || previo.isConnected) return;
    ultimoFoco.current = null;
    const activo = document.activeElement;
    if (!activo || activo === document.body) refContador.current?.focus();
  }, [filas]);

  const [primera, ...resto] = columnas;
  if (!primera) return null;
  const cargando = filas === undefined;

  return (
    <div className="bloque-tabla" ref={bloque}>
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!cargando ? (
        <p className="contador-tabla" role="status" ref={refContador} tabIndex={-1}>{contador ?? `${filas.length} de ${total ?? filas.length} ${unidad}.`}</p>
      ) : (error ? null : <p className="solo-lectores" role="status">Cargando…</p>)}
      {cargando && error ? null : !cargando && filas.length === 0 ? (
        <div className="tabla-vacia">
          <Icono nombre="vacio" />
          <p>{vacio.mensaje}</p>
          {vacio.accion}
        </div>
      ) : (
        <div className="tabla-contenedor">
          {/* eslint-disable jsx-a11y/no-redundant-roles, jsx-a11y/no-interactive-element-to-noninteractive-role -- role explícitos: en tarjetas el CSS cambia el display y algunos navegadores quitan la semántica de tabla */}
          <table className={`tabla${compacta ? ' tabla-compacta' : ''}`} aria-busy={cargando || undefined} role="table">
            <caption className="solo-lectores">{titulo}</caption>
            <thead role="rowgroup">
              <tr role="row">
                {columnas.map((c) => <th key={c.titulo} scope="col" role="columnheader" className={c.clase}>{c.titulo}</th>)}
                {acciones ? <th scope="col" role="columnheader" className="columna-acciones"><span className="solo-lectores">Acciones</span></th> : null}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {cargando ? [0, 1, 2, 3, 4].map((i) => (
                <tr key={i} className="fila-esqueleto" aria-hidden="true">
                  {columnas.map((c) => <td key={c.titulo}><span className="esqueleto" /></td>)}
                  {acciones ? <td /> : null}
                </tr>
              )) : filas.map((f) => (
                <tr key={clave(f)} role="row">
                  <th scope="row" role="rowheader" className={primera.clase}>{primera.celda(f)}</th>
                  {resto.map((c) => <td key={c.titulo} role="cell" className={c.clase} data-etiqueta={c.titulo}><div className="celda-valor">{c.celda(f)}</div></td>)}
                  {acciones ? <td role="cell" className="celda-acciones"><div className="acciones-fila">{acciones(f)}</div></td> : null}
                </tr>
              ))}
            </tbody>
            {/* eslint-enable jsx-a11y/no-redundant-roles, jsx-a11y/no-interactive-element-to-noninteractive-role */}
          </table>
        </div>
      )}
    </div>
  );
}

interface PropsBoton {
  /**
   * Nombre accesible completo («Editar O-123ABC»). Debe empezar con el texto visible (WCAG 2.5.3,
   * etiqueta en el nombre): el resto se agrega solo para lectores de pantalla.
   */
  etiqueta: string;
  onClick: () => void;
  disabled?: boolean | undefined;
}

/**
 * Botón de acción de una fila con ícono y texto visible. El nombre accesible es el texto visible más
 * el registro («Editar» + « O-123ABC» solo para lectores), así coincide con lo que se ve (WCAG 2.5.3).
 */
export function BotonFila({ icono, texto, etiqueta, onClick, disabled, peligro = false }: PropsBoton & { icono: NombreIcono; texto: string; peligro?: boolean }) {
  const resto = etiqueta.startsWith(texto) ? etiqueta.slice(texto.length) : ` (${etiqueta})`;
  return (
    <button type="button" className={`boton pequeno${peligro ? ' peligro' : ''}`} onClick={onClick} disabled={disabled}>
      <Icono nombre={icono} /> {texto}{resto.trim() ? <span className="solo-lectores">{resto}</span> : null}
    </button>
  );
}

export function BotonEditar(p: PropsBoton) {
  return <BotonFila icono="lapiz" texto="Editar" {...p} />;
}

interface PropsEliminar extends Omit<PropsBoton, 'onClick'> {
  texto?: string;
  /** Texto mientras se elimina («Eliminando», «Quitando»); se le agregan los puntos suspensivos. */
  enCurso?: string;
  /**
   * Pide la confirmación y elimina. Recibe `marcar`: se llama al confirmar (antes de escribir) y desde
   * ahí, hasta que la promesa termina, el botón dice «Eliminando…», queda inactivo y su fila se atenúa
   * (en una conexión lenta la eliminación puede tardar segundos; sin esto parecía que no pasaba nada).
   */
  onClick: (marcar: () => void) => Promise<unknown>;
}

export function BotonEliminar({ texto = 'Eliminar', enCurso = 'Eliminando', etiqueta, onClick, disabled }: PropsEliminar) {
  const avisar = useAvisos();
  const [eliminando, setEliminando] = useState(false);
  const pulsar = async () => {
    const marcar = () => {
      setEliminando(true);
      const nombre = etiqueta.startsWith(texto) ? etiqueta.slice(texto.length).trim() : etiqueta;
      avisar(`${enCurso}${nombre ? ` «${nombre}»` : ''}…`, 'info');
    };
    try {
      await onClick(marcar);
    } finally {
      setEliminando(false);
    }
  };
  const resto = etiqueta.startsWith(texto) ? etiqueta.slice(texto.length) : ` (${etiqueta})`;
  // Un solo <button> en ambos estados (aria-disabled, no disabled): el foco no se pierde al marcar.
  return (
    <button type="button" className="boton pequeno peligro" disabled={disabled} aria-disabled={eliminando || undefined}
      aria-busy={eliminando || undefined} data-eliminando={eliminando ? '' : undefined}
      onClick={() => { if (!eliminando) void pulsar(); }}>
      <Icono nombre="papelera" /> {eliminando ? `${enCurso}…` : texto}{resto.trim() ? <span className="solo-lectores">{resto}</span> : null}
    </button>
  );
}
