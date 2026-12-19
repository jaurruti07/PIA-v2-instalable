'use client';
// Formulario de un tablero de Tu Gobierno en Números. La validación real está en validarTablero
// (@pia/datos/admin) y en firestore.rules; la fecha de actualización es automática.
import { useState, type FormEvent } from 'react';
import {
  CATALOGO_SUGERIDO_TABLEROS, ESTADOS_TABLERO, LIMITES_TABLERO, TIPOS_DEPENDENCIA_TABLERO, fechaActualizacionHoy,
  type EntradaTablero, type TableroAdmin
} from '@pia/datos/admin';
import { Campo, CampoSeleccion, CampoTexto, ErrorFormulario } from '@/components/Campo';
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

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onGuardar(v);
  };

  return (
    <form className="dialogo-cuerpo" onSubmit={enviar} noValidate>
      <h2 id={tituloId}>{registro ? `Editar tablero #${registro.id}` : 'Nuevo tablero'}</h2>
      <ErrorFormulario mensaje={error} />

      {registro ? null : (
        <fieldset className="grupo">
          <legend>Autocompletar con el catálogo institucional</legend>
          <p className="ayuda">Rellena el formulario con los datos conocidos de la institución; revíselos antes de guardar.</p>
          <div className="rejilla">
            <CampoSeleccion etiqueta="Institución del catálogo" value={sugerido} onChange={(e) => setSugerido(e.target.value)}>
              <option value="">Elija una institución…</option>
              {CATALOGO_SUGERIDO_TABLEROS.map((s) => <option key={s.siglas} value={s.siglas}>{s.nombre_institucion} ({s.siglas})</option>)}
            </CampoSeleccion>
            <div className="campo">
              <button type="button" className="boton secundario" onClick={autocompletar} disabled={!sugerido}>Autocompletar</button>
            </div>
          </div>
        </fieldset>
      )}

      <Campo etiqueta="Nombre de la institución" value={v.nombre_institucion} onChange={texto('nombre_institucion')} obligatorio
        error={campos.nombre_institucion} maxLength={L.nombre} placeholder="Ej. Ministerio de Finanzas Públicas" />
      <div className="rejilla">
        <Campo etiqueta="Siglas" value={v.siglas} onChange={texto('siglas')} error={campos.siglas} maxLength={L.siglas} placeholder="Ej. MINFIN" />
        <CampoSeleccion etiqueta="Tipo de institución" value={v.tipo_dependencia} onChange={texto('tipo_dependencia')} obligatorio error={campos.tipo_dependencia}>
          {TIPOS_DEPENDENCIA_TABLERO.map((s) => <option key={s} value={s}>{s}</option>)}
        </CampoSeleccion>
      </div>
      <Campo etiqueta="Dependencia (opcional)" value={v.dependencia} onChange={texto('dependencia')} error={campos.dependencia}
        maxLength={L.dependencia} ayuda="Unidad o dirección específica, si el tablero no es de toda la institución." />
      <Campo etiqueta="Enlace del tablero" type="url" value={v.link_tablero} onChange={texto('link_tablero')} obligatorio
        error={campos.link_tablero} maxLength={L.enlace} placeholder="https://…" />
      {v.link_tablero.trim() ? <p className="ayuda">Vista previa: <EnlaceDocumento url={v.link_tablero.trim()} texto="abrir tablero" /></p> : null}
      <CampoTexto etiqueta="Descripción" value={v.descripcion} onChange={texto('descripcion')} obligatorio error={campos.descripcion}
        maxLength={L.descripcion} rows={3} ayuda="Mínimo 10 caracteres." />
      <div className="rejilla">
        <CampoSeleccion etiqueta="Estado de disponibilidad" value={v.estado} onChange={texto('estado')} obligatorio error={campos.estado}>
          {estados.map((s) => <option key={s.valor} value={s.valor}>{s.texto}</option>)}
        </CampoSeleccion>
        <Campo etiqueta="Fecha de actualización (automática)" value={registro?.fecha_actualizacion || hoy} readOnly
          ayuda={`Al guardar se registrará ${hoy}.`} />
      </div>

      <div className="acciones">
        <button type="button" className="boton secundario" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="boton primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </form>
  );
}
