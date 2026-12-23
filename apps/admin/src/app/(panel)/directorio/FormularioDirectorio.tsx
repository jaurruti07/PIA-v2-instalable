'use client';
// Formulario de un registro del Directorio de Acceso: datos de la Unidad de Información Pública y
// hasta 5 enlaces de solicitud en línea y 5 de información pública de oficio. La validación real
// está en validarDirectorio (@pia/datos/admin), que corre en el servidor.
import { useState } from 'react';
import { SECTORES } from '@pia/datos';
import {
  LARGOS_DIRECTORIO, MAX_ENLACES_DIRECTORIO, fechaActualizacionDirectorio, type EntradaDirectorio, type RegistroDirectorioAdmin
} from '@pia/datos/admin';
import { Campo, CampoSeleccion } from '@/components/Campo';
import { FormularioDialogo, SeccionFormulario } from '@/components/FormularioDialogo';
import { EnlaceDocumento } from '@/components/EnlaceDocumento';
import { DIRECTORIO_HORARIO_LISTA, DIRECTORIO_NO_DISPONIBLE } from '@/lib/textosPublicosVacios';

/** Horario que el formulario heredado proponía para un registro nuevo. */
// Solo como ejemplo (placeholder): un valor real prellenado se publicaría sin que nadie lo confirme.
const HORARIO_EJEMPLO = 'Ejemplo: Lunes a viernes de 08:00 a 16:00 hrs.';

type Tipo = 'enlaces_solicitud' | 'enlaces_oficio';

function casillas(lista: readonly string[]): string[] {
  return Array.from({ length: MAX_ENLACES_DIRECTORIO }, (_, i) => lista[i] ?? '');
}

function entradaDirectorio(r: RegistroDirectorioAdmin | null): EntradaDirectorio & { enlaces_solicitud: string[]; enlaces_oficio: string[] } {
  return {
    nombre_institucion: r?.nombre_institucion ?? '',
    siglas: r?.siglas ?? '',
    sector: r?.sector ?? 'Ministerios',
    correo: r?.correo ?? '',
    telefono: r?.telefono ?? '',
    direccion: r?.direccion ?? '',
    horario_atencion: r ? r.horario_atencion : '',
    sitio_web: r?.sitio_web ?? '',
    solicitud_en_linea: r?.solicitud_en_linea ?? false,
    informacion_publica_oficio: r?.informacion_publica_oficio ?? false,
    enlaces_solicitud: casillas(r?.enlaces_solicitud ?? []),
    enlaces_oficio: casillas(r?.enlaces_oficio ?? [])
  };
}

interface Props {
  tituloId: string;
  registro: RegistroDirectorioAdmin | null;
  error: string;
  campos: Record<string, string>;
  guardando: boolean;
  onGuardar: (e: EntradaDirectorio) => void;
  onCancelar: () => void;
}

