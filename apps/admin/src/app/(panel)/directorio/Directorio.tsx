'use client';
// Directorio de Acceso al Ejecutivo: Unidades de Información Pública del Organismo Ejecutivo y sus
// enlaces de solicitud en línea / información de oficio. Cada cambio regenera el paquete público
// `directorio` y queda en la bitácora.
import { useCallback, useId, useState } from 'react';
import {
  coincideBusqueda, construirCsv, nombreArchivoPantalla, type EntradaDirectorio, type RegistroDirectorio, type RegistroDirectorioAdmin
} from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Correo } from '@/components/Correo';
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
  const avisarResultado = useAvisarResultado();
  const confirmar = useConfirmar();
  const tituloId = useId();
  const { valor: lista, error, recargar, fijar } = useCarga<RegistroDirectorioAdmin[]>(useCallback(() => datos().listarDirectorio(), []));
  const [filtro, setFiltro] = useState('');
  const [dialogo, setDialogo] = useState<{ registro: RegistroDirectorioAdmin | null; clave: number } | null>(null);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} });
  const [guardando, setGuardando] = useState(false);

  const abrir = (registro: RegistroDirectorioAdmin | null) => {
    setErrorForm({ mensaje: '', campos: {} });
    setDialogo({ registro, clave: Date.now() });
  };
  useNuevoDesdeUrl(() => abrir(null));

  const guardar = async (entrada: EntradaDirectorio) => {
    if (!dialogo) return;
    setGuardando(true);
    setErrorForm({ mensaje: '', campos: {} });
    const actual = dialogo.registro;
    try {
      const r = actual
        ? await datos().actualizarRegistroDirectorio(actual.id, entrada, actual.version)
        : await datos().crearRegistroDirectorio(entrada);
      avisarResultado(r, actual
        ? `«${r.valor.nombre_institucion}» actualizado (registro N.º ${r.valor.id}).`
        : `«${r.valor.nombre_institucion}» creado (registro N.º ${r.valor.id}).`);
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
        if (esSinCambios(e)) { avisar(SIN_CAMBIOS, 'info'); setDialogo(null); } else setErrorForm({ mensaje: mensajeErrorFormulario(e), campos: camposError(e) });
      }
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (r: RegistroDirectorioAdmin, marcar: () => void) => {
    const ok = await confirmar({
      titulo: `Eliminar «${r.nombre_institucion}» del directorio`,
      mensaje: `¿Eliminar «${r.nombre_institucion}» del directorio, con sus enlaces? Se actualizará el sitio público y quedará en la bitácora. Esta acción no se puede deshacer.`,
      accion: 'Eliminar', peligro: true
    });
    if (!ok) return;
    marcar();
    try {
      const res = await datos().eliminarRegistroDirectorio(r.id, r.version);
      avisarResultado(res, `«${r.nombre_institucion}» eliminado (registro N.º ${r.id}).`);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
    recargar();
  };

  const q = filtro.trim();
  const visibles = (lista ?? []).filter((r) => coincideBusqueda(q, [
    r.id, r.nombre_institucion, r.siglas, r.sector, r.correo, r.telefono, r.direccion, r.horario_atencion, r.sitio_web,
    ...r.enlaces_solicitud, ...r.enlaces_oficio
  ]));

  const exportar = (formato: 'csv' | 'json', todos: boolean) => {
    // Lo que dice el botón: todos los registros o solo los que deja ver la búsqueda.
    const elegidos = todos ? (lista ?? []) : visibles;
    // El nombre dice si el archivo trae solo lo filtrado: «directorio_filtrado_14_<fecha>.csv».
    const extra = elegidos.length < (lista ?? []).length ? ['filtrado', String(elegidos.length)] : [];
    if (formato === 'json') {
      // Misma forma que «Exportar JSON» del panel heredado (arreglo del paquete público); nombre según el menú.
      descargar(nombreArchivoPantalla('directorio', 'json', extra), JSON.stringify(elegidos.map(aJsonPublico), null, 2), 'application/json');
    } else {
      const filas = elegidos.map((r) => [
        r.id, r.nombre_institucion, r.siglas, r.sector, r.correo, r.telefono, r.direccion, r.horario_atencion, r.sitio_web,
        r.solicitud_en_linea ? 'Sí' : 'No', r.informacion_publica_oficio ? 'Sí' : 'No',
        r.enlaces_solicitud.join(' '), r.enlaces_oficio.join(' '), r.ultima_actualizacion
      ]);
      descargar(nombreArchivoPantalla('directorio', 'csv', extra), construirCsv(filas, ENCABEZADOS_CSV), 'text/csv;charset=utf-8');
    }
    avisar(`Se exportaron ${elegidos.length} registros.`, 'exito');
  };

  const columnas: Columna<RegistroDirectorioAdmin>[] = [
    { titulo: 'Institución', celda: (r) => <>{r.nombre_institucion}{r.siglas ? <span className="tenue"> ({r.siglas})</span> : null}<div className="tenue">N.º {r.id}</div></> },
    { titulo: 'Tipo de dependencia', celda: (r) => r.sector },
    { titulo: 'Contacto UIP', clase: 'celda-contacto', celda: (r) => <><div>{r.correo ? <Correo valor={r.correo} /> : <span className="tenue">Sin correo</span>}</div>{r.telefono ? <div className="tenue">{r.telefono}</div> : null}</> },
    {
      titulo: 'Acceso', clase: 'celda-angosta', celda: (r) => (
        <>
          <div>En línea: {!r.solicitud_en_linea ? 'no' : r.enlaces_solicitud.length ? `sí (${r.enlaces_solicitud.length} ${r.enlaces_solicitud.length === 1 ? 'enlace' : 'enlaces'})` : 'sí (sitio web)'}</div>
          <div>De oficio: {r.informacion_publica_oficio ? `sí (${r.enlaces_oficio.length} ${r.enlaces_oficio.length === 1 ? 'enlace' : 'enlaces'})` : 'no'}</div>
        </>
      )
    },
    { titulo: 'Actualización', clase: 'celda-angosta', celda: (r) => r.ultima_actualizacion || '—' }
  ];

  return (
    <section className="seccion">
      <EncabezadoPagina
        titulo="Directorio de Acceso al Ejecutivo"
        descripcion="Unidades de Información Pública del Organismo Ejecutivo. Los cambios actualizan la página pública del Directorio y quedan en la bitácora."
        principal={<button type="button" className="boton primario" onClick={() => abrir(null)}><Icono nombre="mas" /> Nuevo registro</button>}
        masAcciones={<BotonesExportar onExportar={exportar} filtrados={visibles.length} total={lista?.length ?? 0} unidad="registros" />}
      />
      <PanelRegistros principal>
      <div className="filtros">
        <div className="campo">
          <label htmlFor="filtro-directorio">Buscar por nombre, siglas, tipo, contacto o enlace</label>
          <input id="filtro-directorio" type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} maxLength={100} />
        </div>
      </div>
      <Tabla
        titulo="Registros del Directorio de Acceso"
        columnas={columnas}
        filas={lista ? visibles : undefined}
        total={lista?.length}
        clave={(r) => r.docId}
        unidad="registros"
        error={error}
        vacio={{
          mensaje: q ? 'Ningún registro coincide con la búsqueda.' : 'Todavía no hay registros en el directorio.',
          accion: q ? <button type="button" className="boton secundario" onClick={() => setFiltro('')}>Limpiar búsqueda</button>
            : <button type="button" className="boton secundario" onClick={() => abrir(null)}>Crear el primer registro</button>
        }}
        acciones={(r) => (
          <>
            <BotonEditar etiqueta={`Editar ${r.nombre_institucion}`} onClick={() => abrir(r)} />
            <BotonEliminar etiqueta={`Eliminar ${r.nombre_institucion}`} onClick={(marcar) => eliminar(r, marcar)} />
          </>
        )}
      />
      </PanelRegistros>
      <Dialogo abierto={dialogo !== null} onCerrar={() => setDialogo(null)} tituloId={tituloId} className="dialogo-ancho" edicion={dialogo?.registro != null}>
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
