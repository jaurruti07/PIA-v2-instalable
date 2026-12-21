'use client';
// Estructura común de los formularios de alta y edición que se abren en un <Dialogo>: port del modal
// CRUD unificado del panel heredado (commit c5c9a61 de la CNC). Encabezado con título y subtítulo del
// módulo, cuerpo desplazable con aviso informativo, secciones con ícono y pie fijo con Cancelar/Guardar.
//
// Accesibilidad: el título es el nombre del <dialog> (tituloId). El botón «Cerrar ventana» va al final
// del DOM y el CSS lo dibuja arriba a la derecha, para que el foco inicial de showModal() siga en el
// primer campo; Esc y «Cancelar» hacen lo mismo. Los errores por campo los muestra <Campo>.
//
// Nunca se pierde trabajo: «Cancelar», «Cerrar ventana» y Esc pasan por la guardia de <Dialogo>
// (pregunta si hay cambios sin guardar) y, mientras `guardando`, el diálogo no se puede cerrar.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ErrorFormulario } from './Campo';
import { useDialogo, useOcupadoDialogo } from './Dialogo';
import { Icono, type NombreIcono } from './Icono';

/** Subtítulo del encabezado por módulo (mismos textos que el heredado). */
const SUBTITULOS_MODULO = {
  tableros: 'Módulo Tu Gobierno en Números · Tableros de Rendición de Cuentas',
  canales: 'Módulo Canales por la Integridad · Recepción de Denuncias y Probidad',
  directorio: 'Módulo Directorio de Acceso al Ejecutivo · Unidades de Información Pública',
  riesgo: 'Módulo Riesgo en la Mira · Vigilancia y Gestión de Riesgos',
  vehiculos: 'Módulo Transparencia Vehicular · Registro de Flota Oficial',
  vehiculos_instituciones: 'Módulo Transparencia Vehicular · Cumplimiento Institucional'
} as const;

type ModuloDialogo = keyof typeof SUBTITULOS_MODULO;

interface Props {
  tituloId: string;
  titulo: string;
  modulo: ModuloDialogo;
  /** Aviso informativo breve al inicio del cuerpo. */
  aviso?: ReactNode;
  error: string;
  guardando: boolean;
  textoGuardar?: string;
  onEnviar: () => void;
  onCancelar: () => void;
  children: ReactNode;
}

export function FormularioDialogo({
  tituloId, titulo, modulo, aviso, error, guardando, textoGuardar = 'Guardar', onEnviar, onCancelar, children
}: Props) {
  const cuerpo = useRef<HTMLDivElement>(null);
  const guardia = useDialogo();
  useOcupadoDialogo(guardando);
  const cerrar = guardia ? guardia.pedirCierre : onCancelar;

  // Con el cuerpo desplazado, un error general quedaría fuera de la vista: se vuelve al inicio.
  useEffect(() => {
    if (error) cuerpo.current?.scrollTo({ top: 0 });
  }, [error]);

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onEnviar();
  };

  return (
    <form className="formulario-dialogo" onSubmit={enviar} noValidate>
      <div className="dialogo-encabezado">
        <h2 id={tituloId}>{titulo}</h2>
        <p className="dialogo-subtitulo">{SUBTITULOS_MODULO[modulo]}</p>
        {guardia?.sinGuardar ? <p className="pastilla pastilla-ambar sin-guardar" data-prueba="sin-guardar">Sin guardar</p> : null}
      </div>
      <div className="dialogo-cuerpo" ref={cuerpo}>
        <ErrorFormulario mensaje={error} />
        {aviso ? <div className="nota-formulario"><Icono nombre="info" /><p>{aviso}</p></div> : null}
        {children}
      </div>
      <div className="dialogo-pie">
        <button type="button" className="boton secundario" onClick={cerrar} disabled={guardando}>Cancelar</button>
        <button type="submit" className="boton primario" disabled={guardando}>{guardando ? 'Guardando…' : textoGuardar}</button>
        <AvisoGuardandoLento guardando={guardando} />
      </div>
      <button type="button" className="dialogo-cerrar" onClick={cerrar} disabled={guardando} aria-label="Cerrar ventana">
        <Icono nombre="cerrar" />
      </button>
    </form>
  );
}

/**
 * Pie de los formularios en diálogo que no usan FormularioDialogo: «Cancelar» pasa por la guardia del
 * diálogo y el cierre queda bloqueado mientras se guarda.
 */
export function PieFormulario({ guardando, onCancelar, textoGuardar = 'Guardar' }: { guardando: boolean; onCancelar: () => void; textoGuardar?: string }) {
  const guardia = useDialogo();
  useOcupadoDialogo(guardando);
  return (
    <div className="dialogo-pie">
      <button type="button" className="boton secundario" onClick={guardia ? guardia.pedirCierre : onCancelar} disabled={guardando}>Cancelar</button>
      <button type="submit" className="boton primario" disabled={guardando}>{guardando ? 'Guardando…' : textoGuardar}</button>
      <AvisoGuardandoLento guardando={guardando} />
    </div>
  );
}

/** Segundos de guardado antes de avisar que sigue en curso (conexión lenta). */
const SEGUNDOS_LENTO = 4;

/**
 * Con conexión lenta, «Guardando…» solo no basta: pasados unos segundos se dice que sigue guardando y
 * que no cierre la ventana (role="status": lo anuncian los lectores de pantalla).
 */
function AvisoGuardandoLento({ guardando }: { guardando: boolean }) {
  const [lento, setLento] = useState(false);
  useEffect(() => {
    if (!guardando) return;
    const t = window.setTimeout(() => setLento(true), SEGUNDOS_LENTO * 1000);
    return () => { window.clearTimeout(t); setLento(false); };
  }, [guardando]);
  return <p className="guardando-lento" role="status">{guardando && lento ? 'Sigue guardando… no cierre la ventana.' : ''}</p>;
}

/** Encabezado de una sección del formulario, con ícono decorativo. */
export function SeccionFormulario({ icono, titulo }: { icono: NombreIcono; titulo: string }) {
  return (
    <h3 className="seccion-formulario">
      <Icono nombre={icono} />
      <span>{titulo}</span>
    </h3>
  );
}
