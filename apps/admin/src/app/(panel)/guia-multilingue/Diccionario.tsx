'use client';
// Diccionario «texto en español -> traducción» por idioma (multilingual.i18n). El sitio público nuevo
// lo aplica a los textos editables fuera del español (resolverTexto de @pia/datos): si el texto en
// español (editado o el original) está en el diccionario del idioma, se muestra esa traducción.
//
// Límites del modelo (se informan, no se esconden): como máximo 80 términos por idioma (restricción
// de la base) y 64 caracteres por término en español (multilingueADocs recorta las claves).
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { CONFIRMAR_DESCARTE, useCambiosSinGuardar } from '@/components/CambiosPendientes';
import {
  IDIOMAS_CANALES, MAX_LARGO_TERMINO, MAX_LARGO_TRADUCCION, MAX_TERMINOS_POR_IDIOMA, NOMBRES_IDIOMA, limpiarTermino, problemaTermino,
  type CambioTermino, type EstadoMultilingue, type ResultadoEscritura
} from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { camposError, esConflicto, mensajeError, esSinCambios } from '@/lib/errores';
import { useAvisarResultado } from '@/lib/resultado';
import { datos } from '@/lib/datos';
import { EstadoTraducciones, type TextoParaTraducir } from './EstadoTraducciones';
import { plural } from '@/lib/formato';

interface Props {
  estado: EstadoMultilingue;
  textos: TextoParaTraducir[];
  avisoTextos: string;
  fijar: (e: EstadoMultilingue) => void;
  recargar: () => void;
}

/** termino -> traducción nueva (null = quitar). */
type Cambios = Record<string, string | null>;

