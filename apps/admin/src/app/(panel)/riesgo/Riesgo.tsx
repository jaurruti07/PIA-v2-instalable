'use client';
// Riesgo en la Mira: ciclos anuales de evaluación de la Gestión de Riesgos de Corrupción (GRC) y
// las instituciones evaluadas en cada ciclo. Cada cambio de una institución recalcula la cinta de
// cifras del ciclo (como el panel heredado), regenera el paquete público `riesgo` y queda en la
// bitácora. Los riesgos frecuentes se muestran solo para consulta (el heredado tampoco los edita).
import { useCallback, useId, useState } from 'react';
import {
  ESTADOS_RECOLECCION, ESTADOS_RIESGO, construirCsv, nombreArchivo,
  type CicloRiesgoAdmin, type EntradaInstitucionRiesgo, type InstitucionRiesgo, type InstitucionRiesgoAdmin, type RiesgoFrecuente
} from '@pia/datos/admin';
import { CampoSeleccion } from '@/components/Campo';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo } from '@/components/Dialogo';
import { datos } from '@/lib/datos';
import { descargar } from '@/lib/descargar';
import { camposError, esConflicto, mensajeError } from '@/lib/errores';
import { avisoResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';
import { FormularioCiclo, FormularioInstitucionRiesgo } from './FormularioRiesgo';

const ENCABEZADOS_CSV = [
  'Ciclo', 'ID', 'Siglas', 'Institución', 'Sector', 'Estado', 'Nivel', 'Identificación', 'Análisis', 'Presentación',
  'Buenas prácticas GRC', 'Verificación CGC', 'Última actualización'
];

const textoEstado = (v: string) => ESTADOS_RIESGO.find((e) => e.valor === v)?.texto ?? v;
const textoRecoleccion = (v: string) => ESTADOS_RECOLECCION.find((e) => e.valor === v)?.texto ?? v;
const siNo = (b: boolean) => (b ? 'Sí' : 'No');

/** Institución en la forma del paquete público (sin año, docId ni versión). */
function aJsonPublico(i: InstitucionRiesgoAdmin): InstitucionRiesgo {
  return {
    id: i.id, siglas: i.siglas, nombre: i.nombre, sector: i.sector, estado: i.estado, nivel: i.nivel, checks: { ...i.checks },
    buenasPracticas: i.buenasPracticas, verificacionCGC: i.verificacionCGC, fechaActualizacion: i.fechaActualizacion
  };
}

/** Ciclo que se muestra al entrar: el más reciente con instituciones (o el más reciente). */
function cicloInicial(ciclos: readonly CicloRiesgoAdmin[]): string {
  const conDatos = ciclos.filter((c) => c.totalInstituciones > 0);
  return (conDatos.at(-1) ?? ciclos.at(-1))?.anio ?? '';
}

type DialogoRiesgo =
  | { tipo: 'institucion'; registro: InstitucionRiesgoAdmin | null; clave: number }
  | { tipo: 'ciclo'; clave: number };

export function Riesgo() {
  const avisar = useAvisos();
  const confirmar = useConfirmar();
  const tituloId = useId();
  const ciclos = useCarga<CicloRiesgoAdmin[]>(useCallback(() => datos().listarCiclosRiesgo(), []));
  const [anio, setAnio] = useState('');
  const anioVisible = anio || cicloInicial(ciclos.valor ?? []);
  const insts = useCarga<InstitucionRiesgoAdmin[] | null>(useCallback(
    () => (anioVisible ? datos().listarInstitucionesRiesgo(anioVisible) : Promise.resolve(null)), [anioVisible]
  ));
  const frecuentes = useCarga<RiesgoFrecuente[]>(useCallback(() => datos().listarRiesgosFrecuentes(), []));
  const [filtro, setFiltro] = useState('');
  const [dialogo, setDialogo] = useState<DialogoRiesgo | null>(null);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} as Record<string, string> });
  const [guardando, setGuardando] = useState(false);
  const ciclo = (ciclos.valor ?? []).find((c) => c.anio === anioVisible) ?? null;

  const recargarTodo = () => { ciclos.recargar(); insts.recargar(); };

  const abrir = (d: DialogoRiesgo) => {
    setErrorForm({ mensaje: '', campos: {} });
    setDialogo(d);
  };

  const guardarInstitucion = async (entrada: EntradaInstitucionRiesgo) => {
    if (dialogo?.tipo !== 'institucion') return;
    setGuardando(true);
    setErrorForm({ mensaje: '', campos: {} });
    const actual = dialogo.registro;
    try {
      const r = actual
        ? await datos().actualizarInstitucionRiesgo(anioVisible, actual.id, entrada, actual.version)
        : await datos().crearInstitucionRiesgo(anioVisible, entrada);
      const [texto, tipo] = avisoResultado(r, actual
        ? `Institución #${r.valor.id} («${r.valor.nombre}») del ciclo ${anioVisible} actualizada.`
        : `Institución #${r.valor.id} («${r.valor.nombre}») agregada al ciclo ${anioVisible}.`);
      avisar(texto, tipo);
      setDialogo(null);
      recargarTodo();
    } catch (e) {
      if (esConflicto(e) && actual) {
        const todas = await datos().listarInstitucionesRiesgo(anioVisible).catch(() => null);
        const fresca = todas?.find((x) => x.id === actual.id) ?? null;
        if (todas) insts.fijar(todas);
        if (!fresca) {
          avisar(mensajeError(e), 'error');
          setDialogo(null);
        } else {
          setDialogo({ tipo: 'institucion', registro: fresca, clave: Date.now() });
          setErrorForm({ mensaje: mensajeError(e), campos: {} });
        }
      } else {
        setErrorForm({ mensaje: mensajeError(e), campos: camposError(e) });
      }
    } finally {
      setGuardando(false);
    }
  };

  const crearCiclo = async (nuevoAnio: string, estado: string) => {
    setGuardando(true);
    setErrorForm({ mensaje: '', campos: {} });
    try {
      const r = await datos().crearCicloRiesgo(nuevoAnio, estado);
      const [texto, tipo] = avisoResultado(r, `Ciclo ${r.valor.anio} creado.`);
      avisar(texto, tipo);
      setDialogo(null);
      setAnio(r.valor.anio);
      ciclos.recargar();
    } catch (e) {
      setErrorForm({ mensaje: mensajeError(e), campos: camposError(e) });
    } finally {
      setGuardando(false);
    }
  };

  const guardarEstadoCiclo = async (estadoCiclo: string) => {
    if (!ciclo) return;
    try {
      const r = await datos().actualizarCicloRiesgo(ciclo.anio, estadoCiclo, ciclo.version);
      const [texto, tipo] = avisoResultado(r, `Estado del ciclo ${ciclo.anio}: ${textoRecoleccion(r.valor.estadoRecoleccion)}.`);
      avisar(texto, tipo);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
    ciclos.recargar();
  };

  const eliminar = async (i: InstitucionRiesgoAdmin) => {
    const ok = await confirmar({
      titulo: `Eliminar institución #${i.id}`,
      mensaje: `¿Quitar «${i.nombre}» del ciclo ${i.anio}? Se recalcularán las cifras del ciclo, se actualizará el sitio público y quedará en la bitácora. Esta acción no se puede deshacer.`,
      accion: 'Eliminar', peligro: true
    });
    if (!ok) return;
    try {
      const res = await datos().eliminarInstitucionRiesgo(i.anio, i.id, i.version);
      const [texto, tipo] = avisoResultado(res, `Institución #${i.id} («${i.nombre}») eliminada del ciclo ${i.anio}.`);
      avisar(texto, tipo);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
    recargarTodo();
  };

  const lista = insts.valor ?? null;
  const q = filtro.trim().toLowerCase();
  const visibles = (lista ?? []).filter((i) => !q || [
    i.id, i.siglas, i.nombre, i.sector, textoEstado(i.estado), i.nivel, i.verificacionCGC
  ].join(' ').toLowerCase().includes(q));

  const exportar = (formato: 'csv' | 'json') => {
    if (formato === 'json') {
      // Mismo nombre que «Exportar JSON» del panel heredado: las instituciones del ciclo.
      descargar('riesgo_instituciones.json', JSON.stringify(visibles.map(aJsonPublico), null, 2), 'application/json');
    } else {
      const filas = visibles.map((i) => [
        i.anio, i.id, i.siglas, i.nombre, i.sector, textoEstado(i.estado), i.nivel, siNo(i.checks.identificacion), siNo(i.checks.analisis),
        siNo(i.checks.presentacion), siNo(i.buenasPracticas), i.verificacionCGC, i.fechaActualizacion
      ]);
      descargar(nombreArchivo(['riesgo', anioVisible], 'csv'), construirCsv(filas, ENCABEZADOS_CSV), 'text/csv;charset=utf-8');
    }
    avisar(`Se exportaron ${visibles.length} instituciones del ciclo ${anioVisible}.`, 'exito');
  };

  return (
    <section className="seccion">
      <div className="titulo-seccion">
        <h1>Riesgo en la Mira</h1>
        <div className="acciones">
          <button type="button" className="boton secundario" onClick={() => exportar('csv')} disabled={!visibles.length}>Exportar CSV</button>
          <button type="button" className="boton secundario" onClick={() => exportar('json')} disabled={!visibles.length}>Exportar JSON</button>
          <button type="button" className="boton secundario" onClick={() => abrir({ tipo: 'ciclo', clave: Date.now() })}>Nuevo ciclo</button>
          <button type="button" className="boton primario" onClick={() => abrir({ tipo: 'institucion', registro: null, clave: Date.now() })} disabled={!ciclo}>Nueva institución</button>
        </div>
      </div>
      <p className="tenue">Evaluación de la Gestión de Riesgos de Corrupción por ciclo anual. Los cambios actualizan la base de datos y la página pública «Riesgo en la Mira», y quedan en la bitácora.</p>

      {ciclos.error ? <p className="error-formulario" role="alert">{ciclos.error}</p> : null}
      {!ciclos.valor ? (ciclos.error ? null : <p role="status">Cargando…</p>) : (
        <>
          <div className="filtros">
            <CampoSeleccion etiqueta="Ciclo" value={anioVisible} onChange={(e) => { setAnio(e.target.value); setFiltro(''); }}>
              {ciclos.valor.map((c) => (
                <option key={c.anio} value={c.anio}>{c.anio} · {textoRecoleccion(c.estadoRecoleccion)} · {c.totalInstituciones} instituciones</option>
              ))}
            </CampoSeleccion>
            {ciclo ? <EstadoCiclo key={ciclo.version} ciclo={ciclo} onGuardar={(e) => { void guardarEstadoCiclo(e); }} /> : null}
          </div>
          {ciclo ? (
            <>
              <h2>Cifras del ciclo {ciclo.anio}</h2>
              <p className="tenue">Se recalculan al guardar cualquier institución del ciclo. Última actualización: {ciclo.fechaActualizacion || '—'}.</p>
              <ul className="tarjetas" aria-label={`Cifras del ciclo ${ciclo.anio}`}>
                {ciclo.ribbonStats.map((s, i) => (
                  <li key={`${s.etiqueta}-${i}`} className="tarjeta">
                    <span className="tarjeta-valor">{String(s.valor)}</span>
                    <span>{s.etiqueta}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : <p>No hay ciclos registrados. Cree uno con «Nuevo ciclo».</p>}
        </>
      )}

      {ciclo ? (
        <>
          <h2>Instituciones evaluadas en {anioVisible}</h2>
          <div className="filtros">
            <div className="campo">
              <label htmlFor="filtro-riesgo">Buscar por siglas, nombre, sector, estado, nivel o verificación</label>
              <input id="filtro-riesgo" type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} maxLength={100} />
            </div>
          </div>
          {insts.error ? <p className="error-formulario" role="alert">{insts.error}</p> : null}
          {!lista ? (insts.error ? null : <p role="status">Cargando…</p>) : (
            <>
              <p className="tenue" role="status">{visibles.length} de {lista.length} instituciones.</p>
              <div className="tabla-contenedor">
                <table className="tabla">
                  <caption className="solo-lectores">Instituciones evaluadas en el ciclo {anioVisible}</caption>
                  <thead>
                    <tr>
                      <th scope="col">ID</th><th scope="col">Institución</th><th scope="col">Sector</th><th scope="col">Estado / nivel</th>
                      <th scope="col">Etapas GRC</th><th scope="col">Buenas prácticas / CGC</th><th scope="col">Actualización</th>
                      <th scope="col"><span className="solo-lectores">Acciones</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibles.map((i) => (
                      <tr key={i.docId}>
                        <td>#{i.id}</td>
                        <th scope="row">{i.siglas ? <>{i.siglas}<div className="tenue">{i.nombre}</div></> : i.nombre}</th>
                        <td>{i.sector}</td>
                        <td><div>{textoEstado(i.estado)}</div><div className="tenue">{i.nivel}</div></td>
                        <td>
                          <div>Identificación: {siNo(i.checks.identificacion)}</div>
                          <div>Análisis: {siNo(i.checks.analisis)}</div>
                          <div>Presentación: {siNo(i.checks.presentacion)}</div>
                        </td>
                        <td><div>Buenas prácticas: {siNo(i.buenasPracticas)}</div><div className="tenue">CGC: {i.verificacionCGC || 'Sin dato'}</div></td>
                        <td>{i.fechaActualizacion || '—'}</td>
                        <td className="celda-acciones">
                          <button type="button" className="boton pequeno" onClick={() => abrir({ tipo: 'institucion', registro: i, clave: Date.now() })} aria-label={`Editar ${i.nombre}`}>Editar</button>
                          <button type="button" className="boton pequeno peligro" onClick={() => { void eliminar(i); }} aria-label={`Eliminar ${i.nombre}`}>Eliminar</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      ) : null}

      <details className="grupo">
        <summary>Riesgos frecuentes ({frecuentes.valor?.length ?? '…'}) — solo consulta</summary>
        {frecuentes.error ? <p className="error-formulario" role="alert">{frecuentes.error}</p> : null}
        <ol>
          {(frecuentes.valor ?? []).map((f, i) => (
            <li key={i}>
              <strong>{f.texto}</strong>{f.categoria ? <span className="tenue"> · {f.categoria}</span> : null}
              {f.descripcionBreve ? <p>{f.descripcionBreve}</p> : null}
              {f.fuente ? <p className="tenue">Fuente: {f.fuente}</p> : null}
            </li>
          ))}
        </ol>
      </details>

      <Dialogo abierto={dialogo !== null} onCerrar={() => setDialogo(null)} tituloId={tituloId} className="dialogo-ancho">
        {dialogo?.tipo === 'institucion' ? (
          <FormularioInstitucionRiesgo
            key={dialogo.clave}
            tituloId={tituloId}
            anio={anioVisible}
            registro={dialogo.registro}
            error={errorForm.mensaje}
            campos={errorForm.campos}
            guardando={guardando}
            onGuardar={(e) => { void guardarInstitucion(e); }}
            onCancelar={() => setDialogo(null)}
          />
        ) : null}
        {dialogo?.tipo === 'ciclo' ? (
          <FormularioCiclo
            key={dialogo.clave}
            tituloId={tituloId}
            existentes={(ciclos.valor ?? []).map((c) => c.anio)}
            error={errorForm.mensaje}
            campos={errorForm.campos}
            guardando={guardando}
            onGuardar={(a, e) => { void crearCiclo(a, e); }}
            onCancelar={() => setDialogo(null)}
          />
        ) : null}
      </Dialogo>
    </section>
  );
}

/** Selector del estado de recolección; se reinicia (key) cuando cambia la versión del ciclo. */
function EstadoCiclo({ ciclo, onGuardar }: { ciclo: CicloRiesgoAdmin; onGuardar: (estado: string) => void }) {
  const [estado, setEstado] = useState(ciclo.estadoRecoleccion);
  return (
    <>
      <CampoSeleccion etiqueta="Estado de recolección del ciclo" value={estado} onChange={(e) => setEstado(e.target.value)}>
        {ESTADOS_RECOLECCION.some((s) => s.valor === ciclo.estadoRecoleccion) ? null
          : <option value={ciclo.estadoRecoleccion}>{ciclo.estadoRecoleccion} (valor actual)</option>}
        {ESTADOS_RECOLECCION.map((s) => <option key={s.valor} value={s.valor}>{s.texto}</option>)}
      </CampoSeleccion>
      <div className="campo">
        <button type="button" className="boton secundario" onClick={() => onGuardar(estado)} disabled={estado === ciclo.estadoRecoleccion}>Guardar estado</button>
      </div>
    </>
  );
}
