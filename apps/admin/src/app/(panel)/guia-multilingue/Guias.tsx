'use client';
// Formularios de la guía por voz de la portada (multilingual.portal) y de la guía de Canales
// (multilingual.canales), un idioma a la vez. Guardar reemplaza el documento del idioma con la
// versión leída: si otro operador guardó antes, se recarga y se avisa.
import { useState, type FormEvent } from 'react';
import { useCambiosSinGuardar, useConfirmarDescarte } from '@/components/CambiosPendientes';
import {
  IDIOMAS_CANALES, IDIOMAS_PORTAL, MODULOS_GUIA_PORTAL, NOMBRES_IDIOMA, NOMBRES_MODULO_GUIA,
  type EstadoMultilingue, type GuiaCanalesIdioma, type GuiaPortalIdioma, type ResultadoEscritura, type SeccionMultilingue
} from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { Campo, CampoTexto, ErrorFormulario } from '@/components/Campo';
import { useConfirmar } from '@/components/Confirmar';
import { datos } from '@/lib/datos';
import { camposError, esConflicto, mensajeError, mensajeErrorFormulario, SIN_CAMBIOS, esSinCambios } from '@/lib/errores';
import { useAvisarResultado } from '@/lib/resultado';

interface Props {
  estado: EstadoMultilingue;
  fijar: (e: EstadoMultilingue) => void;
  recargar: () => void;
}

