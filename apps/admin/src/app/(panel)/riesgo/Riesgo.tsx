'use client';
// Riesgo en la Mira: ciclos anuales de evaluación de la Gestión de Riesgos de Corrupción (GRC) y
// las instituciones evaluadas en cada ciclo. Cada cambio de una institución recalcula la cinta de
// cifras del ciclo (como el panel heredado), regenera el paquete público `riesgo` y queda en la
// bitácora. Los riesgos frecuentes se muestran solo para consulta (el heredado tampoco los edita).
import { useCallback, useId, useState } from 'react';
import { resumenRiesgo } from '@pia/datos';
import {
  coincideBusqueda,
  ESTADOS_RECOLECCION, ESTADOS_RIESGO, construirCsv, nombreArchivoPantalla,
  type CicloRiesgoAdmin, type EntradaInstitucionRiesgo, type InstitucionRiesgo, type InstitucionRiesgoAdmin, type RiesgoFrecuente
} from '@pia/datos/admin';
import { useCambiosSinGuardar } from '@/components/CambiosPendientes';
import { CampoSeleccion } from '@/components/Campo';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo } from '@/components/Dialogo';
import { Icono } from '@/components/Icono';
import { BotonesExportar, EncabezadoPagina } from '@/components/Pagina';
import { PanelRegistros } from '@/components/EspacioModulo';
import { BotonEditar, BotonEliminar, Tabla, type Columna } from '@/components/Tabla';
import { datos } from '@/lib/datos';
import { descargar } from '@/lib/descargar';
import { camposError, esConflicto, mensajeError, mensajeErrorFormulario, SIN_CAMBIOS, esSinCambios } from '@/lib/errores';
import { useAvisarResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';
import { useNuevoDesdeUrl } from '@/lib/useNuevoDesdeUrl';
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
  const avisarResultado = useAvisarResultado();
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
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} });
  const [guardando, setGuardando] = useState(false);
  const ciclo = (ciclos.valor ?? []).find((c) => c.anio === anioVisible) ?? null;

  const recargarTodo = () => { ciclos.recargar(); insts.recargar(); };

  const abrir = (d: DialogoRiesgo) => {
    setErrorForm({ mensaje: '', campos: {} });
    setDialogo(d);
  };
  useNuevoDesdeUrl(() => abrir({ tipo: 'institucion', registro: null, clave: Date.now() }), !!ciclo);

  const guardarInstitucion = async (entrada: EntradaInstitucionRiesgo) => {
    if (dialogo?.tipo !== 'institucion') return;
    setGuardando(true);
    setErrorForm({ mensaje: '', campos: {} });
    const actual = dialogo.registro;
    try {
      const r = actual
        ? await datos().actualizarInstitucionRiesgo(anioVisible, actual.id, entrada, actual.version)
        : await datos().crearInstitucionRiesgo(anioVisible, entrada);
      avisarResultado(r, actual
        ? `Institución «${r.valor.nombre}» del ciclo ${anioVisible} actualizada.`
        : `Institución «${r.valor.nombre}» agregada al ciclo ${anioVisible}.`);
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
        if (esSinCambios(e)) { avisar(SIN_CAMBIOS, 'info'); setDialogo(null); } else setErrorForm({ mensaje: mensajeErrorFormulario(e), campos: camposError(e) });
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
      avisarResultado(r, `Ciclo ${r.valor.anio} creado.`);
      setDialogo(null);
      setAnio(r.valor.anio);
      ciclos.recargar();
    } catch (e) {
      if (esSinCambios(e)) { avisar(SIN_CAMBIOS, 'info'); setDialogo(null); } else setErrorForm({ mensaje: mensajeErrorFormulario(e), campos: camposError(e) });
    } finally {
      setGuardando(false);
    }
  };

  const guardarEstadoCiclo = async (estadoCiclo: string) => {
    if (!ciclo) return;
    try {
      const r = await datos().actualizarCicloRiesgo(ciclo.anio, estadoCiclo, ciclo.version);
      avisarResultado(r, `Estado del ciclo ${ciclo.anio}: ${textoRecoleccion(r.valor.estadoRecoleccion)}.`);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
    ciclos.recargar();
  };

  const eliminar = async (i: InstitucionRiesgoAdmin, marcar: () => void) => {
    const ok = await confirmar({
      titulo: `Quitar «${i.nombre}» del ciclo ${i.anio}`,
      mensaje: `¿Quitar «${i.nombre}» del ciclo ${i.anio}? Se recalcularán las cifras del ciclo, se actualizará el sitio público y quedará en la bitácora. Esta acción no se puede deshacer.`,
      accion: 'Eliminar', peligro: true
    });
    if (!ok) return;
    marcar();
    try {
      const res = await datos().eliminarInstitucionRiesgo(i.anio, i.id, i.version);
      avisarResultado(res, `Institución «${i.nombre}» eliminada del ciclo ${i.anio}.`);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
    recargarTodo();
  };

  const lista = insts.valor ?? null;
  const q = filtro.trim();
  const visibles = (lista ?? []).filter((i) => coincideBusqueda(q, [
    i.id, i.siglas, i.nombre, i.sector, textoEstado(i.estado), i.nivel, i.verificacionCGC
  ]));

  const exportar = (formato: 'csv' | 'json', todos: boolean) => {
    // Lo que dice el botón: todos los registros o solo los que deja ver la búsqueda.
    const elegidos = todos ? (lista ?? []) : visibles;
    // El nombre dice si el archivo trae solo lo filtrado: «riesgo_filtrado_14_<fecha>.csv».
    const extra = [anioVisible, ...(elegidos.length < (lista ?? []).length ? ['filtrado', String(elegidos.length)] : [])];
    if (formato === 'json') {
      // Mismo nombre que «Exportar JSON» del panel heredado: las instituciones del ciclo.
      descargar(nombreArchivoPantalla('riesgo', 'json', extra), JSON.stringify(elegidos.map(aJsonPublico), null, 2), 'application/json');
    } else {
      const filas = elegidos.map((i) => [
        i.anio, i.id, i.siglas, i.nombre, i.sector, textoEstado(i.estado), i.nivel, siNo(i.checks.identificacion), siNo(i.checks.analisis),
        siNo(i.checks.presentacion), siNo(i.buenasPracticas), i.verificacionCGC, i.fechaActualizacion
      ]);
      descargar(nombreArchivoPantalla('riesgo', 'csv', extra), construirCsv(filas, ENCABEZADOS_CSV), 'text/csv;charset=utf-8');
    }
    avisar(`Se exportaron ${elegidos.length} instituciones del ciclo ${anioVisible}.`, 'exito');
  };

  const columnas: Columna<InstitucionRiesgoAdmin>[] = [
    { titulo: 'Institución', celda: (i) => <>{i.siglas ? <>{i.siglas}<div className="tenue">{i.nombre}</div></> : i.nombre}<div className="tenue">N.º {i.id}</div></> },
    { titulo: 'Sector', celda: (i) => i.sector },
    { titulo: 'Estado / nivel', celda: (i) => <><div>{textoEstado(i.estado)}</div><div className="tenue">{i.nivel}</div></> },
    {
      titulo: 'Etapas GRC', celda: (i) => (
        <>
          <div>Identificación: {siNo(i.checks.identificacion)}</div>
          <div>Análisis: {siNo(i.checks.analisis)}</div>
          <div>Presentación: {siNo(i.checks.presentacion)}</div>
        </>
      )
    },
    { titulo: 'Buenas prácticas / CGC', celda: (i) => <><div>Buenas prácticas: {siNo(i.buenasPracticas)}</div><div className="tenue">CGC: {i.verificacionCGC || 'Sin dato'}</div></> },
    { titulo: 'Actualización', celda: (i) => i.fechaActualizacion || '—' }
  ];

  return (
    <section className="seccion">
      <EncabezadoPagina
        titulo="Riesgo en la Mira"
        descripcion="Evaluación de la Gestión de Riesgos de Corrupción por ciclo anual. Los cambios actualizan la página pública «Riesgo en la Mira» y quedan en la bitácora."
        secundarias={<button type="button" className="boton secundario" onClick={() => abrir({ tipo: 'ciclo', clave: Date.now() })}><Icono nombre="mas" /> Nuevo ciclo</button>}
        principal={<button type="button" className="boton primario" onClick={() => abrir({ tipo: 'institucion', registro: null, clave: Date.now() })} disabled={!ciclo}><Icono nombre="mas" /> Nueva institución</button>}
        masAcciones={<BotonesExportar onExportar={exportar} filtrados={visibles.length} total={lista?.length ?? 0} unidad="instituciones" femenino />}
      />
      <PanelRegistros principal>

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
              <p className="tenue">Las mismas que muestra la página pública, calculadas con las instituciones del ciclo. Última actualización: {ciclo.fechaActualizacion || '—'}.</p>
              {insts.valor ? <CifrasCiclo anio={ciclo.anio} instituciones={insts.valor} /> : <p role="status" className="tenue">Calculando…</p>}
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
          <Tabla
            titulo={`Instituciones evaluadas en el ciclo ${anioVisible}`}
            columnas={columnas}
            filas={lista ? visibles : undefined}
            total={lista?.length}
            clave={(i) => i.docId}
            unidad="instituciones"
            error={insts.error}
            vacio={{
              mensaje: q ? 'Ninguna institución coincide con la búsqueda.' : `El ciclo ${anioVisible} todavía no tiene instituciones.`,
              accion: q ? <button type="button" className="boton secundario" onClick={() => setFiltro('')}>Limpiar búsqueda</button>
                : <button type="button" className="boton secundario" onClick={() => abrir({ tipo: 'institucion', registro: null, clave: Date.now() })}>Agregar una institución</button>
            }}
            acciones={(i) => (
              <>
                <BotonEditar etiqueta={`Editar ${i.nombre}`} onClick={() => abrir({ tipo: 'institucion', registro: i, clave: Date.now() })} />
                <BotonEliminar etiqueta={`Eliminar ${i.nombre}`} onClick={(marcar) => eliminar(i, marcar)} />
              </>
            )}
          />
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

      </PanelRegistros>
      <Dialogo abierto={dialogo !== null} onCerrar={() => setDialogo(null)} tituloId={tituloId} className="dialogo-ancho" edicion={dialogo?.tipo === 'institucion' && dialogo.registro !== null}>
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
/**
 * Cifras del ciclo como las muestra el sitio público (resumenRiesgo de @pia/datos): instituciones,
 * Cumplen, Parcial, En proceso y Aplicación de buenas prácticas, cada una con su número y porcentaje.
 */
function CifrasCiclo({ anio, instituciones }: { anio: string; instituciones: readonly InstitucionRiesgo[] }) {
  const r = resumenRiesgo(instituciones);
  const cifras = [
    { etiqueta: 'Instituciones evaluadas', valor: String(r.total), detalle: '' },
    { etiqueta: 'Cumplen', valor: `${r.pctCumple}%`, detalle: `${r.cumple} instituciones` },
    { etiqueta: 'Parcial', valor: `${r.pctParcial}%`, detalle: `${r.parcial} instituciones` },
    { etiqueta: 'En proceso', valor: `${r.pctEnProceso}%`, detalle: `${r.enProceso} instituciones` },
    { etiqueta: 'Aplicación de buenas prácticas GRC', valor: `${r.pctBuenasPracticas}%`, detalle: `${r.buenasPracticas} instituciones` }
  ];
  return (
    <ul className="tarjetas" aria-label={`Cifras del ciclo ${anio}`} data-prueba="cifras-riesgo">
      {cifras.map((c) => (
        <li key={c.etiqueta} className="tarjeta">
          <span className="tarjeta-valor">{c.valor}</span>
          <span className="tarjeta-titulo">{c.etiqueta}</span>
          {c.detalle ? <span className="tenue tarjeta-nota">{c.detalle}</span> : null}
        </li>
      ))}
    </ul>
  );
}

function EstadoCiclo({ ciclo, onGuardar }: { ciclo: CicloRiesgoAdmin; onGuardar: (estado: string) => void }) {
  const [estado, setEstado] = useState(ciclo.estadoRecoleccion);
  // Editor en línea: un estado elegido y no guardado cuenta como cambio sin guardar al salir.
  useCambiosSinGuardar(estado !== ciclo.estadoRecoleccion);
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
