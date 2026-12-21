'use client';
// Vehículos: búsqueda por placa (prefijo), filtro por institución, páginas de 25 (nunca se descarga
// la flota), alta, edición con control de concurrencia y eliminación. Tras «Buscar» y tras registrar un
// vehículo (la lista pasa a buscar su placa, así se ve el recién creado) la vista va a los resultados:
// en el teléfono el formulario de búsqueda ocupa la pantalla y los resultados quedaban fuera de la vista.
import Link from 'next/link';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { normalizePlate } from '@pia/datos';
import type { EntradaVehiculo, InstitucionAdmin, VehiculoAdmin } from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo } from '@/components/Dialogo';
import { Icono } from '@/components/Icono';
import { EncabezadoPagina } from '@/components/Pagina';
import { PanelRegistros } from '@/components/EspacioModulo';
import { BotonEditar, BotonEliminar, Tabla, type Columna } from '@/components/Tabla';
import { datos, lecturas } from '@/lib/datos';
import { camposError, esConflicto, mensajeError, mensajeErrorFormulario, SIN_CAMBIOS, esSinCambios } from '@/lib/errores';
import { fecha, plural } from '@/lib/formato';
import { useAvisarResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';
import { useNuevoDesdeUrl } from '@/lib/useNuevoDesdeUrl';
import { FormularioVehiculo, entradaDe } from './FormularioVehiculo';

const TAMANO = 25;

/**
 * Sugerencia cuando una búsqueda no encuentra nada: un cero al inicio suele ser la letra O
 * (`0-001BBH` → `O-001BBH`). Solo se ofrece; la persona decide si busca esa placa.
 */
function sugerenciaPlaca(texto: string): string {
  const t = texto.trim().toUpperCase();
  if (!t.startsWith('0')) return '';
  return normalizePlate(`O${t.slice(1)}`);
}

/** La otra lectura de una placa M / MO (moto y moto oficial se confunden en los listados). */
function otraLecturaMoto(placa: string): string {
  const p = normalizePlate(placa);
  if (p.startsWith('M-')) return `MO-${p.slice(2)}`;
  if (p.startsWith('MO-')) return `M-${p.slice(3)}`;
  return '';
}

// Para el filtro y la lista de sugerencias; si falla, el formulario funciona sin sugerencias.
const cargarInstituciones = (): Promise<InstitucionAdmin[]> => datos().listarInstituciones().catch(() => []);

export function Vehiculos() {
  const avisar = useAvisos();
  const avisarResultado = useAvisarResultado();
  const confirmar = useConfirmar();
  const tituloId = useId();
  const [busqueda, setBusqueda] = useState({ placa: '', institucion: '' });
  const [filtro, setFiltro] = useState({ placa: '', institucion: '' });
  const [cursores, setCursores] = useState<(string | null)[]>([null]);
  const [dialogo, setDialogo] = useState<{ vehiculo: VehiculoAdmin | null; clave: number } | null>(null);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} });
  const [guardando, setGuardando] = useState(false);

  const cursor = cursores[cursores.length - 1] ?? null;

  const { placa: prefijoPlaca, institucion: institucionDocId } = filtro;
  const { valor: pagina, error, recargar } = useCarga(useCallback(
    () => datos().buscarVehiculos({ prefijoPlaca, institucionDocId, despuesDe: cursor, tamano: TAMANO }),
    [prefijoPlaca, institucionDocId, cursor]
  ));
  const instituciones = useCarga(cargarInstituciones).valor ?? [];

  const resultados = useRef<HTMLDivElement>(null);
  const irAResultados = useRef(false);

  // Cuando llega la página pedida con «Buscar» (o tras registrar), se lleva la vista y el foco a los resultados.
  useEffect(() => {
    if (!pagina || !irAResultados.current) return;
    irAResultados.current = false;
    resultados.current?.scrollIntoView({ block: 'start' });
    resultados.current?.focus({ preventScroll: true });
  }, [pagina]);

  // Total de la búsqueda (no solo «página 1: 25»). Sin filtro no se cuenta (costaría 50–80 lecturas);
  // con solo institución, sale del catálogo ya cargado; con placa, conteo exacto por rangos (pocas lecturas).
  const instFiltro = instituciones.find((i) => i.docId === institucionDocId);
  const conteo = useCarga(useCallback(async (): Promise<number | null> => {
    if (!prefijoPlaca) return null;
    return lecturas().contarVehiculos({ prefijoPlaca, institucionDocId: institucionDocId || undefined }).catch(() => null);
  }, [prefijoPlaca, institucionDocId])).valor;
  const totalBusqueda = prefijoPlaca
    ? (pagina && !pagina.siguiente && cursores.length === 1 ? pagina.elementos.length : conteo ?? null)
    : institucionDocId ? (instFiltro?.totalVehiculos ?? null) : null;

  // Sin resultados: ¿cero por letra O? ¿la placa existe pero en otra institución?
  const sugerida = pagina && !pagina.elementos.length && prefijoPlaca ? sugerenciaPlaca(prefijoPlaca) : '';
  const enOtra = useCarga(useCallback(async (): Promise<VehiculoAdmin | null> => {
    if (!institucionDocId || !normalizePlate(prefijoPlaca)) return null;
    return datos().obtenerVehiculo(prefijoPlaca).catch(() => null);
  }, [prefijoPlaca, institucionDocId])).valor;
  const placaEnOtraInstitucion = pagina && !pagina.elementos.length && enOtra && enOtra.institucionDocId !== institucionDocId ? enOtra : null;

  const buscarPlaca = (placa: string, institucion = '') => {
    irAResultados.current = true;
    setBusqueda({ placa, institucion });
    setFiltro({ placa, institucion });
    setCursores([null]);
  };

  const buscar = (e: FormEvent) => {
    e.preventDefault();
    irAResultados.current = true;
    setFiltro({ placa: busqueda.placa.trim(), institucion: busqueda.institucion });
    setCursores([null]);
    recargar();
  };

  const abrir = (vehiculo: VehiculoAdmin | null) => {
    setErrorForm({ mensaje: '', campos: {} });
    setDialogo({ vehiculo, clave: Date.now() });
  };
  useNuevoDesdeUrl(() => abrir(null));

  const guardar = async (entrada: EntradaVehiculo) => {
    if (!dialogo) return;
    const actual = dialogo.vehiculo;
    if (!actual) {
      // ¿Existe la otra lectura M / MO de la misma placa? Se avisa y la persona decide (no se corrige).
      // Se pregunta ANTES de marcar «Guardando…»: el formulario sigue activo detrás y, al volver, el foco
      // regresa al botón que lo envió (no al <body>).
      const otra = otraLecturaMoto(entrada.plate);
      const existente = otra ? await datos().obtenerVehiculo(otra).catch(() => null) : null;
      if (existente?.plate === otra) {
        const seguir = await confirmar({
          titulo: '¿Es el mismo vehículo?',
          mensaje: `Ya existe ${existente.plate} (${existente.department || 'sin institución'}${existente.brand ? `, ${[existente.brand, existente.model].filter(Boolean).join(' ')}` : ''}). Las placas M y MO con el mismo número suelen ser la misma moto escrita de dos formas. Si es otro vehículo, puede registrarlo.`,
          accion: `Registrar ${normalizePlate(entrada.plate)} de todos modos`,
          cancelar: 'Volver al formulario'
        });
        if (!seguir) return;
      }
    }
    setGuardando(true);
    setErrorForm({ mensaje: '', campos: {} });
    try {
      const r = actual
        ? await datos().actualizarVehiculo(actual.plate, entrada, actual.version)
        : await datos().crearVehiculo(entrada);
      avisarResultado(r, actual ? `Vehículo ${r.valor.plate} actualizado.` : `Vehículo ${r.valor.plate} registrado.`);
      setDialogo(null);
      if (actual) {
        recargar();
      } else {
        // El recién creado puede no caer en la página actual: la lista pasa a buscar su placa.
        irAResultados.current = true;
        setBusqueda({ placa: r.valor.plate, institucion: '' });
        setFiltro({ placa: r.valor.plate, institucion: '' });
        setCursores([null]);
        recargar();
      }
    } catch (e) {
      if (esConflicto(e) && dialogo.vehiculo) {
        const fresco = await datos().obtenerVehiculo(dialogo.vehiculo.plate).catch(() => null);
        if (!fresco) {
          avisar(mensajeError(e), 'error');
          setDialogo(null);
          recargar();
        } else {
          setDialogo({ vehiculo: fresco, clave: Date.now() });
          setErrorForm({ mensaje: mensajeError(e), campos: {} });
        }
      } else {
        if (esSinCambios(e)) { avisar(SIN_CAMBIOS, 'info'); setDialogo(null); } else setErrorForm({ mensaje: mensajeErrorFormulario(e), campos: camposError(e) });
      }
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (v: VehiculoAdmin, marcar: () => void) => {
    const ok = await confirmar({
      titulo: 'Eliminar vehículo',
      mensaje: `¿Eliminar el vehículo ${v.plate} (${v.department})? Dejará de aparecer en la consulta pública. Esta acción no se puede deshacer.`,
      accion: 'Eliminar', peligro: true
    });
    if (!ok) return;
    marcar();
    try {
      const r = await datos().eliminarVehiculo(v.plate, v.version);
      avisarResultado(r, `Vehículo ${v.plate} eliminado.`);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
    recargar();
  };

  const columnas: Columna<VehiculoAdmin>[] = [
    { titulo: 'Placa', celda: (v) => v.plate, clase: 'placa' },
    { titulo: 'Institución', celda: (v) => <>{v.department}{v.institucionDocId ? null : <span className="etiqueta-tenue" title="No coincide con ninguna institución del catálogo"> (sin catálogo)</span>}</> },
    { titulo: 'Marca / línea', celda: (v) => [v.brand, v.model].filter(Boolean).join(' ') || '—' },
    { titulo: 'Modelo', celda: (v) => (v.year > 0 ? v.year : '—') },
    { titulo: 'Color', celda: (v) => v.color || '—' },
    { titulo: 'Actualizado', celda: (v) => fecha(v.lastUpdate) }
  ];

  return (
    <section className="seccion">
      <EncabezadoPagina
        titulo="Vehículos"
        descripcion="Flota oficial que la ciudadanía consulta por placa. Busque por placa o institución; la lista lee los vehículos de 25 en 25, no la flota completa."
        secundarias={<Link href="/vehiculos/instituciones/" className="boton secundario"><Icono nombre="edificio" /> Instituciones vehiculares</Link>}
        principal={<button type="button" className="boton primario" onClick={() => abrir(null)}><Icono nombre="mas" /> Nuevo vehículo</button>}
      />
      <PanelRegistros principal>

      <form className="filtros" onSubmit={buscar} role="search" aria-label="Buscar vehículos">
        <div className="campo">
          <label htmlFor="buscar-placa">Placa (o su inicio)</label>
          <input id="buscar-placa" value={busqueda.placa} onChange={(e) => setBusqueda((b) => ({ ...b, placa: e.target.value }))} placeholder="O-123ABC" maxLength={20} autoComplete="off" />
        </div>
        <div className="campo">
          <label htmlFor="buscar-institucion">Institución</label>
          <select id="buscar-institucion" value={busqueda.institucion} onChange={(e) => setBusqueda((b) => ({ ...b, institucion: e.target.value }))}>
            <option value="">Todas</option>
            {instituciones.map((i) => <option key={i.docId} value={i.docId}>{i.nombre}</option>)}
          </select>
        </div>
        <button type="submit" className="boton primario"><Icono nombre="buscar" /> Buscar</button>
      </form>

      <div ref={resultados} tabIndex={-1} className="region-resultados" aria-label="Resultados de la búsqueda" role="region">
      <Tabla
        titulo="Vehículos registrados"
        columnas={columnas}
        filas={pagina?.elementos}
        clave={(v) => v.id || v.plate}
        unidad="vehículos"
        contador={pagina ? (totalBusqueda !== null
          ? `${plural(totalBusqueda, 'vehículo', 'vehículos')} en la búsqueda${totalBusqueda > TAMANO ? ` · página ${cursores.length} (${pagina.elementos.length} en esta página)` : ''}.`
          : `Página ${cursores.length}: ${plural(pagina.elementos.length, 'vehículo', 'vehículos')}.`) : undefined}
        error={error}
        vacio={{
          mensaje: placaEnOtraInstitucion
            ? `La placa ${placaEnOtraInstitucion.plate} existe, pero está registrada en «${placaEnOtraInstitucion.department || 'sin institución'}», no en la institución elegida.`
            : filtro.placa || filtro.institucion ? 'No hay vehículos que coincidan con la búsqueda.' : 'Todavía no hay vehículos registrados.',
          accion: placaEnOtraInstitucion
            ? <button type="button" className="boton secundario" onClick={() => buscarPlaca(placaEnOtraInstitucion.plate)}>Ver {placaEnOtraInstitucion.plate} (todas las instituciones)</button>
            : sugerida && sugerida !== normalizePlate(filtro.placa)
              ? <button type="button" className="boton secundario" data-prueba="sugerencia-placa" onClick={() => buscarPlaca(sugerida, filtro.institucion)}>¿Quiso decir {sugerida} (letra O)? Buscar {sugerida}</button>
              : <button type="button" className="boton secundario" onClick={() => abrir(null)}>Registrar un vehículo</button>
        }}
        acciones={(v) => (
          <>
            <BotonEditar etiqueta={`Editar ${v.plate}`} onClick={() => abrir(v)} />
            <BotonEliminar etiqueta={`Eliminar ${v.plate}`} onClick={(marcar) => eliminar(v, marcar)} />
          </>
        )}
      />
      {pagina ? (
        <nav className="paginacion" aria-label="Páginas de resultados">
          <button type="button" className="boton secundario" disabled={cursores.length <= 1} onClick={() => setCursores((c) => c.slice(0, -1))}>Anterior</button>
          <button type="button" className="boton secundario" disabled={!pagina.siguiente} onClick={() => setCursores((c) => [...c, pagina.siguiente])}>Siguiente</button>
        </nav>
      ) : null}
      </div>

      </PanelRegistros>
      <Dialogo abierto={dialogo !== null} onCerrar={() => setDialogo(null)} tituloId={tituloId} className="dialogo-ancho" edicion={dialogo?.vehiculo != null}>
        {dialogo ? (
          <FormularioVehiculo
            key={dialogo.clave}
            tituloId={tituloId}
            inicial={entradaDe(dialogo.vehiculo)}
            editando={dialogo.vehiculo !== null}
            instituciones={instituciones}
            error={errorForm.mensaje}
            campos={errorForm.campos}
            guardando={guardando}
            onGuardar={(e) => { void guardar(e); }}
            onCancelar={() => setDialogo(null)}
          />
        ) : null}
      </Dialogo>
    </section>
  );
}
