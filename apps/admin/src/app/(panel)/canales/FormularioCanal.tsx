'use client';
// Formulario de un registro de Canales por la Integridad. El número de canales no se escribe: se
// calcula con las vías de contacto llenas (igual que el panel heredado al guardar).
import { useId, useState } from 'react';
import { SECTORES } from '@pia/datos';
import {
  HORARIO_CANALES_POR_DEFECTO, LARGOS_CANAL, MODALIDADES_CANALES, contarCanalesRegistro, type EntradaCanal, type RegistroCanalAdmin
} from '@pia/datos/admin';
import { Campo, CampoSeleccion } from '@/components/Campo';
import { FormularioDialogo, SeccionFormulario } from '@/components/FormularioDialogo';
import { EnlaceDocumento } from '@/components/EnlaceDocumento';
import { CANALES_NO_DISPONIBLE } from '@/lib/textosPublicosVacios';

function entradaCanal(r: RegistroCanalAdmin | null): Required<EntradaCanal> {
  return {
    institucion: r?.institucion ?? '',
    tipo: r?.tipo ?? 'Ministerios',
    correo: r?.correo ?? '',
    telefono: r?.telefono ?? '',
    formulario: r?.formulario ?? '',
    // Un registro nuevo no afirma nada que la institución no haya dicho: modalidad, horario y
    // protocolo empiezan vacíos (el heredado proponía «Verbal y escrita», un horario y protocolo sí).
    tipocom: r ? r.tipocom : '',
    otro: r?.otro ?? '',
    direccion: r?.direccion ?? '',
    ubicacion: r?.ubicacion ?? '',
    horario: r ? r.horario : '',
    protocolo: r ? r['Protocolo de actuación'] : false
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
  // «(sin especificar)» (vacío) siempre está, también al editar un registro que ya tiene modalidad: sin
  // esa opción no había forma de quitarla. Un valor guardado fuera de la lista se conserva como opción.
  const modalidades = ['', ...MODALIDADES_CANALES, ...(v.tipocom && !MODALIDADES_CANALES.includes(v.tipocom) ? [v.tipocom] : [])];

  const protocoloAyudaId = useId();

  return (
    <FormularioDialogo tituloId={tituloId} modulo="canales" error={error} guardando={guardando} onEnviar={() => onGuardar(v)} onCancelar={onCancelar}
      titulo={registro ? `Editar: ${registro.institucion || `registro N.º ${registro.id}`}` : 'Nuevo registro de canales'}
      aviso="Registre los canales oficiales de denuncia y probidad de cada institución del Ejecutivo.">
      <SeccionFormulario icono="edificio" titulo="Identificación institucional" />
      <div className="rejilla-2-1">
        <Campo etiqueta="Nombre oficial de la institución" value={v.institucion} onChange={texto('institucion')} obligatorio
          error={campos.institucion} maxLength={300} placeholder="Ej. Ministerio de Finanzas Públicas - MINFIN"
          ayuda="Nombre oficial completo; puede incluir las siglas al final." />
        <Campo etiqueta="Canales habilitados (calculado)" value={String(calculado)} readOnly
          ayuda="Se cuentan teléfono, correo, formulario, atención presencial y otros canales." />
      </div>
      <div className="rejilla-2">
        <CampoSeleccion etiqueta="Tipo de entidad / clasificación" value={v.tipo} onChange={texto('tipo')} obligatorio error={campos.tipo}>
          {SECTORES.map((s) => <option key={s} value={s}>{s}</option>)}
        </CampoSeleccion>
        <CampoSeleccion etiqueta="Modalidad de recepción" value={v.tipocom} onChange={texto('tipocom')} error={campos.tipocom}>
          {modalidades.map((m) => <option key={m} value={m}>{m || '(sin especificar)'}</option>)}
        </CampoSeleccion>
      </div>

      <SeccionFormulario icono="auriculares" titulo="Canales directos de denuncia y probidad" />
      <div className="rejilla-2">
        <Campo etiqueta="Correo electrónico de denuncias" type="text" inputMode="email" value={v.correo} onChange={texto('correo')} error={campos.correo}
          maxLength={300} placeholder="Ej. alerta.probidad@maga.gob.gt" ayuda="Se recomienda un correo oficial con dominio @gob.gt." />
        <Campo etiqueta="Teléfono / PBX" value={v.telefono} onChange={texto('telefono')} error={campos.telefono} maxLength={200}
          placeholder="Ej. 2354-4125 Ext. 104 o PBX 1514" />
      </div>
      <Campo etiqueta="Formulario web de denuncias" type="url" value={v.formulario} onChange={texto('formulario')} error={campos.formulario}
        maxLength={700} placeholder="https://…" ayuda="Una sola dirección http:// o https://, o «No disponible»." />
      {v.formulario.trim() ? <p className="ayuda">Vista previa: <EnlaceDocumento url={v.formulario.trim()} texto="abrir formulario" /></p> : null}
      <Campo etiqueta="Otros canales" value={v.otro} onChange={texto('otro')} error={campos.otro} maxLength={LARGOS_CANAL.otro}
        placeholder="Ej. Buzón físico institucional, app móvil" />
      <div className="tarjeta-casillas">
        <label className="casilla">
          <input type="checkbox" checked={v.protocolo} onChange={(e) => setV((x) => ({ ...x, protocolo: e.target.checked }))}
            aria-describedby={protocoloAyudaId} />
          <span>Cuenta con protocolo de actuación para denuncias</span>
        </label>
        <p className="ayuda casilla-ayuda" id={protocoloAyudaId}>
          Procedimiento formal aprobado para tramitar e investigar alertas de corrupción e infracciones administrativas.
        </p>
      </div>

      <SeccionFormulario icono="ubicacion" titulo="Sede física y atención presencial" />
      <Campo etiqueta="Dirección" value={v.direccion} onChange={texto('direccion')} error={campos.direccion} maxLength={LARGOS_CANAL.direccion}
        placeholder="Ej. 7a Avenida 12-90, Zona 13, Ciudad de Guatemala" />
      <div className="rejilla-2">
        <Campo etiqueta="Ubicación" value={v.ubicacion} onChange={texto('ubicacion')} error={campos.ubicacion} maxLength={LARGOS_CANAL.ubicacion}
          placeholder="Ej. Ciudad de Guatemala, Guatemala" />
        <Campo etiqueta="Horario de atención" value={v.horario} onChange={texto('horario')} error={campos.horario} maxLength={LARGOS_CANAL.horario}
          placeholder={`Ejemplo: ${HORARIO_CANALES_POR_DEFECTO}`} ayuda={`Si lo deja vacío, la página pública muestra «${CANALES_NO_DISPONIBLE}».`} />
      </div>
    </FormularioDialogo>
  );
}
