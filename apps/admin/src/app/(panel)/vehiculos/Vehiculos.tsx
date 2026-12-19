'use client';
// Vehículos: búsqueda por placa (prefijo), filtro por institución, páginas de 25 (nunca se descarga
// la flota), alta, edición con control de concurrencia y eliminación.
import Link from 'next/link';
import { useCallback, useId, useState, type FormEvent } from 'react';
import type { EntradaVehiculo, InstitucionAdmin, VehiculoAdmin } from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo } from '@/components/Dialogo';
import { datos } from '@/lib/datos';
import { camposError, esConflicto, mensajeError } from '@/lib/errores';
import { fecha } from '@/lib/formato';
import { avisoResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';
import { FormularioVehiculo, entradaDe } from './FormularioVehiculo';

const TAMANO = 25;

// Para el filtro y la lista de sugerencias; si falla, el formulario funciona sin sugerencias.
const cargarInstituciones = (): Promise<InstitucionAdmin[]> => datos().listarInstituciones().catch(() => []);

export function Vehiculos() {
  const avisar = useAvisos();
  const confirmar = useConfirmar();
  const tituloId = useId();
  const [busqueda, setBusqueda] = useState({ placa: '', institucion: '' });
  const [filtro, setFiltro] = useState({ placa: '', institucion: '' });
  const [cursores, setCursores] = useState<(string | null)[]>([null]);
  const [dialogo, setDialogo] = useState<{ vehiculo: VehiculoAdmin | null; clave: number } | null>(null);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} as Record<string, string> });
  const [guardando, setGuardando] = useState(false);

  const cursor = cursores[cursores.length - 1] ?? null;

  const { placa: prefijoPlaca, institucion: institucionDocId } = filtro;
  const { valor: pagina, error, recargar } = useCarga(useCallback(
    () => datos().buscarVehiculos({ prefijoPlaca, institucionDocId, despuesDe: cursor, tamano: TAMANO }),
    [prefijoPlaca, institucionDocId, cursor]
  ));
  const instituciones = useCarga(cargarInstituciones).valor ?? [];

  const buscar = (e: FormEvent) => {
    e.preventDefault();
    setFiltro({ placa: busqueda.placa.trim(), institucion: busqueda.institucion });
    setCursores([null]);
  };

  const abrir = (vehiculo: VehiculoAdmin | null) => {
    setErrorForm({ mensaje: '', campos: {} });
    setDialogo({ vehiculo, clave: Date.now() });
  };

  const guardar = async (entrada: EntradaVehiculo) => {
    if (!dialogo) return;
    setGuardando(true);
    setErrorForm({ mensaje: '', campos: {} });
    try {
      const actual = dialogo.vehiculo;
      const r = actual
        ? await datos().actualizarVehiculo(actual.plate, entrada, actual.version)
        : await datos().crearVehiculo(entrada);
      const [texto, tipo] = avisoResultado(r, actual ? `Vehículo ${r.valor.plate} actualizado.` : `Vehículo ${r.valor.plate} registrado.`);
      avisar(texto, tipo);
      setDialogo(null);
      recargar();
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
        setErrorForm({ mensaje: mensajeError(e), campos: camposError(e) });
      }
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (v: VehiculoAdmin) => {
    const ok = await confirmar({
      titulo: 'Eliminar vehículo',
      mensaje: `¿Eliminar el vehículo ${v.plate} (${v.department})? Dejará de aparecer en la consulta pública. Esta acción no se puede deshacer.`,
      accion: 'Eliminar', peligro: true
    });
    if (!ok) return;
    try {
      const r = await datos().eliminarVehiculo(v.plate, v.version);
      const [texto, tipo] = avisoResultado(r, `Vehículo ${v.plate} eliminado.`);
      avisar(texto, tipo);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
    recargar();
  };

  return (
    <section className="seccion">
      <div className="titulo-seccion">
        <h1>Vehículos</h1>
        <div className="acciones">
          <Link href="/vehiculos/instituciones/" className="boton secundario">Instituciones vehiculares</Link>
          <button type="button" className="boton primario" onClick={() => abrir(null)}>Nuevo vehículo</button>
        </div>
      </div>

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
        <button type="submit" className="boton primario">Buscar</button>
      </form>

      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!pagina ? (error ? null : <p role="status">Cargando…</p>) : (
        <>
          <p className="tenue" role="status">
            {pagina.elementos.length ? `Página ${cursores.length}: ${pagina.elementos.length} vehículo(s).` : 'No hay vehículos que coincidan.'}
          </p>
          {pagina.elementos.length ? (
            <div className="tabla-contenedor">
              <table className="tabla">
                <caption className="solo-lectores">Vehículos registrados</caption>
                <thead>
                  <tr>
                    <th scope="col">Placa</th><th scope="col">Institución</th><th scope="col">Marca / línea</th>
                    <th scope="col">Modelo</th><th scope="col">Color</th><th scope="col">Actualizado</th><th scope="col"><span className="solo-lectores">Acciones</span></th>
                  </tr>
                </thead>
                <tbody>
                  {pagina.elementos.map((v) => (
                    <tr key={v.id || v.plate}>
                      <th scope="row" className="placa">{v.plate}</th>
                      <td>{v.department}{v.institucionDocId ? null : <span className="etiqueta-tenue" title="No coincide con ninguna institución del catálogo"> (sin catálogo)</span>}</td>
                      <td>{[v.brand, v.model].filter(Boolean).join(' ') || '—'}</td>
                      <td>{v.year > 0 ? v.year : '—'}</td>
                      <td>{v.color || '—'}</td>
                      <td>{fecha(v.lastUpdate)}</td>
                      <td className="celda-acciones">
                        <button type="button" className="boton pequeno" onClick={() => abrir(v)} aria-label={`Editar ${v.plate}`}>Editar</button>
                        <button type="button" className="boton pequeno peligro" onClick={() => { void eliminar(v); }} aria-label={`Eliminar ${v.plate}`}>Eliminar</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <nav className="paginacion" aria-label="Páginas de resultados">
            <button type="button" className="boton secundario" disabled={cursores.length <= 1} onClick={() => setCursores((c) => c.slice(0, -1))}>Anterior</button>
            <button type="button" className="boton secundario" disabled={!pagina.siguiente} onClick={() => setCursores((c) => [...c, pagina.siguiente])}>Siguiente</button>
          </nav>
        </>
      )}

      <Dialogo abierto={dialogo !== null} onCerrar={() => setDialogo(null)} tituloId={tituloId} className="dialogo-ancho">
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
