'use client';
// Tu Gobierno en Números: tableros de rendición de cuentas de las instituciones del Ejecutivo
// (pia_tableros_gobierno). Cada cambio regenera el paquete público `tableros` y queda en la bitácora.
import { useCallback, useId, useState } from 'react';
import { coincideBusqueda, construirCsv, nombreArchivoPantalla, type EntradaTablero, type Tablero, type TableroAdmin } from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo } from '@/components/Dialogo';
import { EnlaceDocumento } from '@/components/EnlaceDocumento';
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
  const avisarResultado = useAvisarResultado();
  const confirmar = useConfirmar();
  const tituloId = useId();
  const { valor: lista, error, recargar, fijar } = useCarga<TableroAdmin[]>(useCallback(() => datos().listarTableros(), []));
  const [filtro, setFiltro] = useState('');
  const [dialogo, setDialogo] = useState<{ registro: TableroAdmin | null; clave: number } | null>(null);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} });
  const [guardando, setGuardando] = useState(false);

  const abrir = (registro: TableroAdmin | null) => {
    setErrorForm({ mensaje: '', campos: {} });
    setDialogo({ registro, clave: Date.now() });
  };
  useNuevoDesdeUrl(() => abrir(null));

  const guardar = async (entrada: EntradaTablero) => {
    if (!dialogo) return;
    setGuardando(true);
    setErrorForm({ mensaje: '', campos: {} });
    const actual = dialogo.registro;
    try {
      const r = actual
        ? await datos().actualizarTablero(actual.id, entrada, actual.version)
        : await datos().crearTablero(entrada);
      avisarResultado(r, actual
        ? `Tablero de «${r.valor.nombre_institucion}» actualizado.`
        : `Tablero de «${r.valor.nombre_institucion}» creado.`);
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
        if (esSinCambios(e)) { avisar(SIN_CAMBIOS, 'info'); setDialogo(null); } else setErrorForm({ mensaje: mensajeErrorFormulario(e), campos: camposError(e) });
      }
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (t: TableroAdmin, marcar: () => void) => {
    const ok = await confirmar({
      titulo: `Eliminar el tablero de «${t.nombre_institucion}»`,
      mensaje: `¿Eliminar el tablero de «${t.nombre_institucion}»? Se actualizará el sitio público y quedará en la bitácora. Esta acción no se puede deshacer.`,
      accion: 'Eliminar', peligro: true
    });
    if (!ok) return;
    marcar();
    try {
      const res = await datos().eliminarTablero(t.id, t.version);
      avisarResultado(res, `Tablero de «${t.nombre_institucion}» eliminado.`);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
    recargar();
  };

  const q = filtro.trim();
  const visibles = (lista ?? []).filter((t) => coincideBusqueda(q, [
    t.id, t.nombre_institucion, t.siglas, t.tipo_dependencia, t.dependencia, t.descripcion, t.estado, t.link_tablero
  ]));

  const exportar = (formato: 'csv' | 'json', todos: boolean) => {
    // Lo que dice el botón: todos los registros o solo los que deja ver la búsqueda.
    const elegidos = todos ? (lista ?? []) : visibles;
    // El nombre dice si el archivo trae solo lo filtrado: «tableros_filtrado_14_<fecha>.csv».
    const extra = elegidos.length < (lista ?? []).length ? ['filtrado', String(elegidos.length)] : [];
    if (formato === 'json') {
      // Mismo nombre y forma que «Exportar JSON» del panel heredado (arreglo del paquete público).
      descargar(nombreArchivoPantalla('tableros', 'json', extra), JSON.stringify(elegidos.map(aJsonPublico), null, 2), 'application/json');
    } else {
      const filas = elegidos.map((t) => [
        t.id, t.nombre_institucion, t.siglas, t.tipo_dependencia, t.dependencia, t.link_tablero, t.descripcion, t.estado, t.fecha_actualizacion
      ]);
      descargar(nombreArchivoPantalla('tableros', 'csv', extra), construirCsv(filas, ENCABEZADOS_CSV), 'text/csv;charset=utf-8');
    }
    avisar(`Se exportaron ${elegidos.length} tableros.`, 'exito');
  };

  const columnas: Columna<TableroAdmin>[] = [
    {
      titulo: 'Institución', celda: (t) => (
        <>
          {t.nombre_institucion}{t.siglas ? <span className="tenue"> ({t.siglas})</span> : null}
          {t.descripcion ? <div className="tenue">{t.descripcion}</div> : null}
          <div className="tenue">N.º {t.id}</div>
        </>
      )
    },
    { titulo: 'Tipo / dependencia', celda: (t) => <><div>{t.tipo_dependencia}</div>{t.dependencia ? <div className="tenue">{t.dependencia}</div> : null}</> },
    { titulo: 'Tablero', celda: (t) => <EnlaceDocumento url={t.link_tablero} texto="Ver tablero" /> },
    { titulo: 'Estado', celda: (t) => <><div>{t.estado}</div><div className="tenue">Act. {t.fecha_actualizacion || '—'}</div></> }
  ];

  return (
    <section className="seccion">
      <EncabezadoPagina
        titulo="Tu Gobierno en Números"
        descripcion="Tableros de rendición de cuentas. Los cambios actualizan la página pública «Tu Gobierno en Números» y quedan en la bitácora."
        principal={<button type="button" className="boton primario" onClick={() => abrir(null)}><Icono nombre="mas" /> Nuevo tablero</button>}
        masAcciones={<BotonesExportar onExportar={exportar} filtrados={visibles.length} total={lista?.length ?? 0} unidad="tableros" />}
      />
      <PanelRegistros principal>
      <div className="filtros">
        <div className="campo">
          <label htmlFor="filtro-tableros">Buscar por institución, siglas, tipo, dependencia, estado o enlace</label>
          <input id="filtro-tableros" type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} maxLength={100} />
        </div>
      </div>
      <Tabla
        titulo="Tableros de rendición de cuentas"
        columnas={columnas}
        filas={lista ? visibles : undefined}
        total={lista?.length}
        clave={(t) => t.docId}
        unidad="tableros"
        error={error}
        vacio={{
          mensaje: q ? 'Ningún tablero coincide con la búsqueda.' : 'Todavía no hay tableros registrados.',
          accion: q ? <button type="button" className="boton secundario" onClick={() => setFiltro('')}>Limpiar búsqueda</button>
            : <button type="button" className="boton secundario" onClick={() => abrir(null)}>Crear el primer tablero</button>
        }}
        acciones={(t) => (
          <>
            <BotonEditar etiqueta={`Editar tablero de ${t.nombre_institucion}`} onClick={() => abrir(t)} />
            <BotonEliminar etiqueta={`Eliminar tablero de ${t.nombre_institucion}`} onClick={(marcar) => eliminar(t, marcar)} />
          </>
        )}
      />
      </PanelRegistros>
      <Dialogo abierto={dialogo !== null} onCerrar={() => setDialogo(null)} tituloId={tituloId} className="dialogo-ancho" edicion={dialogo?.registro != null}>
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
