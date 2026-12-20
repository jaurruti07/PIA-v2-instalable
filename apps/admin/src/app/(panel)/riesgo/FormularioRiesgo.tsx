'use client';
// Formularios de Riesgo en la Mira: una institución evaluada en un ciclo y un ciclo (año) nuevo.
// La validación real está en validarInstitucionRiesgo / validarAnioRiesgo (@pia/datos/admin) y en
// firestore.rules; la fecha de actualización es automática.
import { useState } from 'react';
import {
  ESTADOS_RECOLECCION, ESTADOS_RIESGO, NIVELES_RIESGO, SECTORES_RIESGO, VERIFICACIONES_CGC, fechaActualizacionHoy,
  type EntradaInstitucionRiesgo, type InstitucionRiesgoAdmin
} from '@pia/datos/admin';
import { Campo, CampoSeleccion } from '@/components/Campo';
import { FormularioDialogo, SeccionFormulario } from '@/components/FormularioDialogo';

function entradaInstitucion(r: InstitucionRiesgoAdmin | null): EntradaInstitucionRiesgo {
  return {
    siglas: r?.siglas ?? '',
    nombre: r?.nombre ?? '',
    sector: r?.sector ?? 'Ministerios',
    estado: r?.estado ?? 'no_cumple',
    nivel: r?.nivel ?? 'Básico',
    checks: { identificacion: r?.checks.identificacion ?? false, analisis: r?.checks.analisis ?? false, presentacion: r?.checks.presentacion ?? false },
    buenasPracticas: r?.buenasPracticas ?? false,
    verificacionCGC: r?.verificacionCGC ?? ''
  };
}

/** Opciones de una lista cerrada; un valor guardado fuera de la lista se muestra para que el operador lo corrija. */
function opciones(lista: readonly { valor: string; texto: string }[], actual: string) {
  const extra = lista.some((o) => o.valor === actual) ? [] : [{ valor: actual, texto: `${actual} (valor actual, no válido)` }];
  return [...extra, ...lista].map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>);
}
const simples = (lista: readonly string[]) => lista.map((v) => ({ valor: v, texto: v }));

interface PropsInstitucion {
  tituloId: string;
  anio: string;
  registro: InstitucionRiesgoAdmin | null;
  error: string;
  campos: Record<string, string>;
  guardando: boolean;
  onGuardar: (e: EntradaInstitucionRiesgo) => void;
  onCancelar: () => void;
}

