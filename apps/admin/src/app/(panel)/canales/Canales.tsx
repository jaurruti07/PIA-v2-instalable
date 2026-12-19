'use client';
// Canales por la Integridad: canales de denuncia de cada institución, auditoría de calidad de datos
// y configuración de la página pública. Cada cambio regenera el paquete público `canales` y queda en
// la bitácora.
import { useCallback, useId, useState } from 'react';
import {
  auditarCanales, construirCsv, nombreArchivo, type EntradaCanal, type RegistroCanal, type RegistroCanalAdmin
} from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo } from '@/components/Dialogo';
import { EnlaceDocumento } from '@/components/EnlaceDocumento';
import { datos } from '@/lib/datos';
import { descargar } from '@/lib/descargar';
import { camposError, esConflicto, mensajeError } from '@/lib/errores';
import { avisoResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';
import { ConfigCanales } from './ConfigCanales';
import { FormularioCanal } from './FormularioCanal';

const ENCABEZADOS_CSV = [
  'ID', 'Institución', 'Tipo', 'Canales', 'Correo', 'Teléfono', 'Formulario', 'Modalidad', 'Otros canales',
  'Dirección', 'Ubicación', 'Horario', 'Protocolo de actuación'
];

function aJsonPublico(r: RegistroCanalAdmin): RegistroCanal {
  const copia: Partial<RegistroCanalAdmin> = { ...r };
  delete copia.docId;
  delete copia.version;
  return copia as RegistroCanal;
}

export function Canales() {
  const avisar = useAvisos();
  const confirmar = useConfirmar();
  const tituloId = useId();
  const tituloAuditoria = useId();
  const { valor: lista, error, recargar, fijar } = useCarga<RegistroCanalAdmin[]>(useCallback(() => datos().listarCanales(), []));
  const [filtro, setFiltro] = useState('');
  const [dialogo, setDialogo] = useState<{ registro: RegistroCanalAdmin | null; clave: number } | null>(null);
  const [verAuditoria, setVerAuditoria] = useState(false);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} as Record<string, string> });
  const [guardando, setGuardando] = useState(false);
  const observaciones = lista ? auditarCanales(lista) : [];

  const abrir = (registro: RegistroCanalAdmin | null) => {
    setErrorForm({ mensaje: '', campos: {} });
    setVerAuditoria(false);
    setDialogo({ registro, clave: Date.now() });
  };

  const guardar = async (entrada: EntradaCanal) => {
    if (!dialogo) return;
    setGuardando(true);
    setErrorForm({ mensaje: '', campos: {} });
    const actual = dialogo.registro;
    try {
      const r = actual ? await datos().actualizarCanal(actual.id, entrada, actual.version) : await datos().crearCanal(entrada);
      const [texto, tipo] = avisoResultado(r, `Registro #${r.valor.id} («${r.valor.institucion}») ${actual ? 'actualizado' : 'creado'}.`);
      avisar(texto, tipo);
      setDialogo(null);
      recargar();
    } catch (e) {
      if (esConflicto(e) && actual) {
        const todos = await datos().listarCanales().catch(() => null);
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

  const eliminar = async (r: RegistroCanalAdmin) => {
    const ok = await confirmar({
      titulo: `Eliminar registro #${r.id}`,
      mensaje: `¿Eliminar los canales de «${r.institucion}»? Se actualizará el sitio público y quedará en la bitácora. Esta acción no se puede deshacer.`,
      accion: 'Eliminar', peligro: true
    });
    if (!ok) return;
    try {
      const res = await datos().eliminarCanal(r.id, r.version);
      const [texto, tipo] = avisoResultado(res, `Registro #${r.id} («${r.institucion}») eliminado.`);
      avisar(texto, tipo);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
    recargar();
  };

  const q = filtro.trim().toLowerCase();
  const visibles = (lista ?? []).filter((r) => !q || [
    r.id, r.institucion, r.tipo, r.correo, r.telefono, r.formulario, r.tipocom, r.otro, r.direccion, r.ubicacion, r.horario
  ].join(' ').toLowerCase().includes(q));

  const exportar = (formato: 'csv' | 'json') => {
    if (formato === 'json') {
      // Mismo nombre y forma que «Exportar JSON» del panel heredado (arreglo del paquete público).
      descargar('data_directorio.json', JSON.stringify(visibles.map(aJsonPublico), null, 2), 'application/json');
    } else {
      const filas = visibles.map((r) => [
        r.id, r.institucion, r.tipo, r.canales, r.correo, r.telefono, r.formulario, r.tipocom, r.otro, r.direccion,
        r.ubicacion, r.horario, r['Protocolo de actuación'] ? 'Sí' : 'No'
      ]);
      descargar(nombreArchivo(['canales'], 'csv'), construirCsv(filas, ENCABEZADOS_CSV), 'text/csv;charset=utf-8');
    }
    avisar(`Se exportaron ${visibles.length} registros.`, 'exito');
  };

  return (
    <>
      <section className="seccion">
        <div className="titulo-seccion">
          <h1>Canales por la Integridad</h1>
          <div className="acciones">
            <button type="button" className="boton secundario" onClick={() => exportar('csv')} disabled={!visibles.length}>Exportar CSV</button>
            <button type="button" className="boton secundario" onClick={() => exportar('json')} disabled={!visibles.length}>Exportar JSON</button>
            <button type="button" className="boton primario" onClick={() => abrir(null)}>Nuevo registro</button>
          </div>
        </div>
        <p className="tenue">Los cambios guardados aquí actualizan la base de datos y la página pública de Canales, y quedan registrados en la bitácora.</p>
        {lista && observaciones.length ? (
          <div className="aviso-fijo aviso-info" role="status">
            <p>Auditoría de calidad de datos: {observaciones.length} registro{observaciones.length === 1 ? '' : 's'} con observaciones (canales declarados distintos de los hallados, correos o teléfonos atípicos).</p>
            <button type="button" className="boton pequeno secundario" onClick={() => setVerAuditoria(true)}>Ver detalle</button>
          </div>
        ) : null}
        <div className="filtros">
          <div className="campo">
            <label htmlFor="filtro-canales">Buscar por institución, tipo, contacto o modalidad</label>
            <input id="filtro-canales" type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} maxLength={100} />
          </div>
        </div>
        {error ? <p className="error-formulario" role="alert">{error}</p> : null}
        {!lista ? (error ? null : <p role="status">Cargando…</p>) : (
          <>
            <p className="tenue" role="status">{visibles.length} de {lista.length} registros.</p>
            <div className="tabla-contenedor">
              <table className="tabla">
                <caption className="solo-lectores">Registros de Canales por la Integridad</caption>
                <thead>
                  <tr>
                    <th scope="col">ID</th><th scope="col">Institución</th><th scope="col">Tipo</th><th scope="col">Canales</th>
                    <th scope="col">Contacto</th><th scope="col">Protocolo</th>
                    <th scope="col"><span className="solo-lectores">Acciones</span></th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((r) => (
                    <tr key={r.docId}>
                      <td>#{r.id}</td>
                      <th scope="row">{r.institucion}</th>
                      <td>{r.tipo}</td>
                      <td>{r.canales}</td>
                      <td>
                        {r.correo ? <div>{r.correo}</div> : null}
                        {r.telefono ? <div className="tenue">{r.telefono}</div> : null}
                        {r.formulario ? <div><EnlaceDocumento url={r.formulario} texto="Formulario web" /></div> : null}
                      </td>
                      <td>{r['Protocolo de actuación'] ? 'Sí' : 'No'}</td>
                      <td className="celda-acciones">
                        <button type="button" className="boton pequeno" onClick={() => abrir(r)} aria-label={`Editar ${r.institucion}`}>Editar</button>
                        <button type="button" className="boton pequeno peligro" onClick={() => { void eliminar(r); }} aria-label={`Eliminar ${r.institucion}`}>Eliminar</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <ConfigCanales />

      <Dialogo abierto={verAuditoria} onCerrar={() => setVerAuditoria(false)} tituloId={tituloAuditoria} className="dialogo-ancho">
        <div className="dialogo-cuerpo">
          <h2 id={tituloAuditoria}>Auditoría de calidad de datos</h2>
          <p className="tenue">Revisión automática de consistencia: no cambia ningún dato. «Corregir» abre el registro para revisarlo.</p>
          <ul>
            {observaciones.map((o) => {
              const registro = lista?.find((r) => r.id === o.id) ?? null;
              return (
                <li key={o.id}>
                  <strong>#{o.id} {o.nombre}</strong>
                  <ul>{o.observaciones.map((t) => <li key={t}>{t}</li>)}</ul>
                  {registro ? <button type="button" className="boton pequeno" onClick={() => abrir(registro)}>Corregir #{o.id}</button> : null}
                </li>
              );
            })}
          </ul>
          <div className="acciones">
            <button type="button" className="boton secundario" onClick={() => setVerAuditoria(false)}>Cerrar</button>
          </div>
        </div>
      </Dialogo>

      <Dialogo abierto={dialogo !== null} onCerrar={() => setDialogo(null)} tituloId={tituloId} className="dialogo-ancho">
        {dialogo ? (
          <FormularioCanal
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
    </>
  );
}
