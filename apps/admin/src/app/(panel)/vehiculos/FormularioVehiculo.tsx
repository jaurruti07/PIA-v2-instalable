'use client';
// Formulario de alta/edición de un vehículo. La validación real está en @pia/datos (validarVehiculo)
// y en firestore.rules; aquí solo se muestran sus errores por campo.
import { useId, useState } from 'react';
import { TIPOS_INSTITUCION, TIPOS_PLACA, type EntradaVehiculo, type InstitucionAdmin, type VehiculoAdmin } from '@pia/datos/admin';
import { Campo, CampoSeleccion } from '@/components/Campo';
import { FormularioDialogo, SeccionFormulario } from '@/components/FormularioDialogo';

export function entradaDe(v: VehiculoAdmin | null): EntradaVehiculo {
  return {
    plate: v?.plate ?? '', plateType: v?.plateType ?? '', department: v?.department ?? '', tipoInst: v?.tipoInst ?? '',
    brand: v?.brand ?? '', model: v?.model ?? '', color: v?.color ?? '', year: v && v.year > 0 ? String(v.year) : '',
    authorizedUse: v?.authorizedUse ?? '', vehicleType: v?.vehicleType ?? '', unidadEjecutora: v?.unidadEjecutora ?? ''
  };
}

interface Props {
  tituloId: string;
  inicial: EntradaVehiculo;
  editando: boolean;
  instituciones: readonly InstitucionAdmin[];
  error: string;
  campos: Record<string, string>;
  guardando: boolean;
  onGuardar: (e: EntradaVehiculo) => void;
  onCancelar: () => void;
}

export function FormularioVehiculo({ tituloId, inicial, editando, instituciones, error, campos, guardando, onGuardar, onCancelar }: Props) {
  const [v, setV] = useState<EntradaVehiculo>(inicial);
  const listaId = useId();
  const cambiar = (campo: keyof EntradaVehiculo) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [campo]: e.target.value }));
  const tipoConocido = TIPOS_PLACA.some((t) => t.codigo === v.plateType);

  return (
    <FormularioDialogo tituloId={tituloId} modulo="vehiculos" error={error} guardando={guardando} onEnviar={() => onGuardar(v)} onCancelar={onCancelar}
      titulo={editando ? `Editar vehículo ${inicial.plate}` : 'Nuevo vehículo'}
      aviso="Registre los datos públicos del vehículo; en el sitio se consulta por placa exacta.">
      <SeccionFormulario icono="vehiculo" titulo="Identificación del vehículo" />
      <div className="rejilla-2">
        <Campo etiqueta="Placa" value={v.plate} onChange={cambiar('plate')} obligatorio error={campos.plate} maxLength={20} autoComplete="off"
          ayuda="Formato TIPO-123ABC (también acepta O0-123ABC de SAT o 123ABC con el tipo elegido)." />
        <CampoSeleccion etiqueta="Tipo de placa" value={v.plateType} onChange={cambiar('plateType')} error={campos.plateType}
          ayuda="Se toma de la placa; si la placa no lo trae, se usa este.">
          <option value="">(según la placa)</option>
          {TIPOS_PLACA.map((t) => <option key={t.codigo} value={t.codigo}>{t.etiqueta}</option>)}
          {!tipoConocido && v.plateType ? <option value={v.plateType}>{v.plateType} (valor guardado)</option> : null}
        </CampoSeleccion>
      </div>

      <SeccionFormulario icono="edificio" titulo="Institución responsable" />
      <div className="rejilla-2">
        <Campo etiqueta="Institución" value={v.department} onChange={cambiar('department')} obligatorio error={campos.department} maxLength={300}
          list={listaId} autoComplete="off" ayuda="Si coincide con una institución del catálogo, el vehículo se vincula a ella." />
        <CampoSeleccion etiqueta="Tipo de institución" value={v.tipoInst} onChange={cambiar('tipoInst')} error={campos.tipoInst}>
          <option value="">(sin indicar)</option>
          {TIPOS_INSTITUCION.map((t) => <option key={t} value={t}>{t}</option>)}
          {v.tipoInst && !(TIPOS_INSTITUCION as readonly string[]).includes(v.tipoInst) ? <option value={v.tipoInst}>{v.tipoInst}</option> : null}
        </CampoSeleccion>
      </div>
      <datalist id={listaId}>
        {instituciones.map((i) => <option key={i.docId} value={i.nombre} />)}
      </datalist>
      <Campo etiqueta="Unidad ejecutora" value={v.unidadEjecutora} onChange={cambiar('unidadEjecutora')} error={campos.unidadEjecutora} maxLength={300} />

      <SeccionFormulario icono="documento" titulo="Características del vehículo" />
      <div className="rejilla-2">
        <Campo etiqueta="Marca" value={v.brand} onChange={cambiar('brand')} error={campos.brand} maxLength={120} />
        <Campo etiqueta="Línea" value={v.model} onChange={cambiar('model')} error={campos.model} maxLength={120} />
      </div>
      <div className="rejilla-2">
        <Campo etiqueta="Color" value={v.color} onChange={cambiar('color')} error={campos.color} maxLength={80} />
        <Campo etiqueta="Modelo (año)" value={String(v.year ?? '')} onChange={cambiar('year')} error={campos.year} inputMode="numeric" maxLength={4}
          ayuda="Déjelo vacío si no se conoce." />
      </div>
      <div className="rejilla-2">
        <Campo etiqueta="Tipo de vehículo" value={v.vehicleType} onChange={cambiar('vehicleType')} error={campos.vehicleType} maxLength={120} />
        <Campo etiqueta="Uso autorizado" value={v.authorizedUse} onChange={cambiar('authorizedUse')} error={campos.authorizedUse} maxLength={120} />
      </div>
    </FormularioDialogo>
  );
}