export function FormularioInstitucionRiesgo({ tituloId, anio, registro, error, campos, guardando, onGuardar, onCancelar }: PropsInstitucion) {
  const [v, setV] = useState(() => entradaInstitucion(registro));
  const hoy = fechaActualizacionHoy();
  const texto = (campo: 'siglas' | 'nombre' | 'sector' | 'estado' | 'nivel' | 'verificacionCGC') =>
    (e: { target: { value: string } }) => setV((x) => ({ ...x, [campo]: e.target.value }));
  const check = (campo: 'identificacion' | 'analisis' | 'presentacion') =>
    (e: { target: { checked: boolean } }) => setV((x) => ({ ...x, checks: { ...x.checks, [campo]: e.target.checked } }));

  return (
    <FormularioDialogo tituloId={tituloId} modulo="riesgo" error={error} guardando={guardando} onEnviar={() => onGuardar(v)} onCancelar={onCancelar}
      titulo={registro ? `Editar institución #${registro.id} (ciclo ${anio})` : `Nueva institución en el ciclo ${anio}`}
      aviso="Registre el estado de cumplimiento y las etapas evaluadas; la fecha se actualiza automáticamente al guardar.">
      <SeccionFormulario icono="edificio" titulo="Datos de la institución" />
      <div className="rejilla-2-1">
        <Campo etiqueta="Nombre de la institución" value={v.nombre} onChange={texto('nombre')} obligatorio error={campos.nombre} maxLength={300}
          placeholder="Ej. Ministerio de Agricultura, Ganadería y Alimentación" ayuda="Mínimo 3 caracteres." />
        <Campo etiqueta="Siglas" value={v.siglas} onChange={texto('siglas')} error={campos.siglas} maxLength={100} placeholder="Ej. MAGA" />
      </div>
      <div className="rejilla-2">
        <CampoSeleccion etiqueta="Sector" value={v.sector} onChange={texto('sector')} obligatorio error={campos.sector}>
          {opciones(simples(SECTORES_RIESGO), v.sector)}
        </CampoSeleccion>
        <CampoSeleccion etiqueta="Nivel de madurez" value={v.nivel} onChange={texto('nivel')} obligatorio error={campos.nivel}>
          {opciones(simples(NIVELES_RIESGO), v.nivel)}
        </CampoSeleccion>
      </div>
      <div className="rejilla-2">
        <CampoSeleccion etiqueta="Estado de cumplimiento" value={v.estado} onChange={texto('estado')} obligatorio error={campos.estado}>
          {opciones(ESTADOS_RIESGO, v.estado)}
        </CampoSeleccion>
        <Campo etiqueta="Fecha de actualización (automática)" value={registro?.fechaActualizacion || hoy} readOnly ayuda={`Al guardar se registrará ${hoy}.`} />
      </div>

      <SeccionFormulario icono="etapas" titulo="Etapas evaluadas y verificación" />
      <fieldset className="grupo tarjeta-casillas">
        <legend>Etapas de la Gestión de Riesgos de Corrupción cumplidas</legend>
        <div className="casillas-2">
          <label className="casilla"><input type="checkbox" checked={v.checks.identificacion} onChange={check('identificacion')} /><span>Identificación</span></label>
          <label className="casilla"><input type="checkbox" checked={v.checks.analisis} onChange={check('analisis')} /><span>Análisis</span></label>
          <label className="casilla"><input type="checkbox" checked={v.checks.presentacion} onChange={check('presentacion')} /><span>Presentación</span></label>
          <label className="casilla">
            <input type="checkbox" checked={v.buenasPracticas} onChange={(e) => setV((x) => ({ ...x, buenasPracticas: e.target.checked }))} />
            <span>Buenas prácticas GRC</span>
          </label>
        </div>
      </fieldset>
      <CampoSeleccion etiqueta="Verificación de hallazgos de la CGC" value={v.verificacionCGC} onChange={texto('verificacionCGC')} error={campos.verificacionCGC}>
        {opciones(VERIFICACIONES_CGC, v.verificacionCGC ?? '')}
      </CampoSeleccion>
    </FormularioDialogo>
  );
}

interface PropsCiclo {
  tituloId: string;
  existentes: readonly string[];
  error: string;
  campos: Record<string, string>;
  guardando: boolean;
  onGuardar: (anio: string, estado: string) => void;
  onCancelar: () => void;
}

export function FormularioCiclo({ tituloId, existentes, error, campos, guardando, onGuardar, onCancelar }: PropsCiclo) {
  const siguiente = String(Math.max(new Date().getFullYear(), ...existentes.map(Number).filter(Number.isFinite)) + 1);
  const [anio, setAnio] = useState(siguiente);
  const [estado, setEstado] = useState('no_iniciado');
  return (
    <FormularioDialogo tituloId={tituloId} modulo="riesgo" titulo="Nuevo ciclo de evaluación" error={error} guardando={guardando}
      textoGuardar="Crear ciclo" onEnviar={() => onGuardar(anio, estado)} onCancelar={onCancelar}
      aviso={`El ciclo se crea vacío; luego agregue las instituciones evaluadas. Ciclos existentes: ${existentes.join(', ') || 'ninguno'}.`}>
      <div className="rejilla-2">
        <Campo etiqueta="Año" inputMode="numeric" value={anio} onChange={(e) => setAnio(e.target.value)} obligatorio error={campos.anio} maxLength={4} />
        <CampoSeleccion etiqueta="Estado de recolección" value={estado} onChange={(e) => setEstado(e.target.value)} obligatorio error={campos.estadoRecoleccion}>
          {ESTADOS_RECOLECCION.map((s) => <option key={s.valor} value={s.valor}>{s.texto}</option>)}
        </CampoSeleccion>
      </div>
    </FormularioDialogo>
  );
}
