'use client';
// Formulario de alta/edición de un vehículo. La validación real está en @pia/datos (validarVehiculo),
// que corre en el servidor; aquí solo se muestran sus errores por campo.
//
// Forma de SAT (tipo + 0): bajo la placa se anuncia en qué se convertirá («Se guardará como O-948QXW.»).
// `M0-` puede ser moto (M) o moto oficial (MO): el formulario muestra las dos placas, sin opción
// marcada, y no envía nada hasta que el operador elige (regla del proyecto: nunca en silencio). Lo
// escrito se conserva en el campo; al guardar se envía la placa elegida.
// «Tipo de placa» se toma de la placa: si la placa trae tipo (o se eligió M/MO), la lista lo sigue, para
// que al editar un vehículo no quede el tipo anterior en contradicción con la placa nueva.
import { useId, useRef, useState } from 'react';
import { lecturaSat, normalizePlate } from '@pia/datos';
import { TIPOS_INSTITUCION, TIPOS_PLACA, mensajePlacaAmbigua, placaSatNormalizada, type EntradaVehiculo, type InstitucionAdmin, type VehiculoAdmin } from '@pia/datos/admin';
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
  const idEleccion = useId();
  const primeraOpcion = useRef<HTMLInputElement>(null);
  const [eleccion, setEleccion] = useState('');
  const [errorEleccion, setErrorEleccion] = useState('');
  const sat = lecturaSat(v.plate);
  const ambigua = sat && sat.placas.length > 1 ? sat : null;
  const elegida = ambigua?.placas.includes(eleccion) ? eleccion : '';
  const escrita = ambigua ? placaSatNormalizada(ambigua) : '';
  const destino = ambigua ? elegida : (sat?.placas[0] ?? '');

  /** Tipo con que se guardará la placa ('' si la placa no lo trae o aún hay que elegir M/MO). */
  const tipoDe = (placa: string, elegidaAhora: string): string => {
    const lectura = lecturaSat(placa);
    const canonica = lectura ? (lectura.placas.length > 1 ? elegidaAhora : (lectura.placas[0] ?? '')) : normalizePlate(placa);
    return canonica ? canonica.slice(0, canonica.indexOf('-')) : '';
  };
  const conTipo = (x: EntradaVehiculo, elegidaAhora: string): EntradaVehiculo => {
    const tipo = tipoDe(x.plate, elegidaAhora);
    return tipo && x.plateType && x.plateType !== tipo ? { ...x, plateType: tipo } : x;
  };
  const cambiarPlaca = (e: { target: { value: string } }) => {
    setV((x) => conTipo({ ...x, plate: e.target.value }, ''));
    setErrorEleccion('');
  };
  const elegir = (placa: string) => {
    setEleccion(placa);
    setV((x) => conTipo(x, placa));
    setErrorEleccion('');
  };
  const enviar = () => {
    if (!ambigua) return onGuardar(v);
    if (!elegida) {
      setErrorEleccion(mensajePlacaAmbigua(ambigua));
      primeraOpcion.current?.focus();
      return;
    }
    onGuardar(conTipo({ ...v, plate: elegida }, elegida));
  };

  return (
    <FormularioDialogo tituloId={tituloId} modulo="vehiculos" error={error} guardando={guardando} onEnviar={enviar} onCancelar={onCancelar}
      titulo={editando ? `Editar vehículo ${inicial.plate}` : 'Nuevo vehículo'}
      aviso="Registre los datos públicos del vehículo; en el sitio se consulta por placa exacta.">
      <SeccionFormulario icono="vehiculo" titulo="Identificación del vehículo" />
      <div className="rejilla-2">
        <Campo etiqueta="Placa" value={v.plate} onChange={cambiarPlaca} obligatorio error={campos.plate} maxLength={20} autoComplete="off"
          ayuda={<>
            Formato TIPO-123ABC. También acepta la forma de SAT (O0-123ABC, M0-123ABC) o 123ABC con el tipo elegido; con M0 se le pedirá elegir entre M y MO.
            {' '}<span role="status" data-prueba="destino-placa">
              {destino ? `Se guardará como ${destino}.` : ambigua ? `${ambigua.tipoSat} puede ser M o MO: elija abajo cuál es.` : ''}
            </span>
          </>} />
        <CampoSeleccion etiqueta="Tipo de placa" value={v.plateType} onChange={cambiar('plateType')} error={campos.plateType}
          ayuda="Se toma de la placa; si la placa no lo trae, se usa este.">
          <option value="">(según la placa)</option>
          {TIPOS_PLACA.map((t) => <option key={t.codigo} value={t.codigo}>{t.etiqueta}</option>)}
          {!tipoConocido && v.plateType ? <option value={v.plateType}>{v.plateType} (valor guardado)</option> : null}
        </CampoSeleccion>
      </div>
      {ambigua ? (
        <fieldset className="grupo" data-prueba="eleccion-m0">
          <legend>¿Qué placa es {escrita}?</legend>
          <p className="ayuda">SAT escribe M0 tanto para motocicleta (M) como para motocicleta oficial (MO). Elija la que corresponde al vehículo.</p>
          <div className="opciones-modulos">
            {ambigua.placas.map((placa, i) => (
              <label key={placa} className="casilla">
                <input type="radio" name={idEleccion} value={placa} checked={elegida === placa} onChange={() => elegir(placa)}
                  ref={i === 0 ? primeraOpcion : undefined} aria-describedby={errorEleccion ? `${idEleccion}-error` : undefined} />
                {placa} — {TIPOS_PLACA.find((t) => t.codigo === placa.slice(0, placa.indexOf('-')))?.etiqueta ?? placa}
              </label>
            ))}
          </div>
          {errorEleccion ? <p className="error-campo" id={`${idEleccion}-error`} role="alert">{errorEleccion}</p> : null}
        </fieldset>
      ) : null}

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
