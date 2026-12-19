'use client';
// Directorio de Acceso al Ejecutivo: Unidades de Información Pública del Organismo Ejecutivo y sus
// enlaces de solicitud en línea / información de oficio. Cada cambio regenera el paquete público
// `directorio` y queda en la bitácora.
import { useCallback, useId, useState } from 'react';
import {
  construirCsv, nombreArchivo, type EntradaDirectorio, type RegistroDirectorio, type RegistroDirectorioAdmin
} from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo } from '@/components/Dialogo';
import { datos } from '@/lib/datos';
import { descargar } from '@/lib/descargar';
import { camposError, esConflicto, mensajeError } from '@/lib/errores';
import { avisoResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';
import { FormularioDirectorio } from './FormularioDirectorio';

const ENCABEZADOS_CSV = [
  'ID', 'Institución', 'Siglas', 'Tipo de dependencia', 'Correo', 'Teléfono', 'Dirección', 'Horario de atención',
  'Sitio web', 'Solicitud en línea', 'Información de oficio', 'Enlaces de solicitud', 'Enlaces de oficio', 'Última actualización'
];

/** Registro en la forma del paquete público (sin docId ni versión). */
function aJsonPublico(r: RegistroDirectorioAdmin): RegistroDirectorio {
  const copia: Partial<RegistroDirectorioAdmin> = { ...r };
  delete copia.docId;
  delete copia.version;
  return copia as RegistroDirectorio;
}

export function Directorio() {
  const avisar = useAvisos();
  const confirmar = useConfirmar();
  const tituloId = useId();
  const { valor: lista, error, recargar, fijar } = useCarga<RegistroDirectorioAdmin[]>(useCallback(() => datos().listarDirectorio(), []));
  const [filtro, setFiltro] = useState('');
  const [dialogo, setDialogo] = useState<{ registro: RegistroDirectorioAdmin | null; clave: number } | null>(null);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} as Record<string, string> });
  const [guardando, setGuardando] = useState(false);

  const abrir = (registro: RegistroDirectorioAdmin | null) => {
    setErrorForm({ mensaje: '', campos: {} });
    setDialogo({ registro, clave: Date.now() });
  };

  const guardar = async (entrada: EntradaDirectorio) => {
    if (!dialogo) return;
    setGuardando(true);
    setErrorForm({ mensaje: '', campos: {} });
    const actual = dialogo.registro;
    try {
      const r = actual
        ? await datos().actualizarRegistroDirectorio(actual.id, entrada, actual.version)
        : await datos().crearRegistroDirectorio(entrada);
      const [texto, tipo] = avisoResultado(r, actual
        ? `Registro #${r.valor.id} («${r.valor.nombre_institucion}») actualizado.`
        : `Registro #${r.valor.id} («${r.valor.nombre_institucion}») creado.`);
      avisar(texto, tipo);
      setDialogo(null);
      recargar();
    } catch (e) {
      if (esConflicto(e) && actual) {
        // Otro operador cambió o borró el registro: se recarga y se vuelve a abrir con los datos vigentes.
        const todos = await datos().listarDirectorio().catch(() => null);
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

  const eliminar = async (r: RegistroDirectorioAdmin) => {
    const ok = await confirmar({
      titulo: `Eliminar registro #${r.id}`,
      mensaje: `¿Eliminar «${r.nombre_institucion}» del directorio, con sus enlaces? Se actualizará el sitio público y quedará en la bitácora. Esta acción no se puede deshacer.`,
      accion: 'Eliminar', peligro: true
    });
    if (!ok) return;
    try {
      const res = await datos().eliminarRegistroDirectorio(r.id, r.version);
      const [texto, tipo] = avisoResultado(res, `Registro #${r.id} («${r.nombre_institucion}») eliminado.`);
      avisar(texto, tipo);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
    recargar();
  };

  const q = filtro.trim().toLowerCase();
  const visibles = (lista ?? []).filter((r) => !q || [
    r.id, r.nombre_institucion, r.siglas, r.sector, r.correo, r.telefono, r.direccion, r.horario_atencion, r.sitio_web,
    ...r.enlaces_solicitud, ...r.enlaces_oficio
  ].join(' ').toLowerCase().includes(q));

  const exportar = (formato: 'csv' | 'json') => {
    if (formato === 'json') {
      // Mismo nombre y forma que «Exportar JSON» del panel heredado (arreglo del paquete público).
      descargar('data_acceso.json', JSON.stringify(visibles.map(aJsonPublico), null, 2), 'application/json');
    } else {
      const filas = visibles.map((r) => [
        r.id, r.nombre_institucion, r.siglas, r.sector, r.correo, r.telefono, r.direccion, r.horario_atencion, r.sitio_web,
        r.solicitud_en_linea ? 'Sí' : 'No', r.informacion_publica_oficio ? 'Sí' : 'No',
        r.enlaces_solicitud.join(' '), r.enlaces_oficio.join(' '), r.ultima_actualizacion
      ]);
      descargar(nombreArchivo(['directorio'], 'csv'), construirCsv(filas, ENCABEZADOS_CSV), 'text/csv;charset=utf-8');
    }
    avisar(`Se exportaron ${visibles.length} registros.`, 'exito');
  };

  return (
    <section className="seccion">
      <div className="titulo-seccion">
        <h1>Directorio de Acceso al Ejecutivo</h1>
        <div className="acciones">
          <button type="button" className="boton secundario" onClick={() => exportar('csv')} disabled={!visibles.length}>Exportar CSV</button>
          <button type="button" className="boton secundario" onClick={() => exportar('json')} disabled={!visibles.length}>Exportar JSON</button>
          <button type="button" className="boton primario" onClick={() => abrir(null)}>Nuevo registro</button>
        </div>
      </div>
      <p className="tenue">Los cambios guardados aquí actualizan la base de datos y la página pública del Directorio, y quedan registrados en la bitácora.</p>
      <div className="filtros">
        <div className="campo">
          <label htmlFor="filtro-directorio">Buscar por nombre, siglas, tipo, contacto o enlace</label>
          <input id="filtro-directorio" type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} maxLength={100} />
        </div>
      </div>
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!lista ? (error ? null : <p role="status">Cargando…</p>) : (
        <>
          <p className="tenue" role="status">{visibles.length} de {lista.length} registros.</p>
          <div className="tabla-contenedor">
            <table className="tabla">
              <caption className="solo-lectores">Registros del Directorio de Acceso</caption>
              <thead>
                <tr>
                  <th scope="col">ID</th><th scope="col">Institución</th><th scope="col">Tipo de dependencia</th>
                  <th scope="col">Contacto UIP</th><th scope="col">Acceso</th><th scope="col">Actualización</th>
                  <th scope="col"><span className="solo-lectores">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((r) => (
                  <tr key={r.docId}>
                    <td>#{r.id}</td>
                    <th scope="row">{r.nombre_institucion}{r.siglas ? <span className="tenue"> ({r.siglas})</span> : null}</th>
                    <td>{r.sector}</td>
                    <td>
                      <div>{r.correo || <span className="tenue">Sin correo</span>}</div>
                      {r.telefono ? <div className="tenue">{r.telefono}</div> : null}
                    </td>
                    <td>
                      <div>Solicitud en línea: {r.solicitud_en_linea ? `Sí (${r.enlaces_solicitud.length} enlace${r.enlaces_solicitud.length === 1 ? '' : 's'})` : 'No'}</div>
                      <div>De oficio: {r.informacion_publica_oficio ? `Sí (${r.enlaces_oficio.length} enlace${r.enlaces_oficio.length === 1 ? '' : 's'})` : 'No'}</div>
                    </td>
                    <td>{r.ultima_actualizacion || '—'}</td>
                    <td className="celda-acciones">
                      <button type="button" className="boton pequeno" onClick={() => abrir(r)} aria-label={`Editar ${r.nombre_institucion}`}>Editar</button>
                      <button type="button" className="boton pequeno peligro" onClick={() => { void eliminar(r); }} aria-label={`Eliminar ${r.nombre_institucion}`}>Eliminar</button>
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
          <FormularioDirectorio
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
