'use client';
// Formulario de un tablero de Tu Gobierno en Números. La validación real está en validarTablero
// (@pia/datos/admin), que corre en el servidor; la fecha de actualización es automática.
import { useState } from 'react';
import {
  CATALOGO_SUGERIDO_TABLEROS, ESTADOS_TABLERO, LIMITES_TABLERO, TIPOS_DEPENDENCIA_TABLERO, fechaActualizacionHoy,
  type EntradaTablero, type TableroAdmin
} from '@pia/datos/admin';
import { Campo, CampoSeleccion, CampoTexto } from '@/components/Campo';
import { FormularioDialogo, SeccionFormulario } from '@/components/FormularioDialogo';
import { Icono } from '@/components/Icono';
import { EnlaceDocumento } from '@/components/EnlaceDocumento';

function entradaTablero(r: TableroAdmin | null): EntradaTablero {
  return {
    nombre_institucion: r?.nombre_institucion ?? '',
    siglas: r?.siglas ?? '',
    tipo_dependencia: r?.tipo_dependencia ?? 'Ministerios',
    dependencia: r?.dependencia ?? '',
    link_tablero: r?.link_tablero ?? '',
    descripcion: r?.descripcion ?? '',
    estado: r?.estado ?? 'Disponible'
  };
}

interface Props {
  tituloId: string;
  registro: TableroAdmin | null;
  error: string;
  campos: Record<string, string>;
  guardando: boolean;
  onGuardar: (e: EntradaTablero) => void;
  onCancelar: () => void;
}

export function FormularioTablero({ tituloId, registro, error, campos, guardando, onGuardar, onCancelar }: Props) {
  const [v, setV] = useState(() => entradaTablero(registro));
  const [sugerido, setSugerido] = useState('');
  const hoy = fechaActualizacionHoy();
  const L = LIMITES_TABLERO;
  const texto = (campo: keyof EntradaTablero) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [campo]: e.target.value }));
  // Un estado guardado que no está en la lista (datos antiguos) se conserva como opción.
  const estados = ESTADOS_TABLERO.some((s) => s.valor === v.estado) || !v.estado
    ? ESTADOS_TABLERO
    : [...ESTADOS_TABLERO, { valor: v.estado, texto: `${v.estado} (valor actual)` }];

  const autocompletar = () => {
    const s = CATALOGO_SUGERIDO_TABLEROS.find((x) => x.siglas === sugerido);
    if (s) setV((x) => ({ ...x, ...s }));
  };

  return (
    <FormularioDialogo tituloId={tituloId} modulo="tableros" error={error} guardando={guardando} onEnviar={() => onGuardar(v)} onCancelar={onCancelar}
      titulo={registro ? `Editar tablero: ${registro.nombre_institucion}` : 'Nuevo tablero'}
      aviso="Registre tableros institucionales o de unidades ejecutoras; la fecha se actualiza automáticamente al guardar.">
      {registro ? null : (
        <fieldset className="grupo tarjeta-autocompletar">
          <legend><Icono nombre="varita" /><span>Autocompletar con el catálogo institucional</span></legend>
          <div className="fila-autocompletar">
            <CampoSeleccion etiqueta="Institución del catálogo" value={sugerido} onChange={(e) => setSugerido(e.target.value)}>
              <option value="">Elija una institución…</option>
              {CATALOGO_SUGERIDO_TABLEROS.map((s) => <option key={s.siglas} value={s.siglas}>{s.nombre_institucion} ({s.siglas})</option>)}
            </CampoSeleccion>
            <button type="button" className="boton primario" onClick={autocompletar} disabled={!sugerido}>Autocompletar</button>
          </div>
          <p className="ayuda">Rellena el formulario con los datos conocidos de la institución; revíselos antes de guardar.</p>
        </fieldset>
      )}

      <SeccionFormulario icono="edificio" titulo="Datos de la institución" />
      <div className="rejilla-2-1">
        <Campo etiqueta="Nombre de la institución" value={v.nombre_institucion} onChange={texto('nombre_institucion')} obligatorio
          error={campos.nombre_institucion} maxLength={L.nombre} placeholder="Ej. Ministerio de Finanzas Públicas" />
        <Campo etiqueta="Siglas" value={v.siglas} onChange={texto('siglas')} error={campos.siglas} maxLength={L.siglas} placeholder="Ej. MINFIN" />
      </div>
      <div className="rejilla-2">
        <CampoSeleccion etiqueta="Tipo de institución" value={v.tipo_dependencia} onChange={texto('tipo_dependencia')} obligatorio error={campos.tipo_dependencia}>
          {TIPOS_DEPENDENCIA_TABLERO.map((s) => <option key={s} value={s}>{s}</option>)}
        </CampoSeleccion>
        <Campo etiqueta="Dependencia (opcional)" value={v.dependencia} onChange={texto('dependencia')} error={campos.dependencia}
          maxLength={L.dependencia} ayuda="Unidad o dirección específica, si el tablero no es de toda la institución." />
      </div>

      <SeccionFormulario icono="enlace" titulo="Enlace del tablero y descripción informativa" />
      <Campo etiqueta="Enlace del tablero" type="url" value={v.link_tablero} onChange={texto('link_tablero')} obligatorio
        error={campos.link_tablero} maxLength={L.enlace} placeholder="https://…" ayuda="Debe iniciar con https:// o http://." />
      {v.link_tablero.trim() ? <p className="ayuda">Vista previa: <EnlaceDocumento url={v.link_tablero.trim()} texto="abrir tablero" /></p> : null}
      <CampoTexto etiqueta="Descripción" value={v.descripcion} onChange={texto('descripcion')} obligatorio error={campos.descripcion}
        maxLength={L.descripcion} rows={3} ayuda="Mínimo 10 caracteres. Explique a la ciudadanía qué información verá en el tablero." />
      <div className="rejilla-2">
        <CampoSeleccion etiqueta="Estado de disponibilidad" value={v.estado} onChange={texto('estado')} obligatorio error={campos.estado}>
          {estados.map((s) => <option key={s.valor} value={s.valor}>{s.texto}</option>)}
        </CampoSeleccion>
        <Campo etiqueta="Fecha de actualización (automática)" value={registro?.fecha_actualizacion || hoy} readOnly
          ayuda={`Al guardar se registrará ${hoy}.`} />
      </div>
    </FormularioDialogo>
  );
}
