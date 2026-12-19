'use client';
// Formulario de un registro de Canales por la Integridad. El número de canales no se escribe: se
// calcula con las vías de contacto llenas (igual que el panel heredado al guardar).
import { useState, type FormEvent } from 'react';
import { SECTORES } from '@pia/datos';
import {
  HORARIO_CANALES_POR_DEFECTO, MODALIDADES_CANALES, contarCanalesRegistro, type EntradaCanal, type RegistroCanalAdmin
} from '@pia/datos/admin';
import { Campo, CampoSeleccion, ErrorFormulario } from '@/components/Campo';
import { EnlaceDocumento } from '@/components/EnlaceDocumento';

function entradaCanal(r: RegistroCanalAdmin | null): Required<EntradaCanal> {
  return {
    institucion: r?.institucion ?? '',
    tipo: r?.tipo ?? 'Ministerios',
    correo: r?.correo ?? '',
    telefono: r?.telefono ?? '',
    formulario: r?.formulario ?? '',
    tipocom: r ? r.tipocom : 'Verbal y escrita',
    otro: r?.otro ?? '',
    direccion: r?.direccion ?? '',
    ubicacion: r?.ubicacion ?? '',
    horario: r ? r.horario : HORARIO_CANALES_POR_DEFECTO,
    // Como el heredado: un registro nuevo empieza con protocolo marcado.
    protocolo: r ? r['Protocolo de actuación'] : true
  };
}

interface Props {
  tituloId: string;
  registro: RegistroCanalAdmin | null;
  error: string;
  campos: Record<string, string>;
  guardando: boolean;
  onGuardar: (e: EntradaCanal) => void;
  onCancelar: () => void;
}

export function FormularioCanal({ tituloId, registro, error, campos, guardando, onGuardar, onCancelar }: Props) {
  const [v, setV] = useState(() => entradaCanal(registro));
  const texto = (campo: keyof EntradaCanal) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [campo]: e.target.value }));
  const calculado = contarCanalesRegistro(v);
  // Valores guardados que no están en la lista del formulario (p. ej. «verbal y escrita» o vacío) se conservan.
  const modalidades = MODALIDADES_CANALES.includes(v.tipocom) ? MODALIDADES_CANALES : [v.tipocom, ...MODALIDADES_CANALES];

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onGuardar(v);
  };

  return (
    <form className="dialogo-cuerpo" onSubmit={enviar} noValidate>
      <h2 id={tituloId}>{registro ? `Editar registro #${registro.id}` : 'Nuevo registro de canales'}</h2>
      <ErrorFormulario mensaje={error} />

      <h3>Identificación institucional</h3>
      <Campo etiqueta="Nombre oficial de la institución" value={v.institucion} onChange={texto('institucion')} obligatorio
        error={campos.institucion} maxLength={300} placeholder="Ej. Ministerio de Finanzas Públicas - MINFIN"
        ayuda="Nombre oficial completo; puede incluir las siglas al final." />
      <div className="rejilla">
        <CampoSeleccion etiqueta="Tipo de entidad / clasificación" value={v.tipo} onChange={texto('tipo')} obligatorio error={campos.tipo}>
          {SECTORES.map((s) => <option key={s} value={s}>{s}</option>)}
        </CampoSeleccion>
        <Campo etiqueta="Canales habilitados (calculado)" value={String(calculado)} readOnly
          ayuda="Se cuentan teléfono, correo, formulario, atención presencial y otros canales." />
      </div>

      <h3>Canales de denuncia</h3>
      <div className="rejilla">
        <Campo etiqueta="Correo electrónico de denuncias" type="text" inputMode="email" value={v.correo} onChange={texto('correo')} error={campos.correo}
          maxLength={300} placeholder="Ej. alerta.probidad@maga.gob.gt" />
        <Campo etiqueta="Teléfono / PBX" value={v.telefono} onChange={texto('telefono')} error={campos.telefono} maxLength={200}
          placeholder="Ej. 2354-4125 Ext. 104 o PBX 1514" />
      </div>
      <Campo etiqueta="Formulario web de denuncias" type="url" value={v.formulario} onChange={texto('formulario')} error={campos.formulario}
        maxLength={700} placeholder="https://…" ayuda="Una sola dirección http:// o https://, o «No disponible»." />
      {v.formulario.trim() ? <p className="ayuda">Vista previa: <EnlaceDocumento url={v.formulario.trim()} texto="abrir formulario" /></p> : null}
      <div className="rejilla">
        <CampoSeleccion etiqueta="Modalidad de recepción" value={v.tipocom} onChange={texto('tipocom')} error={campos.tipocom}>
          {modalidades.map((m) => <option key={m} value={m}>{m || '(sin especificar)'}</option>)}
        </CampoSeleccion>
        <Campo etiqueta="Otros canales" value={v.otro} onChange={texto('otro')} error={campos.otro} maxLength={600}
          placeholder="Ej. Buzón físico institucional, app móvil" />
      </div>
      <label className="casilla">
        <input type="checkbox" checked={v.protocolo} onChange={(e) => setV((x) => ({ ...x, protocolo: e.target.checked }))} />
        <span>Cuenta con protocolo de actuación para denuncias</span>
      </label>

      <h3>Atención presencial</h3>
      <Campo etiqueta="Dirección" value={v.direccion} onChange={texto('direccion')} error={campos.direccion} maxLength={600}
        placeholder="Ej. 7a Avenida 12-90, Zona 13, Ciudad de Guatemala" />
      <div className="rejilla">
        <Campo etiqueta="Ubicación" value={v.ubicacion} onChange={texto('ubicacion')} error={campos.ubicacion} maxLength={600}
          placeholder="Ej. Ciudad de Guatemala, Guatemala" />
        <Campo etiqueta="Horario de atención" value={v.horario} onChange={texto('horario')} error={campos.horario} maxLength={300} />
      </div>

      <div className="acciones">
        <button type="button" className="boton secundario" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="boton primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </form>
  );
}
