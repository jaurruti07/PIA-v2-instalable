'use client';
// Catálogo de instituciones vehiculares (criterios y documentos públicos que muestra el sitio).
import Link from 'next/link';
import { useCallback, useId, useState } from 'react';
import { CRITERIOS_VEHICULARES } from '@pia/datos';
import { coincideBusqueda, type EntradaInstitucion, type InstitucionAdmin } from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo } from '@/components/Dialogo';
import { Icono } from '@/components/Icono';
import { EncabezadoPagina } from '@/components/Pagina';
import { BotonEditar, BotonEliminar, Tabla, type Columna } from '@/components/Tabla';
import { datos } from '@/lib/datos';
import { camposError, esConflicto, mensajeError, mensajeErrorFormulario, SIN_CAMBIOS, esSinCambios } from '@/lib/errores';
import { numero } from '@/lib/formato';
import { useAvisarResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';
import { FormularioInstitucion, entradaInstitucion } from './FormularioInstitucion';

export function Instituciones() {
  const avisar = useAvisos();
  const avisarResultado = useAvisarResultado();
  const confirmar = useConfirmar();
  const tituloId = useId();
  const { valor: lista, error, recargar, fijar } = useCarga<InstitucionAdmin[]>(useCallback(() => datos().listarInstituciones(), []));
  const [filtro, setFiltro] = useState('');
  const [dialogo, setDialogo] = useState<{ institucion: InstitucionAdmin | null; clave: number } | null>(null);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} });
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
      avisarResultado(r, actual ? `Institución «${r.valor.nombre}» actualizada.` : `Institución «${r.valor.nombre}» creada.`);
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
        if (esSinCambios(e)) { avisar(SIN_CAMBIOS, 'info'); setDialogo(null); } else setErrorForm({ mensaje: mensajeErrorFormulario(e), campos: camposError(e) });
      }
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (i: InstitucionAdmin, marcar: () => void) => {
    const ok = await confirmar({
      titulo: 'Eliminar institución',
      mensaje: `¿Eliminar «${i.nombre}» del catálogo, con sus criterios y documentos? Solo es posible si no tiene vehículos registrados. Esta acción no se puede deshacer.`,
      accion: 'Eliminar', peligro: true
    });
    if (!ok) return;
    marcar();
    try {
      const r = await datos().eliminarInstitucion(i.id, i.version);
      avisarResultado(r, `Institución «${i.nombre}» eliminada.`);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
    recargar();
  };

  const q = filtro.trim();
  const visibles = (lista ?? []).filter((i) => coincideBusqueda(q, [i.nombre, i.siglas, i.sector]));

  const columnas: Columna<InstitucionAdmin>[] = [
    { titulo: 'Institución', celda: (i) => i.nombre },
    { titulo: 'Siglas', celda: (i) => i.siglas || '—' },
    { titulo: 'Sector', celda: (i) => i.sector || '—' },
    { titulo: 'Vehículos', celda: (i) => numero(i.totalVehiculos) },
    { titulo: 'Criterios que cumple', celda: (i) => `${CRITERIOS_VEHICULARES.filter((k) => i.criterios[k]?.cumple).length} de ${CRITERIOS_VEHICULARES.length}` },
    { titulo: 'Documentos', celda: (i) => i.documentosPublicos.length }
  ];

  return (
    <section className="seccion">
      <EncabezadoPagina
        titulo="Instituciones vehiculares"
        descripcion="Catálogo de instituciones con sus criterios de cumplimiento y documentos públicos, que muestra la página de Transparencia Vehicular."
        secundarias={<Link href="/vehiculos/" className="boton secundario"><Icono nombre="vehiculo" /> Vehículos</Link>}
        principal={<button type="button" className="boton primario" onClick={() => abrir(null)}><Icono nombre="mas" /> Nueva institución</button>}
      />
      <div className="filtros">
        <div className="campo">
          <label htmlFor="filtro-instituciones">Filtrar por nombre, siglas o sector</label>
          <input id="filtro-instituciones" type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} maxLength={100} />
        </div>
      </div>
      <Tabla
        titulo="Instituciones vehiculares"
        columnas={columnas}
        filas={lista ? visibles : undefined}
        total={lista?.length}
        clave={(i) => i.docId}
        unidad="instituciones"
        error={error}
        vacio={{
          mensaje: q ? 'Ninguna institución coincide con el filtro.' : 'Todavía no hay instituciones en el catálogo.',
          accion: q ? <button type="button" className="boton secundario" onClick={() => setFiltro('')}>Limpiar filtro</button>
            : <button type="button" className="boton secundario" onClick={() => abrir(null)}>Crear la primera institución</button>
        }}
        acciones={(i) => (
          <>
            <BotonEditar etiqueta={`Editar ${i.nombre}`} onClick={() => abrir(i)} />
            <BotonEliminar etiqueta={`Eliminar ${i.nombre}`} onClick={(marcar) => eliminar(i, marcar)} />
          </>
        )}
      />
      <Dialogo abierto={dialogo !== null} onCerrar={() => setDialogo(null)} tituloId={tituloId} className="dialogo-ancho" edicion={dialogo?.institucion != null}>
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