export function Diccionario({ estado, textos, avisoTextos, fijar, recargar }: Props) {
  const avisar = useAvisos();
  const avisarResultado = useAvisarResultado();
  const confirmar = useConfirmar();
  const [idioma, setIdioma] = useState('en');
  const [cambios, setCambios] = useState<Cambios>({});
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [busqueda, setBusqueda] = useState('');
  const [nuevoTermino, setNuevoTermino] = useState('');
  const [nuevaTraduccion, setNuevaTraduccion] = useState('');
  const [errorNuevo, setErrorNuevo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const refTraduccion = useRef<HTMLInputElement>(null);

  const guardados = useMemo(() => estado.diccionario[idioma]?.terminos ?? {}, [estado, idioma]);
  const pendientes = Object.entries(cambios).filter(([t, v]) => (guardados[t] ?? null) !== v);
  // Cambios del diccionario o un término nuevo a medio escribir: salir de la pantalla pregunta antes.
  useCambiosSinGuardar(pendientes.length > 0 || nuevoTermino.trim() !== '' || nuevaTraduccion.trim() !== '');
  const total = useMemo(() => {
    const final = { ...guardados };
    for (const [t, v] of Object.entries(cambios)) { if (v === null) delete final[t]; else final[t] = v; }
    return Object.keys(final).length;
  }, [guardados, cambios]);
  const terminos = [...new Set([...Object.keys(guardados), ...Object.keys(cambios)])].sort((a, b) => a.localeCompare(b, 'es'));
  const q = busqueda.trim().toLowerCase();
  const visibles = terminos.filter((t) => !q || `${t} ${guardados[t] ?? ''} ${cambios[t] ?? ''}`.toLowerCase().includes(q));
  const sugerencias = useMemo(() => [...new Set(textos.map((t) => t.actual.trim()).filter((t) => t.length <= MAX_LARGO_TERMINO))].sort(), [textos]);

  const cambiarIdioma = async (l: string): Promise<boolean> => {
    if (l === idioma) return true;
    if (pendientes.length && !(await confirmar({
      ...CONFIRMAR_DESCARTE, mensaje: `Hay ${plural(pendientes.length, 'cambio', 'cambios')} sin guardar en ${NOMBRES_IDIOMA[idioma] ?? idioma}. Si cambia de idioma, se perderán.`
    }))) return false;
    setCambios({});
    setErrores({});
    setIdioma(l);
    return true;
  };

  const agregar = (e: FormEvent) => {
    e.preventDefault();
    const termino = limpiarTermino(nuevoTermino);
    const problema = problemaTermino(termino) || (!nuevaTraduccion.trim() ? 'Escriba la traducción.' : '');
    if (problema) { setErrorNuevo(problema); return; }
    if (guardados[termino] === undefined && cambios[termino] === undefined && total >= MAX_TERMINOS_POR_IDIOMA) {
      setErrorNuevo(`Este idioma ya tiene ${MAX_TERMINOS_POR_IDIOMA} términos (el máximo que admite la base de datos). Quite alguno antes de agregar otro.`);
      return;
    }
    setCambios((c) => ({ ...c, [termino]: nuevaTraduccion.trim() }));
    setNuevoTermino('');
    setNuevaTraduccion('');
    setErrorNuevo('');
  };

  const guardar = async () => {
    if (!pendientes.length) return;
    setOcupado(true);
    try {
      const lista: CambioTermino[] = pendientes.map(([termino, traduccion]) => ({ termino, traduccion, base: guardados[termino] ?? null }));
      const r: ResultadoEscritura<EstadoMultilingue> = await datos().guardarDiccionario(idioma, lista);
      fijar(r.valor);
      setCambios({});
      setErrores({});
      avisarResultado(r, `Diccionario de ${NOMBRES_IDIOMA[idioma] ?? idioma}: ${plural(pendientes.length, 'cambio guardado', 'cambios guardados')}.`);
    } catch (e) {
      setErrores(camposError(e));
      if (esConflicto(e)) recargar();
      avisar(mensajeError(e), esSinCambios(e) ? 'info' : 'error');
    } finally {
      setOcupado(false);
    }
  };

  const restaurar = async () => {
    if (!(await confirmar({
      titulo: 'Restaurar diccionario', mensaje: `¿Restaurar el diccionario de ${NOMBRES_IDIOMA[idioma] ?? idioma} a los términos originales? Se perderán los términos agregados o cambiados en este idioma.`, accion: 'Restaurar', peligro: true
    }))) return;
    setOcupado(true);
    try {
      const r = await datos().restaurarMultilingue('i18n', idioma, { [idioma]: estado.diccionario[idioma]?.version ?? '' });
      fijar(r.valor);
      setCambios({});
      avisarResultado(r, 'Diccionario restaurado.');
    } catch (e) {
      if (esConflicto(e)) recargar();
      avisar(mensajeError(e), esSinCambios(e) ? 'info' : 'error');
    } finally {
      setOcupado(false);
    }
  };

  const proponer = async (texto: string, idiomaHeredado: string) => {
    if (!(await cambiarIdioma(idiomaHeredado))) return;
    setNuevoTermino(texto);
    setNuevaTraduccion('');
    setErrorNuevo('');
    refTraduccion.current?.focus();
  };

  return (
    <>
      <EstadoTraducciones textos={textos} estado={estado} aviso={avisoTextos} onProponer={(t, l) => { void proponer(t, l); }} />

      <h2>Diccionario por idioma</h2>
      <div className="filtros">
        <div className="campo">
          <label htmlFor="dic-idioma">Idioma</label>
          <select id="dic-idioma" value={idioma} onChange={(e) => { void cambiarIdioma(e.target.value); }} disabled={ocupado}>
            {IDIOMAS_CANALES.map((l) => <option key={l} value={l}>{NOMBRES_IDIOMA[l] ?? l}{l === 'es' ? ' (solo sitio heredado)' : ''}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="dic-buscar">Buscar término o traducción</label>
          <input id="dic-buscar" type="search" value={busqueda} maxLength={100} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
      </div>
      <div className="capacidad">
        <progress max={MAX_TERMINOS_POR_IDIOMA} value={total} aria-labelledby="dic-capacidad" />
        <span id="dic-capacidad">{total} de {MAX_TERMINOS_POR_IDIOMA} términos en {NOMBRES_IDIOMA[idioma] ?? idioma}</span>
      </div>

      <form className="grupo" onSubmit={agregar} noValidate>
        <h3>Agregar o cambiar un término</h3>
        <div className="rejilla">
          <div className="campo">
            <label htmlFor="dic-termino">Texto en español (exacto, como lo muestra el sitio)</label>
            <input id="dic-termino" type="text" list="dic-sugerencias" value={nuevoTermino} maxLength={MAX_LARGO_TERMINO + 20}
              onChange={(e) => setNuevoTermino(e.target.value)} aria-describedby="dic-termino-ayuda" />
            <datalist id="dic-sugerencias">{sugerencias.map((s) => <option key={s} value={s} />)}</datalist>
            <p className="ayuda" id="dic-termino-ayuda">Máximo {MAX_LARGO_TERMINO} caracteres. Los textos más largos no se pueden traducir con el diccionario.</p>
          </div>
          <div className="campo">
            <label htmlFor="dic-traduccion">Traducción en {NOMBRES_IDIOMA[idioma] ?? idioma}</label>
            <input id="dic-traduccion" ref={refTraduccion} type="text" value={nuevaTraduccion} maxLength={MAX_LARGO_TRADUCCION}
              onChange={(e) => setNuevaTraduccion(e.target.value)} aria-invalid={errorNuevo ? true : undefined} aria-describedby={errorNuevo ? 'dic-nuevo-error' : undefined} />
          </div>
        </div>
        {errorNuevo ? <p className="error-campo" id="dic-nuevo-error" role="alert">{errorNuevo}</p> : null}
        <button type="submit" className="boton secundario" disabled={ocupado}>Agregar a la lista</button>
      </form>

      <div className="tabla-contenedor">
        <table className="tabla tabla-diccionario">
          <caption className="solo-lectores">Términos del diccionario de {NOMBRES_IDIOMA[idioma] ?? idioma}</caption>
          <thead><tr><th scope="col">Español</th><th scope="col">Traducción</th><th scope="col"><span className="solo-lectores">Acciones</span></th></tr></thead>
          <tbody>
            {visibles.map((t) => {
              const cambio = cambios[t];
              const quitado = cambio === null;
              const valor = cambio ?? guardados[t] ?? '';
              const err = errores[t];
              return (
                <tr key={t}>
                  <th scope="row">
                    {t}
                    {guardados[t] === undefined ? <> <span className="insignia ambar">Nuevo</span></> : null}
                    {quitado ? <> <span className="insignia roja">Se quitará</span></> : null}
                  </th>
                  <td>
                    <input type="text" aria-label={`Traducción de «${t}»`} value={quitado ? '' : valor} maxLength={MAX_LARGO_TRADUCCION} disabled={ocupado || quitado}
                      aria-invalid={err ? true : undefined}
                      onChange={(e) => setCambios((c) => ({ ...c, [t]: e.target.value }))} />
                    {err ? <p className="error-campo">{err}{guardados[t] !== undefined ? ` Vigente: «${guardados[t]}».` : ''}</p> : null}
                  </td>
                  <td className="celda-acciones">
                    {cambio !== undefined ? (
                      <button type="button" className="boton pequeno" disabled={ocupado}
                        onClick={() => setCambios((c) => Object.fromEntries(Object.entries(c).filter(([k]) => k !== t)))}>Deshacer</button>
                    ) : null}
                    {!quitado && guardados[t] !== undefined ? (
                      <button type="button" className="boton pequeno peligro" disabled={ocupado} onClick={() => setCambios((c) => ({ ...c, [t]: null }))}>Quitar</button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="acciones">
        <button type="button" className="boton secundario" onClick={() => { void restaurar(); }} disabled={ocupado}>Restaurar términos originales de este idioma</button>
      </div>
      {pendientes.length ? (
        <div className="barra-cambios" role="region" aria-label="Cambios del diccionario sin guardar">
          <p>{plural(pendientes.length, 'cambio', 'cambios')} sin guardar en {NOMBRES_IDIOMA[idioma] ?? idioma}.</p>
          <div className="acciones">
            <button type="button" className="boton secundario" onClick={() => { setCambios({}); setErrores({}); }} disabled={ocupado}>Descartar</button>
            <button type="button" className="boton primario" onClick={() => { void guardar(); }} disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar diccionario'}</button>
          </div>
        </div>
      ) : null}
    </>
  );
}
