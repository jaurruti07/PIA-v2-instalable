'use client';
// Catálogo de instituciones vehiculares (criterios y documentos públicos que muestra el sitio).
import Link from 'next/link';
import { useCallback, useId, useState } from 'react';
import { CRITERIOS_VEHICULARES } from '@pia/datos';
import type { EntradaInstitucion, InstitucionAdmin } from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo } from '@/components/Dialogo';
import { datos } from '@/lib/datos';
import { camposError, esConflicto, mensajeError } from '@/lib/errores';
import { numero } from '@/lib/formato';
import { avisoResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';
import { FormularioInstitucion, entradaInstitucion } from './FormularioInstitucion';

export function Instituciones() {
  const avisar = useAvisos();
  const confirmar = useConfirmar();
  const tituloId = useId();
  const { valor: lista, error, recargar, fijar } = useCarga<InstitucionAdmin[]>(useCallback(() => datos().listarInstituciones(), []));
  const [filtro, setFiltro] = useState('');
  const [dialogo, setDialogo] = useState<{ institucion: InstitucionAdmin | null; clave: number } | null>(null);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} as Record<string, string> });
  const [guardando, setGuardando] = useState(false);

  const abrir = (institucion: InstitucionAdmin | null) => {
    setErrorForm({ mensaje: '', campos: {} });
    setDialogo({ institucion, clave: Date.now() });
  };

  const guardar = async (entrada: EntradaInstitucion) => {
    if (!dialogo) return;
    setGuardando(true);
    setErrorForm({ mensaje: '', campos: {} });
    const actual = dialogo.institucion;
    try {
      const r = actual
        ? await datos().actualizarInstitucion(actual.id, entrada, actual.version)
        : await datos().crearInstitucion(entrada);
      const [texto, tipo] = avisoResultado(r, actual ? `Institución «${r.valor.nombre}» actualizada.` : `Institución «${r.valor.nombre}» creada.`);
      avisar(texto, tipo);
      setDialogo(null);
      recargar();
    } catch (e) {
      if (esConflicto(e) && actual) {
        const todas = await datos().listarInstituciones().catch(() => null);
        const fresca = todas?.find((i) => i.docId === actual.docId) ?? null;
        if (todas) fijar(todas);
        if (!fresca) {
          avisar(mensajeError(e), 'error');
          setDialogo(null);
        } else {
          setDialogo({ institucion: fresca, clave: Date.now() });
          setErrorForm({ mensaje: mensajeError(e), campos: {} });
        }
      } else {
        setErrorForm({ mensaje: mensajeError(e), campos: camposError(e) });
      }
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (i: InstitucionAdmin) => {
    const ok = await confirmar({
      titulo: 'Eliminar institución',
      mensaje: `¿Eliminar «${i.nombre}» del catálogo, con sus criterios y documentos? Solo es posible si no tiene vehículos registrados. Esta acción no se puede deshacer.`,
      accion: 'Eliminar', peligro: true
    });
    if (!ok) return;
    try {
      const r = await datos().eliminarInstitucion(i.id, i.version);
      const [texto, tipo] = avisoResultado(r, `Institución «${i.nombre}» eliminada.`);
      avisar(texto, tipo);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
    recargar();
  };

  const q = filtro.trim().toLowerCase();
  const visibles = (lista ?? []).filter((i) => !q || `${i.nombre} ${i.siglas} ${i.sector}`.toLowerCase().includes(q));

  return (
    <section className="seccion">
      <div className="titulo-seccion">
        <h1>Instituciones vehiculares</h1>
        <div className="acciones">
          <Link href="/vehiculos/" className="boton secundario">Vehículos</Link>
          <button type="button" className="boton primario" onClick={() => abrir(null)}>Nueva institución</button>
        </div>
      </div>
      <div className="filtros">
        <div className="campo">
          <label htmlFor="filtro-instituciones">Filtrar por nombre, siglas o sector</label>
          <input id="filtro-instituciones" type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} maxLength={100} />
        </div>
      </div>
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!lista ? (error ? null : <p role="status">Cargando…</p>) : (
        <>
          <p className="tenue" role="status">{visibles.length} de {lista.length} instituciones.</p>
          <div className="tabla-contenedor">
            <table className="tabla">
              <caption className="solo-lectores">Instituciones vehiculares</caption>
              <thead>
                <tr>
                  <th scope="col">Institución</th><th scope="col">Siglas</th><th scope="col">Sector</th>
                  <th scope="col">Vehículos</th><th scope="col">Criterios que cumple</th><th scope="col">Documentos</th>
                  <th scope="col"><span className="solo-lectores">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((i) => (
                  <tr key={i.docId}>
                    <th scope="row">{i.nombre}</th>
                    <td>{i.siglas || '—'}</td>
                    <td>{i.sector || '—'}</td>
                    <td>{numero(i.totalVehiculos)}</td>
                    <td>{CRITERIOS_VEHICULARES.filter((k) => i.criterios[k]?.cumple).length} de {CRITERIOS_VEHICULARES.length}</td>
                    <td>{i.documentosPublicos.length}</td>
                    <td className="celda-acciones">
                      <button type="button" className="boton pequeno" onClick={() => abrir(i)} aria-label={`Editar ${i.nombre}`}>Editar</button>
                      <button type="button" className="boton pequeno peligro" onClick={() => { void eliminar(i); }} aria-label={`Eliminar ${i.nombre}`}>Eliminar</button>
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
          <FormularioInstitucion
            key={dialogo.clave}
            tituloId={tituloId}
            inicial={entradaInstitucion(dialogo.institucion)}
            editando={dialogo.institucion !== null}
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
