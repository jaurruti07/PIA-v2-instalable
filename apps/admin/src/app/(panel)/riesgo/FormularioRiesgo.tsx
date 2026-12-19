'use client';
// Formularios de Riesgo en la Mira: una institución evaluada en un ciclo y un ciclo (año) nuevo.
// La validación real está en validarInstitucionRiesgo / validarAnioRiesgo (@pia/datos/admin) y en
// firestore.rules; la fecha de actualización es automática.
import { useState, type FormEvent } from 'react';
import {
  ESTADOS_RECOLECCION, ESTADOS_RIESGO, NIVELES_RIESGO, SECTORES_RIESGO, VERIFICACIONES_CGC, fechaActualizacionHoy,
  type EntradaInstitucionRiesgo, type InstitucionRiesgoAdmin
} from '@pia/datos/admin';
import { Campo, CampoSeleccion, ErrorFormulario } from '@/components/Campo';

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

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onGuardar(v);
  };

  return (
    <form className="dialogo-cuerpo" onSubmit={enviar} noValidate>
      <h2 id={tituloId}>{registro ? `Editar institución #${registro.id} (ciclo ${anio})` : `Nueva institución en el ciclo ${anio}`}</h2>
      <ErrorFormulario mensaje={error} />
      <div className="rejilla">
        <Campo etiqueta="Siglas" value={v.siglas} onChange={texto('siglas')} error={campos.siglas} maxLength={100} placeholder="Ej. MINFIN" />
        <CampoSeleccion etiqueta="Sector" value={v.sector} onChange={texto('sector')} obligatorio error={campos.sector}>
          {opciones(simples(SECTORES_RIESGO), v.sector)}
        </CampoSeleccion>
      </div>
      <Campo etiqueta="Nombre de la institución" value={v.nombre} onChange={texto('nombre')} obligatorio error={campos.nombre} maxLength={300} />
      <div className="rejilla">
        <CampoSeleccion etiqueta="Estado de cumplimiento" value={v.estado} onChange={texto('estado')} obligatorio error={campos.estado}>
          {opciones(ESTADOS_RIESGO, v.estado)}
        </CampoSeleccion>
        <CampoSeleccion etiqueta="Nivel de madurez" value={v.nivel} onChange={texto('nivel')} obligatorio error={campos.nivel}>
          {opciones(simples(NIVELES_RIESGO), v.nivel)}
        </CampoSeleccion>
      </div>
      <fieldset className="grupo">
        <legend>Etapas de la Gestión de Riesgos de Corrupción cumplidas</legend>
        <label className="casilla"><input type="checkbox" checked={v.checks.identificacion} onChange={check('identificacion')} /><span>Identificación</span></label>
        <label className="casilla"><input type="checkbox" checked={v.checks.analisis} onChange={check('analisis')} /><span>Análisis</span></label>
        <label className="casilla"><input type="checkbox" checked={v.checks.presentacion} onChange={check('presentacion')} /><span>Presentación</span></label>
        <label className="casilla">
          <input type="checkbox" checked={v.buenasPracticas} onChange={(e) => setV((x) => ({ ...x, buenasPracticas: e.target.checked }))} />
          <span>Buenas prácticas GRC</span>
        </label>
      </fieldset>
      <div className="rejilla">
        <CampoSeleccion etiqueta="Verificación de hallazgos de la CGC" value={v.verificacionCGC} onChange={texto('verificacionCGC')} error={campos.verificacionCGC}>
          {opciones(VERIFICACIONES_CGC, v.verificacionCGC ?? '')}
        </CampoSeleccion>
        <Campo etiqueta="Fecha de actualización (automática)" value={registro?.fechaActualizacion || hoy} readOnly ayuda={`Al guardar se registrará ${hoy}.`} />
      </div>
      <div className="acciones">
        <button type="button" className="boton secundario" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="boton primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </form>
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
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onGuardar(anio, estado);
  };
  return (
    <form className="dialogo-cuerpo" onSubmit={enviar} noValidate>
      <h2 id={tituloId}>Nuevo ciclo de evaluación</h2>
      <ErrorFormulario mensaje={error} />
      <p className="ayuda">El ciclo se crea vacío; luego agregue las instituciones evaluadas. Ciclos existentes: {existentes.join(', ') || 'ninguno'}.</p>
      <div className="rejilla">
        <Campo etiqueta="Año" inputMode="numeric" value={anio} onChange={(e) => setAnio(e.target.value)} obligatorio error={campos.anio} maxLength={4} />
        <CampoSeleccion etiqueta="Estado de recolección" value={estado} onChange={(e) => setEstado(e.target.value)} obligatorio error={campos.estadoRecoleccion}>
          {ESTADOS_RECOLECCION.map((s) => <option key={s.valor} value={s.valor}>{s.texto}</option>)}
        </CampoSeleccion>
      </div>
      <div className="acciones">
        <button type="button" className="boton secundario" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="boton primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Crear ciclo'}</button>
      </div>
    </form>
  );
}
