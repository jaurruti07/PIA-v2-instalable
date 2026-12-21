'use client';
// Canales por la Integridad: canales de denuncia de cada institución, auditoría de calidad de datos
// y configuración de la página pública. Cada cambio regenera el paquete público `canales` y queda en
// la bitácora.
import { useCallback, useId, useState } from 'react';
import {
  coincideBusqueda,
  auditarCanales, construirCsv, nombreArchivoPantalla, type EntradaCanal, type RegistroCanal, type RegistroCanalAdmin
} from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Correo } from '@/components/Correo';
import { Dialogo } from '@/components/Dialogo';
import { EnlaceDocumento } from '@/components/EnlaceDocumento';
import { Icono } from '@/components/Icono';
import { BotonesExportar, EncabezadoPagina, Pastilla } from '@/components/Pagina';
import { PanelRegistros } from '@/components/EspacioModulo';
import { BotonEditar, BotonEliminar, Tabla, type Columna } from '@/components/Tabla';
import { datos } from '@/lib/datos';
import { descargar } from '@/lib/descargar';
import { camposError, esConflicto, mensajeError, mensajeErrorFormulario, SIN_CAMBIOS, esSinCambios } from '@/lib/errores';
import { useAvisarResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';
import { useNuevoDesdeUrl } from '@/lib/useNuevoDesdeUrl';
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
  const avisarResultado = useAvisarResultado();
  const confirmar = useConfirmar();
  const tituloId = useId();
  const tituloAuditoria = useId();
  const { valor: lista, error, recargar, fijar } = useCarga<RegistroCanalAdmin[]>(useCallback(() => datos().listarCanales(), []));
  const [filtro, setFiltro] = useState('');
  const [dialogo, setDialogo] = useState<{ registro: RegistroCanalAdmin | null; clave: number } | null>(null);
  const [verAuditoria, setVerAuditoria] = useState(false);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} });
  const [guardando, setGuardando] = useState(false);
  const observaciones = lista ? auditarCanales(lista) : [];

  const abrir = (registro: RegistroCanalAdmin | null) => {
    setErrorForm({ mensaje: '', campos: {} });
    setVerAuditoria(false);
    setDialogo({ registro, clave: Date.now() });
  };
  useNuevoDesdeUrl(() => abrir(null));

  const guardar = async (entrada: EntradaCanal) => {
    if (!dialogo) return;
    setGuardando(true);
    setErrorForm({ mensaje: '', campos: {} });
    const actual = dialogo.registro;
    try {
      const r = actual ? await datos().actualizarCanal(actual.id, entrada, actual.version) : await datos().crearCanal(entrada);
      avisarResultado(r, `«${r.valor.institucion}» ${actual ? 'actualizado' : 'creado'} (registro N.º ${r.valor.id}).`);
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
        if (esSinCambios(e)) { avisar(SIN_CAMBIOS, 'info'); setDialogo(null); } else setErrorForm({ mensaje: mensajeErrorFormulario(e), campos: camposError(e) });
      }
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (r: RegistroCanalAdmin, marcar: () => void) => {
    const ok = await confirmar({
      titulo: `Eliminar los canales de «${r.institucion}»`,
      mensaje: `¿Eliminar los canales de «${r.institucion}»? Se actualizará el sitio público y quedará en la bitácora. Esta acción no se puede deshacer.`,
      accion: 'Eliminar', peligro: true
    });
    if (!ok) return;
    marcar();
    try {
      const res = await datos().eliminarCanal(r.id, r.version);
      avisarResultado(res, `«${r.institucion}» eliminado (registro N.º ${r.id}).`);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
    recargar();
  };

  const q = filtro.trim();
  const visibles = (lista ?? []).filter((r) => coincideBusqueda(q, [
    r.id, r.institucion, r.tipo, r.correo, r.telefono, r.formulario, r.tipocom, r.otro, r.direccion, r.ubicacion, r.horario
  ]));

  const exportar = (formato: 'csv' | 'json', todos: boolean) => {
    // Lo que dice el botón: todos los registros o solo los que deja ver la búsqueda.
    const elegidos = todos ? (lista ?? []) : visibles;
    // El nombre dice si el archivo trae solo lo filtrado: «canales_filtrado_14_<fecha>.csv».
    const extra = elegidos.length < (lista ?? []).length ? ['filtrado', String(elegidos.length)] : [];
    if (formato === 'json') {
      // Misma forma que «Exportar JSON» del panel heredado (arreglo del paquete público); nombre según el menú.
      descargar(nombreArchivoPantalla('canales', 'json', extra), JSON.stringify(elegidos.map(aJsonPublico), null, 2), 'application/json');
    } else {
      const filas = elegidos.map((r) => [
        r.id, r.institucion, r.tipo, r.canales, r.correo, r.telefono, r.formulario, r.tipocom, r.otro, r.direccion,
        r.ubicacion, r.horario, r['Protocolo de actuación'] ? 'Sí' : 'No'
      ]);
      descargar(nombreArchivoPantalla('canales', 'csv', extra), construirCsv(filas, ENCABEZADOS_CSV), 'text/csv;charset=utf-8');
    }
    avisar(`Se exportaron ${elegidos.length} registros.`, 'exito');
  };

  const columnas: Columna<RegistroCanalAdmin>[] = [
    { titulo: 'Institución', celda: (r) => <>{r.institucion}<div className="tenue">N.º {r.id}</div></> },
    { titulo: 'Tipo', celda: (r) => r.tipo },
    { titulo: 'Canales', clase: 'celda-angosta', celda: (r) => r.canales },
    {
      titulo: 'Contacto', clase: 'celda-contacto', celda: (r) => (
        <>
          {r.correo ? <div><Correo valor={r.correo} /></div> : null}
          {r.telefono ? <div className="tenue">{r.telefono}</div> : null}
          {r.formulario ? <div><EnlaceDocumento url={r.formulario} texto="Formulario web" /></div> : null}
        </>
      )
    },
    { titulo: 'Protocolo', clase: 'celda-angosta', celda: (r) => (r['Protocolo de actuación'] ? <Pastilla tono="verde">Sí</Pastilla> : <Pastilla tono="neutro">No</Pastilla>) }
  ];

  return (
    <>
      <section className="seccion">
        <EncabezadoPagina
          titulo="Canales por la Integridad"
          descripcion="Canales oficiales de denuncia de cada institución. Los cambios actualizan la página pública de Canales y quedan en la bitácora."
          principal={<button type="button" className="boton primario" onClick={() => abrir(null)}><Icono nombre="mas" /> Nuevo registro</button>}
          masAcciones={<BotonesExportar onExportar={exportar} filtrados={visibles.length} total={lista?.length ?? 0} unidad="registros" />}
        />
        <PanelRegistros principal>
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
        <Tabla
          titulo="Registros de Canales por la Integridad"
          columnas={columnas}
          filas={lista ? visibles : undefined}
          total={lista?.length}
          clave={(r) => r.docId}
          unidad="registros"
          error={error}
          vacio={{
            mensaje: q ? 'Ningún registro coincide con la búsqueda.' : 'Todavía no hay canales registrados.',
            accion: q ? <button type="button" className="boton secundario" onClick={() => setFiltro('')}>Limpiar búsqueda</button>
              : <button type="button" className="boton secundario" onClick={() => abrir(null)}>Crear el primer registro</button>
          }}
          acciones={(r) => (
            <>
              <BotonEditar etiqueta={`Editar ${r.institucion}`} onClick={() => abrir(r)} />
              <BotonEliminar etiqueta={`Eliminar ${r.institucion}`} onClick={(marcar) => eliminar(r, marcar)} />
            </>
          )}
        />
        </PanelRegistros>
      </section>

      <PanelRegistros><ConfigCanales /></PanelRegistros>

      <Dialogo abierto={verAuditoria} onCerrar={() => setVerAuditoria(false)} tituloId={tituloAuditoria} className="dialogo-ancho">
        <div className="dialogo-cuerpo">
          <h2 id={tituloAuditoria}>Auditoría de calidad de datos</h2>
          <p className="tenue">Revisión automática de consistencia: no cambia ningún dato. «Corregir» abre el registro para revisarlo.</p>
          <ul>
            {observaciones.map((o) => {
              const registro = lista?.find((r) => r.id === o.id) ?? null;
              return (
                <li key={o.id}>
                  <strong>{o.nombre}</strong> <span className="tenue">(N.º {o.id})</span>
                  <ul>{o.observaciones.map((t) => <li key={t}>{t}</li>)}</ul>
                  {registro ? <button type="button" className="boton pequeno" onClick={() => abrir(registro)}>Corregir «{o.nombre}»</button> : null}
                </li>
              );
            })}
          </ul>
          <div className="acciones">
            <button type="button" className="boton secundario" onClick={() => setVerAuditoria(false)}>Cerrar</button>
          </div>
        </div>
      </Dialogo>

      <Dialogo abierto={dialogo !== null} onCerrar={() => setDialogo(null)} tituloId={tituloId} className="dialogo-ancho" edicion={dialogo?.registro != null}>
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
