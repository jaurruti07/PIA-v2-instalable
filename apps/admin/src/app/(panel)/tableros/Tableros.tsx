'use client';
// Tu Gobierno en Números: tableros de rendición de cuentas de las instituciones del Ejecutivo
// (pia_tableros_gobierno). Cada cambio regenera el paquete público `tableros` y queda en la bitácora.
import { useCallback, useId, useState } from 'react';
import { construirCsv, nombreArchivo, type EntradaTablero, type Tablero, type TableroAdmin } from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo } from '@/components/Dialogo';
import { EnlaceDocumento } from '@/components/EnlaceDocumento';
import { datos } from '@/lib/datos';
import { descargar } from '@/lib/descargar';
import { camposError, esConflicto, mensajeError } from '@/lib/errores';
import { avisoResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';
import { FormularioTablero } from './FormularioTablero';

const ENCABEZADOS_CSV = ['ID', 'Institución', 'Siglas', 'Tipo de institución', 'Dependencia', 'Enlace del tablero', 'Descripción', 'Estado', 'Última actualización'];

/** Registro en la forma del paquete público (sin docId ni versión). */
function aJsonPublico(t: TableroAdmin): Tablero {
  return {
    id: t.id, nombre_institucion: t.nombre_institucion, siglas: t.siglas, tipo_dependencia: t.tipo_dependencia,
    dependencia: t.dependencia, link_tablero: t.link_tablero, descripcion: t.descripcion,
    fecha_actualizacion: t.fecha_actualizacion, estado: t.estado
  };
}

export function Tableros() {
  const avisar = useAvisos();
  const confirmar = useConfirmar();
  const tituloId = useId();
  const { valor: lista, error, recargar, fijar } = useCarga<TableroAdmin[]>(useCallback(() => datos().listarTableros(), []));
  const [filtro, setFiltro] = useState('');
  const [dialogo, setDialogo] = useState<{ registro: TableroAdmin | null; clave: number } | null>(null);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} as Record<string, string> });
  const [guardando, setGuardando] = useState(false);

  const abrir = (registro: TableroAdmin | null) => {
    setErrorForm({ mensaje: '', campos: {} });
    setDialogo({ registro, clave: Date.now() });
  };

  const guardar = async (entrada: EntradaTablero) => {
    if (!dialogo) return;
    setGuardando(true);
    setErrorForm({ mensaje: '', campos: {} });
    const actual = dialogo.registro;
    try {
      const r = actual
        ? await datos().actualizarTablero(actual.id, entrada, actual.version)
        : await datos().crearTablero(entrada);
      const [texto, tipo] = avisoResultado(r, actual
        ? `Tablero #${r.valor.id} («${r.valor.nombre_institucion}») actualizado.`
        : `Tablero #${r.valor.id} («${r.valor.nombre_institucion}») creado.`);
      avisar(texto, tipo);
      setDialogo(null);
      recargar();
    } catch (e) {
      if (esConflicto(e) && actual) {
        // Otro operador cambió o borró el tablero: se recarga y se vuelve a abrir con los datos vigentes.
        const todos = await datos().listarTableros().catch(() => null);
        const fresco = todos?.find((x) => x.id === actual.id) ?? null;
        if (todos) fijar(todos);
        if (!fresco) {
          avisar(mensajeError(e), 'error');
          setDialogo(null);
        } else {
          setDialogo({ registro: fresco, clave: Date.now() });
          setErrorForm({ mensaje: mensajeError(e), campos: {} });
        }
      } else {
        setErrorForm({ mensaje: mensajeError(e), campos: camposError(e) });
      }
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (t: TableroAdmin) => {
    const ok = await confirmar({
      titulo: `Eliminar tablero #${t.id}`,
      mensaje: `¿Eliminar el tablero de «${t.nombre_institucion}»? Se actualizará el sitio público y quedará en la bitácora. Esta acción no se puede deshacer.`,
      accion: 'Eliminar', peligro: true
    });
    if (!ok) return;
    try {
      const res = await datos().eliminarTablero(t.id, t.version);
      const [texto, tipo] = avisoResultado(res, `Tablero #${t.id} («${t.nombre_institucion}») eliminado.`);
      avisar(texto, tipo);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
    recargar();
  };

  const q = filtro.trim().toLowerCase();
  const visibles = (lista ?? []).filter((t) => !q || [
    t.id, t.nombre_institucion, t.siglas, t.tipo_dependencia, t.dependencia, t.descripcion, t.estado, t.link_tablero
  ].join(' ').toLowerCase().includes(q));

  const exportar = (formato: 'csv' | 'json') => {
    if (formato === 'json') {
      // Mismo nombre y forma que «Exportar JSON» del panel heredado (arreglo del paquete público).
      descargar('data_tableros.json', JSON.stringify(visibles.map(aJsonPublico), null, 2), 'application/json');
    } else {
      const filas = visibles.map((t) => [
        t.id, t.nombre_institucion, t.siglas, t.tipo_dependencia, t.dependencia, t.link_tablero, t.descripcion, t.estado, t.fecha_actualizacion
      ]);
      descargar(nombreArchivo(['tableros'], 'csv'), construirCsv(filas, ENCABEZADOS_CSV), 'text/csv;charset=utf-8');
    }
    avisar(`Se exportaron ${visibles.length} tableros.`, 'exito');
  };

  return (
    <section className="seccion">
      <div className="titulo-seccion">
        <h1>Tu Gobierno en Números</h1>
        <div className="acciones">
          <button type="button" className="boton secundario" onClick={() => exportar('csv')} disabled={!visibles.length}>Exportar CSV</button>
          <button type="button" className="boton secundario" onClick={() => exportar('json')} disabled={!visibles.length}>Exportar JSON</button>
          <button type="button" className="boton primario" onClick={() => abrir(null)}>Nuevo tablero</button>
        </div>
      </div>
      <p className="tenue">Tableros de rendición de cuentas. Los cambios guardados aquí actualizan la base de datos y la página pública «Tu Gobierno en Números», y quedan registrados en la bitácora.</p>
      <div className="filtros">
        <div className="campo">
          <label htmlFor="filtro-tableros">Buscar por institución, siglas, tipo, dependencia, estado o enlace</label>
          <input id="filtro-tableros" type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} maxLength={100} />
        </div>
      </div>
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!lista ? (error ? null : <p role="status">Cargando…</p>) : (
        <>
          <p className="tenue" role="status">{visibles.length} de {lista.length} tableros.</p>
          <div className="tabla-contenedor">
            <table className="tabla">
              <caption className="solo-lectores">Tableros de rendición de cuentas</caption>
              <thead>
                <tr>
                  <th scope="col">ID</th><th scope="col">Institución</th><th scope="col">Tipo / dependencia</th>
                  <th scope="col">Tablero</th><th scope="col">Estado</th>
                  <th scope="col"><span className="solo-lectores">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((t) => (
                  <tr key={t.docId}>
                    <td>#{t.id}</td>
                    <th scope="row">
                      {t.nombre_institucion}{t.siglas ? <span className="tenue"> ({t.siglas})</span> : null}
                      {t.descripcion ? <div className="tenue">{t.descripcion}</div> : null}
                    </th>
                    <td>
                      <div>{t.tipo_dependencia}</div>
                      {t.dependencia ? <div className="tenue">{t.dependencia}</div> : null}
                    </td>
                    <td><EnlaceDocumento url={t.link_tablero} texto="Ver tablero" /></td>
                    <td>
                      <div>{t.estado}</div>
                      <div className="tenue">Act. {t.fecha_actualizacion || '—'}</div>
                    </td>
                    <td className="celda-acciones">
                      <button type="button" className="boton pequeno" onClick={() => abrir(t)} aria-label={`Editar tablero de ${t.nombre_institucion}`}>Editar</button>
                      <button type="button" className="boton pequeno peligro" onClick={() => { void eliminar(t); }} aria-label={`Eliminar tablero de ${t.nombre_institucion}`}>Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <Dialogo abierto={dialogo !== null} onCerrar={() => setDialogo(null)} tituloId={tituloId} className="dialogo-ancho">
        {dialogo ? (
          <FormularioTablero
            key={dialogo.clave}
            tituloId={tituloId}
            registro={dialogo.registro}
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