function useGuardado(seccion: SeccionMultilingue, { estado, fijar, recargar }: Props) {
  const avisar = useAvisos();
  const avisarResultado = useAvisarResultado();
  const confirmar = useConfirmar();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState({ mensaje: '', campos: {} });

  const ejecutar = async (op: () => Promise<ResultadoEscritura<EstadoMultilingue>>, exito: string): Promise<boolean> => {
    setOcupado(true);
    setError({ mensaje: '', campos: {} });
    try {
      const r = await op();
      fijar(r.valor);
      avisarResultado(r, exito);
      return true;
    } catch (e) {
      if (esConflicto(e)) { recargar(); avisar(mensajeError(e), 'error'); }
      else if (esSinCambios(e)) avisar(SIN_CAMBIOS, 'info');
      else setError({ mensaje: mensajeErrorFormulario(e), campos: camposError(e) });
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const restaurar = async (idioma: string, version: string, nombre: string): Promise<boolean> => {
    if (!(await confirmar({ titulo: 'Restaurar guía', mensaje: `¿Restaurar la ${nombre} en ${NOMBRES_IDIOMA[idioma] ?? idioma} a los textos originales?`, accion: 'Restaurar', peligro: true }))) return false;
    return ejecutar(() => datos().restaurarMultilingue(seccion, idioma, { [idioma]: version }), 'Guía restaurada.');
  };

  return { estado, ocupado, error, ejecutar, restaurar };
}

/**
 * Idioma elegido en una guía. Mientras se resuelve el cambio (la pregunta por cambios sin guardar y
 * el formulario del idioma nuevo), `cambiando` es true y el formulario queda deshabilitado: lo que se
 * escribiera en ese momento caería en el formulario anterior y se perdería sin aviso (ronda 6).
 */
function useIdiomaGuia(inicial: string): [string, (nuevo: string) => void, boolean] {
  const [idioma, fijarIdioma] = useState(inicial);
  const [cambiando, setCambiando] = useState(false);
  const confirmarDescarte = useConfirmarDescarte();
  const setIdioma = (nuevo: string) => {
    if (nuevo === idioma) return;
    setCambiando(true);
    void confirmarDescarte().then((ok) => { if (ok) fijarIdioma(nuevo); }).finally(() => setCambiando(false));
  };
  return [idioma, setIdioma, cambiando];
}

function SelectorIdioma({ id, idiomas, valor, onCambiar, disabled }: { id: string; idiomas: readonly string[]; valor: string; onCambiar: (v: string) => void; disabled: boolean }) {
  return (
    <div className="filtros">
      <div className="campo">
        <label htmlFor={id}>Idioma</label>
        <select id={id} value={valor} onChange={(e) => onCambiar(e.target.value)} disabled={disabled}>
          {idiomas.map((l) => <option key={l} value={l}>{NOMBRES_IDIOMA[l] ?? l}</option>)}
        </select>
      </div>
    </div>
  );
}

export function GuiaPortal(props: Props) {
  const { estado, ocupado, error, ejecutar, restaurar } = useGuardado('portal', props);
  const [idioma, setIdioma, cambiando] = useIdiomaGuia('es');
  const actual = estado.portal[idioma];
  return (
    <section aria-labelledby="titulo-guia-portal">
      <h2 id="titulo-guia-portal">Guía por voz de la portada</h2>
      <p className="tenue">Textos que el asistente de voz de la portada lee en cada idioma. Lo que no se cambie usa el texto original del sitio.</p>
      <SelectorIdioma id="guia-portal-idioma" idiomas={IDIOMAS_PORTAL} valor={idioma} onCambiar={setIdioma} disabled={ocupado || cambiando} />
      {actual ? (
        <FormularioGuiaPortal key={`${idioma}:${actual.version}`} idioma={idioma} guia={actual.guia} guardada={actual.guardada} ocupado={ocupado || cambiando} error={error}
          onGuardar={(g) => ejecutar(() => datos().guardarGuiaPortal(idioma, g, actual.version), `Guía de la portada (${NOMBRES_IDIOMA[idioma] ?? idioma}) guardada.`)}
          onRestaurar={() => restaurar(idioma, actual.version, 'guía de la portada')} />
      ) : null}
    </section>
  );
}

interface PropsFormulario<T> {
  idioma: string;
  guia: T;
  guardada: boolean;
  ocupado: boolean;
  error: { mensaje: string; campos: Record<string, string> };
  onGuardar: (g: T) => Promise<boolean>;
  onRestaurar: () => Promise<boolean>;
}

function FormularioGuiaPortal({ guia, guardada, ocupado, error, onGuardar, onRestaurar }: PropsFormulario<GuiaPortalIdioma>) {
  const [g, setG] = useState(guia);
  useCambiosSinGuardar(JSON.stringify(g) !== JSON.stringify(guia));
  const tema = (m: string, campo: 'title' | 'text', v: string) =>
    setG((x) => ({ ...x, modules: { ...x.modules, [m]: { ...(x.modules[m] ?? { title: '', text: '' }), [campo]: v } } }));
  const enviar = (e: FormEvent) => { e.preventDefault(); void onGuardar(g); };
  return (
    <form onSubmit={enviar} noValidate aria-busy={ocupado}>
      <ErrorFormulario mensaje={error.mensaje} />
      <fieldset className="campos-guia" disabled={ocupado}>
      <legend className="solo-lectores">Textos de la guía</legend>
      <div className="rejilla">
        <Campo etiqueta="Nombre del idioma" obligatorio value={g.langName} maxLength={80} error={error.campos.langName} onChange={(e) => setG({ ...g, langName: e.target.value })} />
        <Campo etiqueta="Código de voz" obligatorio value={g.ttsLang} maxLength={20} error={error.campos.ttsLang} ayuda="Por ejemplo es-GT o en-US." onChange={(e) => setG({ ...g, ttsLang: e.target.value })} />
      </div>
      {MODULOS_GUIA_PORTAL.map((m) => (
        <div key={m} className="bloque-guia">
          <h3>{NOMBRES_MODULO_GUIA[m] ?? m}</h3>
          <Campo etiqueta="Título" obligatorio value={g.modules[m]?.title ?? ''} maxLength={200} error={error.campos[`modules.${m}.title`]} onChange={(e) => tema(m, 'title', e.target.value)} />
          <CampoTexto etiqueta="Guion de locución" obligatorio value={g.modules[m]?.text ?? ''} maxLength={2500} error={error.campos[`modules.${m}.text`]} onChange={(e) => tema(m, 'text', e.target.value)} />
        </div>
      ))}
      <div className="acciones">
        <button type="button" className="boton secundario" disabled={ocupado || !guardada} onClick={() => { void onRestaurar(); }}>Restaurar originales</button>
        <button type="submit" className="boton primario" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar guía'}</button>
      </div>
      </fieldset>
    </form>
  );
}

export function GuiaCanales(props: Props) {
  const { estado, ocupado, error, ejecutar, restaurar } = useGuardado('canales', props);
  const [idioma, setIdioma, cambiando] = useIdiomaGuia('kiche');
  const actual = estado.canales[idioma];
  return (
    <section aria-labelledby="titulo-guia-canales">
      <h2 id="titulo-guia-canales">Guía de denuncia segura (Canales)</h2>
      <p className="aviso-fijo aviso-info">El sitio público nuevo todavía no muestra esta guía (pendiente de migrar con la página de Canales); los cambios quedan guardados y los usa el sitio heredado.</p>
      <SelectorIdioma id="guia-canales-idioma" idiomas={IDIOMAS_CANALES} valor={idioma} onCambiar={setIdioma} disabled={ocupado || cambiando} />
      {actual ? (
        <FormularioGuiaCanales key={`${idioma}:${actual.version}`} idioma={idioma} guia={actual.guia} guardada={actual.guardada} ocupado={ocupado || cambiando} error={error}
          onGuardar={(g) => ejecutar(() => datos().guardarGuiaCanales(idioma, g, actual.version), `Guía de Canales (${NOMBRES_IDIOMA[idioma] ?? idioma}) guardada.`)}
          onRestaurar={() => restaurar(idioma, actual.version, 'guía de Canales')} />
      ) : null}
    </section>
  );
}

type CampoCanales = 'name' | 'badge' | 'title' | 'subtitle' | 'speechText' | 'stepsHeading' | 'guaranteesTitle' | 'glossaryTitle';

function FormularioGuiaCanales({ guia, guardada, ocupado, error, onGuardar, onRestaurar }: PropsFormulario<GuiaCanalesIdioma>) {
  const [g, setG] = useState(guia);
  useCambiosSinGuardar(JSON.stringify(g) !== JSON.stringify(guia));
  const c = error.campos;
  const texto = (campo: CampoCanales, etiqueta: string, max: number, largo = false) => {
    const props = { etiqueta, obligatorio: true, value: g[campo], maxLength: max, error: c[campo] };
    return largo
      ? <CampoTexto key={campo} {...props} onChange={(e) => setG({ ...g, [campo]: e.target.value })} />
      : <Campo key={campo} {...props} onChange={(e) => setG({ ...g, [campo]: e.target.value })} />;
  };
  const enviar = (e: FormEvent) => { e.preventDefault(); void onGuardar(g); };
  return (
    <form onSubmit={enviar} noValidate aria-busy={ocupado}>
      <ErrorFormulario mensaje={error.mensaje} />
      <fieldset className="campos-guia" disabled={ocupado}>
      <legend className="solo-lectores">Textos de la guía</legend>
      <div className="rejilla">
        {texto('name', 'Nombre del idioma', 80)}
        {texto('badge', 'Insignia', 160)}
      </div>
      {texto('title', 'Título', 200)}
      {texto('subtitle', 'Subtítulo', 400, true)}
      {texto('speechText', 'Texto de locución', 2500, true)}
      <div className="bloque-guia">
        {texto('stepsHeading', 'Encabezado de los pasos', 200)}
        {g.steps.map((s, i) => (
          <fieldset key={i} className="grupo">
            <legend>Paso {i + 1}</legend>
            <Campo etiqueta="Título" obligatorio value={s.title} maxLength={160} error={c[`steps.${i}.title`]} onChange={(e) => setG({ ...g, steps: g.steps.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} />
            <Campo etiqueta="Texto en el idioma" obligatorio value={s.native} maxLength={160} error={c[`steps.${i}.native`]} onChange={(e) => setG({ ...g, steps: g.steps.map((x, j) => (j === i ? { ...x, native: e.target.value } : x)) })} />
            <CampoTexto etiqueta="Descripción" obligatorio value={s.desc} maxLength={600} error={c[`steps.${i}.desc`]} onChange={(e) => setG({ ...g, steps: g.steps.map((x, j) => (j === i ? { ...x, desc: e.target.value } : x)) })} />
          </fieldset>
        ))}
      </div>
      <div className="bloque-guia">
        {texto('guaranteesTitle', 'Título de las garantías', 200)}
        {g.guarantees.map((s, i) => (
          <fieldset key={i} className="grupo">
            <legend>Garantía {i + 1}</legend>
            <Campo etiqueta="Título" obligatorio value={s.title} maxLength={160} error={c[`guarantees.${i}.title`]} onChange={(e) => setG({ ...g, guarantees: g.guarantees.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} />
            <CampoTexto etiqueta="Descripción" obligatorio value={s.desc} maxLength={600} error={c[`guarantees.${i}.desc`]} onChange={(e) => setG({ ...g, guarantees: g.guarantees.map((x, j) => (j === i ? { ...x, desc: e.target.value } : x)) })} />
          </fieldset>
        ))}
      </div>
      <div className="bloque-guia">
        {texto('glossaryTitle', 'Título del glosario', 200)}
        {g.glossary.map((s, i) => (
          <fieldset key={i} className="grupo">
            <legend>Término {i + 1}</legend>
            <div className="rejilla">
              <Campo etiqueta="Español" obligatorio value={s.termEs} maxLength={120} error={c[`glossary.${i}.termEs`]} onChange={(e) => setG({ ...g, glossary: g.glossary.map((x, j) => (j === i ? { ...x, termEs: e.target.value } : x)) })} />
              <Campo etiqueta="En el idioma" obligatorio value={s.maya} maxLength={160} error={c[`glossary.${i}.maya`]} onChange={(e) => setG({ ...g, glossary: g.glossary.map((x, j) => (j === i ? { ...x, maya: e.target.value } : x)) })} />
            </div>
            <CampoTexto etiqueta="Locución" obligatorio value={s.speech} maxLength={600} error={c[`glossary.${i}.speech`]} onChange={(e) => setG({ ...g, glossary: g.glossary.map((x, j) => (j === i ? { ...x, speech: e.target.value } : x)) })} />
          </fieldset>
        ))}
      </div>
      <div className="acciones">
        <button type="button" className="boton secundario" disabled={ocupado || !guardada} onClick={() => { void onRestaurar(); }}>Restaurar originales</button>
        <button type="submit" className="boton primario" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar guía'}</button>
      </div>
      </fieldset>
    </form>
  );
}
