'use client';
// Bitácora de auditoría (inmutable: las reglas no permiten editar ni borrar entradas). Se carga en
// páginas de 100, de la más reciente a la más antigua; el filtro y la exportación usan lo cargado.
import { useCallback, useState } from 'react';
import { construirCsv, nombreArchivo, type EntradaBitacora } from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { datos } from '@/lib/datos';
import { descargar } from '@/lib/descargar';
import { mensajeError } from '@/lib/errores';
import { fecha } from '@/lib/formato';
import { useCarga } from '@/lib/useCarga';

const TAMANO = 100;
const ENCABEZADOS = ['Fecha', 'Usuario', 'Rol', 'Acción', 'Módulo', 'Destino', 'Registro', 'Detalle'];

export function Bitacora() {
  const avisar = useAvisos();
  const primera = useCarga(useCallback(() => datos().listarBitacora({ tamano: TAMANO }), []));
  // Páginas anteriores cargadas con «Cargar entradas anteriores».
  const [mas, setMas] = useState<{ elementos: EntradaBitacora[]; siguiente: string | null } | null>(null);
  const [filtro, setFiltro] = useState('');
  const [errorMas, setErrorMas] = useState('');
  const [cargando, setCargando] = useState(false);
  const entradas = primera.valor ? [...primera.valor.elementos, ...(mas?.elementos ?? [])] : null;
  const siguiente = mas ? mas.siguiente : (primera.valor?.siguiente ?? null);
  const error = primera.error || errorMas;

  const cargarMas = async (antesDe: string) => {
    setCargando(true);
    setErrorMas('');
    try {
      const p = await datos().listarBitacora({ tamano: TAMANO, antesDe });
      setMas((x) => ({ elementos: [...(x?.elementos ?? []), ...p.elementos], siguiente: p.siguiente }));
    } catch (e) {
      setErrorMas(mensajeError(e));
    } finally {
      setCargando(false);
    }
  };

  const q = filtro.trim().toLowerCase();
  const visibles = (entradas ?? []).filter((e) => !q || [e.user, e.action, e.module, e.recordId, e.details, e.userRole].join(' ').toLowerCase().includes(q));

  const exportar = (formato: 'csv' | 'json') => {
    if (formato === 'csv') {
      const filas = visibles.map((e) => [e.timestamp, e.user, e.userRole, e.action, e.module, e.target, e.recordId, e.details]);
      descargar(nombreArchivo(['bitacora'], 'csv'), construirCsv(filas, ENCABEZADOS), 'text/csv;charset=utf-8');
    } else {
      descargar(nombreArchivo(['bitacora'], 'json'), JSON.stringify(visibles, null, 2), 'application/json');
    }
    avisar(`Se exportaron ${visibles.length} entradas.`, 'exito');
  };

  return (
    <section className="seccion">
      <div className="titulo-seccion">
        <h1>Bitácora de auditoría</h1>
        <div className="acciones">
          <button type="button" className="boton secundario" onClick={() => exportar('csv')} disabled={!visibles.length}>Exportar CSV</button>
          <button type="button" className="boton secundario" onClick={() => exportar('json')} disabled={!visibles.length}>Exportar JSON</button>
        </div>
      </div>
      <div className="filtros">
        <div className="campo">
          <label htmlFor="filtro-bitacora">Filtrar las entradas cargadas</label>
          <input id="filtro-bitacora" type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} maxLength={100} />
        </div>
      </div>
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!entradas ? (error ? null : <p role="status">Cargando…</p>) : (
        <>
          <p className="tenue" role="status">Mostrando {visibles.length} de {entradas.length} entradas cargadas{siguiente ? ' (hay más anteriores)' : ''}.</p>
          <div className="tabla-contenedor">
            <table className="tabla tabla-compacta">
              <caption className="solo-lectores">Entradas de la bitácora</caption>
              <thead>
                <tr>
                  <th scope="col">Fecha</th><th scope="col">Usuario</th><th scope="col">Acción</th>
                  <th scope="col">Módulo</th><th scope="col">Registro</th><th scope="col">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((e) => (
                  <tr key={e.id}>
                    <td>{fecha(e.timestamp)}</td>
                    <td>{e.user}<br /><span className="tenue">{e.userRole}</span></td>
                    <td>{e.action}</td>
                    <td>{e.module}</td>
                    <td>{e.recordId || '—'}</td>
                    <td className="celda-detalle">{e.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {siguiente ? (
            <button type="button" className="boton secundario" onClick={() => { void cargarMas(siguiente); }} disabled={cargando}>
              {cargando ? 'Cargando…' : 'Cargar entradas anteriores'}
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}