export function FormularioDirectorio({ tituloId, registro, error, campos, guardando, onGuardar, onCancelar }: Props) {
  const [v, setV] = useState(() => entradaDirectorio(registro));
  const hoy = fechaActualizacionDirectorio();
  const texto = (campo: keyof EntradaDirectorio) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [campo]: e.target.value }));
  const enlace = (tipo: Tipo, i: number, valor: string) => setV((x) => ({ ...x, [tipo]: x[tipo].map((u, j) => (j === i ? valor : u)) }));

  const enviar = () => {
    const solicitud = v.enlaces_solicitud.filter((u) => u.trim());
    const oficio = v.enlaces_oficio.filter((u) => u.trim());
    // Lo que se ve es lo que se guarda: con enlaces, la casilla va marcada (está fija en pantalla).
    onGuardar({
      ...v, enlaces_solicitud: solicitud, enlaces_oficio: oficio,
      solicitud_en_linea: v.solicitud_en_linea === true || solicitud.length > 0,
      informacion_publica_oficio: v.informacion_publica_oficio === true || oficio.length > 0
    });
  };

  const grupoEnlaces = (tipo: Tipo, casilla: 'solicitud_en_linea' | 'informacion_publica_oficio', titulo: string, pregunta: string) => {
    // El índice del error es el de la lista sin vacíos que se envió: se traduce a la casilla visible.
    const llenas = v[tipo].map((u, i) => (u.trim() ? i : -1)).filter((i) => i >= 0);
    const errorDe = (i: number) => campos[`${tipo}_${llenas.indexOf(i)}`];
    // Con enlaces, la casilla va marcada y no se puede desmarcar (se guarda marcada): se dice por qué.
    const conEnlaces = llenas.length > 0;
    const marcada = conEnlaces || v[casilla] === true;
    const motivo = conEnlaces
      ? 'Marcada porque hay enlaces. Para desmarcarla, borre los enlaces.'
      : marcada
        ? ((v.sitio_web ?? '').trim()
          ? 'Sin enlaces, el sitio público usará el «Sitio web institucional» como enlace.'
          : 'Agregue un enlace o el «Sitio web institucional», o desmarque la casilla: sin ninguno no se puede guardar marcada.')
        : '';
    const describe = [campos[casilla] ? `${tipo}-casilla-error` : '', motivo ? `${tipo}-casilla-motivo` : ''].filter(Boolean).join(' ') || undefined;
    return (
      <fieldset className="grupo tarjeta-casillas">
        <legend>{titulo}</legend>
        <label className="casilla">
          <input type="checkbox" checked={marcada} disabled={conEnlaces} onChange={(e) => setV((x) => ({ ...x, [casilla]: e.target.checked }))}
            aria-invalid={campos[casilla] ? true : undefined} aria-describedby={describe} />
          <span>{pregunta}</span>
        </label>
        {campos[casilla] ? <p className="error-campo" id={`${tipo}-casilla-error`}>{campos[casilla]}</p> : null}
        {motivo ? <p className="ayuda" id={`${tipo}-casilla-motivo`}>{motivo}</p> : null}
        <p className="ayuda">Hasta {MAX_ENLACES_DIRECTORIO} enlaces directos (http:// o https://).</p>
        {campos[tipo] ? <p className="error-campo">{campos[tipo]}</p> : null}
        <div className="rejilla-enlaces">
          {v[tipo].map((u, i) => (
            <div key={i}>
              <Campo etiqueta={`Enlace ${i + 1}`} type="url" value={u} onChange={(e) => enlace(tipo, i, e.target.value)} maxLength={800}
                placeholder="https://…" error={u.trim() ? errorDe(i) : undefined} />
              {u.trim() ? <p className="ayuda">Vista previa: <EnlaceDocumento url={u.trim()} texto={`abrir enlace ${i + 1}`} /></p> : null}
            </div>
          ))}
        </div>
      </fieldset>
    );
  };

  return (
    <FormularioDialogo tituloId={tituloId} modulo="directorio" error={error} guardando={guardando} onEnviar={enviar} onCancelar={onCancelar}
      titulo={registro ? `Editar: ${registro.nombre_institucion || `registro N.º ${registro.id}`}` : 'Nuevo registro del directorio'}
      aviso="Actualice los datos de contacto de la UIP y los enlaces directos; la fecha se actualiza automáticamente al guardar.">
      <SeccionFormulario icono="edificio" titulo="Datos generales de la institución" />
      <div className="rejilla-2-1">
        <Campo etiqueta="Nombre de la institución" value={v.nombre_institucion} onChange={texto('nombre_institucion')} obligatorio
          error={campos.nombre_institucion} maxLength={300} placeholder="Ej. Ministerio de Finanzas Públicas" />
        <Campo etiqueta="Siglas" value={v.siglas} onChange={texto('siglas')} obligatorio error={campos.siglas} maxLength={100} placeholder="Ej. MINFIN" />
      </div>
      <div className="rejilla-2">
        <CampoSeleccion etiqueta="Tipo de dependencia" value={v.sector} onChange={texto('sector')} obligatorio error={campos.sector}>
          {SECTORES.map((s) => <option key={s} value={s}>{s}</option>)}
        </CampoSeleccion>
        <Campo etiqueta="Sitio web institucional" type="url" value={v.sitio_web} onChange={texto('sitio_web')} error={campos.sitio_web}
          maxLength={600} placeholder="https://www.institucion.gob.gt" />
      </div>
      <div className="rejilla-2">
        <Campo etiqueta="Correo electrónico (UIP)" type="text" inputMode="email" value={v.correo} onChange={texto('correo')} error={campos.correo}
          maxLength={300} placeholder="Ej. uip@minfin.gob.gt" ayuda="Varios correos se separan con coma." />
        <Campo etiqueta="Teléfono" value={v.telefono} onChange={texto('telefono')} error={campos.telefono} maxLength={200} placeholder="Ej. 2374-3000 ext. 100" />
      </div>
      <Campo etiqueta="Dirección física" value={v.direccion} onChange={texto('direccion')} error={campos.direccion} maxLength={LARGOS_DIRECTORIO.direccion}
        placeholder="Ej. 8a Avenida 20-87 Zona 1, Ciudad de Guatemala" />
      <div className="rejilla-2">
        <Campo etiqueta="Horario de atención" value={v.horario_atencion} onChange={texto('horario_atencion')} error={campos.horario_atencion} maxLength={LARGOS_DIRECTORIO.horario_atencion}
          placeholder={HORARIO_EJEMPLO} ayuda={`Escriba el horario de la institución. Si lo deja vacío, la página pública muestra «${DIRECTORIO_HORARIO_LISTA}» en la lista, «${DIRECTORIO_NO_DISPONIBLE}» en la ficha y un guion «—» en la vista de tarjetas.`} />
        <Campo etiqueta="Fecha de actualización (automática)" value={registro?.ultima_actualizacion || hoy} readOnly
          ayuda={`Al guardar se registrará ${hoy}.`} />
      </div>

      <SeccionFormulario icono="enlace" titulo="Acceso a la información pública" />
      {grupoEnlaces('enlaces_solicitud', 'solicitud_en_linea', 'Solicitud de información en línea', '¿Posee solicitud de información en línea?')}
      {grupoEnlaces('enlaces_oficio', 'informacion_publica_oficio', 'Información pública de oficio', '¿Posee información pública de oficio?')}
    </FormularioDialogo>
  );
}
