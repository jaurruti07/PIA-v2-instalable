'use client';
// Estructura común de los formularios de alta y edición que se abren en un <Dialogo>: port del modal
// CRUD unificado del panel heredado (commit c5c9a61 de la CNC). Encabezado con título y subtítulo del
// módulo, cuerpo desplazable con aviso informativo, secciones con ícono y pie fijo con Cancelar/Guardar.
//
// Accesibilidad: el título es el nombre del <dialog> (tituloId). El botón «Cerrar ventana» va al final
// del DOM y el CSS lo dibuja arriba a la derecha, para que el foco inicial de showModal() siga en el
// primer campo; Esc y «Cancelar» hacen lo mismo. Los errores por campo los muestra <Campo>.
import { useEffect, useRef, type FormEvent, type ReactNode } from 'react';
import { ErrorFormulario } from './Campo';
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
      </div>
      <div className="dialogo-cuerpo" ref={cuerpo}>
        <ErrorFormulario mensaje={error} />
        {aviso ? <div className="nota-formulario"><Icono nombre="info" /><p>{aviso}</p></div> : null}
        {children}
      </div>
      <div className="dialogo-pie">
        <button type="button" className="boton secundario" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="boton primario" disabled={guardando}>{guardando ? 'Guardando…' : textoGuardar}</button>
      </div>
      <button type="button" className="dialogo-cerrar" onClick={onCancelar} aria-label="Cerrar ventana">
        <Icono nombre="cerrar" />
      </button>
    </form>
  );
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
