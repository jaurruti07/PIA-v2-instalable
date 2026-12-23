'use client';
// Usuarios del panel (solo administración): edición de nombre, rol y módulos, activar/desactivar,
// restablecimiento de contraseña y quitar del panel. No se puede bloquear la propia cuenta.
// Alta: solo desde aquí o con el comando `crear-usuario` del servidor; nadie puede registrarse por su
// cuenta (docs/alta-de-usuarios.md). El enlace para definir la contraseña se muestra una vez: el servidor
// guarda su huella, no el enlace.
// Todo cambio de una cuenta pide antes la contraseña (useReautenticar): el servidor exige que se haya
// escrito hace menos de 5 minutos.
import { useCallback, useId, useState } from 'react';
import { ETIQUETAS_ROL, ErrorDatos, MODULOS_ASIGNABLES, coincideBusqueda, validarUsuarioNuevo, type UsuarioAdmin } from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo } from '@/components/Dialogo';
import { Icono } from '@/components/Icono';
import { useReautenticar } from '@/components/Reautenticar';
import { EncabezadoPagina, Pastilla } from '@/components/Pagina';
import { BotonEditar, BotonEliminar, BotonFila, Tabla, type Columna } from '@/components/Tabla';
import { useSesion } from '@/components/Sesion';
import { datos, sesion } from '@/lib/datos';
import { camposError, esConflicto, mensajeError, mensajeErrorFormulario, SIN_CAMBIOS, esSinCambios } from '@/lib/errores';
import { fecha } from '@/lib/formato';
import { useAvisarResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';
import { EnlaceEntregado, type Entrega } from './EnlaceEntregado';
import { FormularioUsuario, valoresDe, valoresNuevo, type ValoresUsuario } from './FormularioUsuario';

const NOMBRE_MODULO = new Map(MODULOS_ASIGNABLES.map((m) => [m.clave as string, m.etiqueta]));

function modulosTexto(u: UsuarioAdmin): string {
  if (u.rol === 'admin') return 'Todos (administración)';
  if (u.modulos.length === 0) return 'Todos los módulos de datos';
  return u.modulos.map((m) => NOMBRE_MODULO.get(m) ?? m).join(', ');
}

export function Usuarios() {
  const sesionActual = useSesion();
  const avisar = useAvisos();
  const avisarResultado = useAvisarResultado();
  const confirmar = useConfirmar();
  const reautenticar = useReautenticar();
  const tituloId = useId();
  const uidPropio = sesionActual.tipo === 'activo' ? sesionActual.perfil.uid : '';
  const { valor: lista, error, recargar } = useCarga<UsuarioAdmin[]>(useCallback(() => datos().listarUsuarios(), []));
  const [dialogo, setDialogo] = useState<{ usuario: UsuarioAdmin } | null>(null);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} });
  const [guardando, setGuardando] = useState(false);
  const [filtro, setFiltro] = useState('');
  // Alta: formulario abierto, o el resultado (con el enlace de un solo uso, solo en memoria).
  const [alta, setAlta] = useState<'formulario' | Entrega | null>(null);
  const tituloAltaId = useId();

  const abrir = (usuario: UsuarioAdmin) => {
    setErrorForm({ mensaje: '', campos: {} });
    setDialogo({ usuario });
  };

  const tratarConflicto = (e: unknown) => {
    avisar(mensajeError(e), 'error');
    recargar();
  };

  const guardar = async (v: ValoresUsuario) => {
    if (!dialogo) return;
    setGuardando(true);
    setErrorForm({ mensaje: '', campos: {} });
    const actual = dialogo.usuario;
    const todos = v.rol === 'data_operator' && v.todos;
    const yaTeniaTodos = actual.rol === 'data_operator' && actual.modulos.length === 0;
    const cambiaRol = actual.rol !== v.rol;
    const quien = `${v.nombre || actual.email} (${actual.email})`;
    // Todo cambio de rol se confirma diciendo su consecuencia (la de «todos los módulos» va incluida).
    if (cambiaRol) {
      const listados = v.modulos.map((m) => NOMBRE_MODULO.get(m) ?? m).join(', ');
      const alcance = todos
        ? 'TODOS los módulos de datos, incluidos los que se agreguen después'
        : v.modulos.length > 0
          ? `solo estos módulos: ${listados}`
          : 'NINGÚN módulo: no podrá editar nada hasta que se los asigne';
      const ok = await confirmar(v.rol === 'admin'
        ? {
            titulo: 'Dar la administración',
            mensaje: `${quien} pasará a administración: acceso total al panel, incluidos todos los módulos, «Usuarios» (cuentas y roles), la bitácora de auditoría y «Visitas». ¿Continuar?`,
            accion: 'Hacer administrador(a)', peligro: true
          }
        : {
            titulo: 'Quitar la administración',
            mensaje: `${quien} pasará a operador(a) de datos con ${alcance}. Perderá el acceso a «Usuarios», la bitácora de auditoría y «Visitas». ¿Continuar?`,
            accion: v.modulos.length > 0 || todos ? 'Cambiar a operador(a)' : 'Guardar sin módulos'
          });
      if (!ok) {
        setGuardando(false);
        return;
      }
    } else if (todos && !yaTeniaTodos) {
      const ok = await confirmar({
        titulo: 'Dar todos los módulos',
        mensaje: `¿Dar a ${v.nombre || actual.email} (${actual.email}) acceso a TODOS los módulos de datos? Podrá crear, editar y eliminar en todos ellos, incluidos los que se agreguen después.`,
        accion: 'Dar todos los módulos', peligro: true
      });
      if (!ok) {
        setGuardando(false);
        return;
      }
    }
    if (!(await reautenticar(`Guardar los cambios de ${actual.email}`))) {
      setGuardando(false);
      return;
    }
    try {
      const cambios = v.rol === 'admin'
        ? { nombre: v.nombre, rol: v.rol, modulos: [] as string[], todosLosModulos: true }
        : { nombre: v.nombre, rol: v.rol, modulos: todos ? [] : v.modulos, todosLosModulos: todos };
      const r = await datos().actualizarUsuario(actual.uid, cambios, actual.version);
      avisarResultado(r, cambiaRol
        ? `Rol de ${r.valor.email} cambiado a ${ETIQUETAS_ROL[r.valor.rol]}.`
        : `Usuario ${r.valor.email} actualizado.`, { publico: false });
      setDialogo(null);
      recargar();
    } catch (e) {
      if (esConflicto(e)) {
        setDialogo(null);
        tratarConflicto(e);
      } else {
        if (esSinCambios(e)) { avisar(SIN_CAMBIOS, 'info'); setDialogo(null); } else setErrorForm({ mensaje: mensajeErrorFormulario(e), campos: camposError(e) });
      }
    } finally {
      setGuardando(false);
    }
  };

  const abrirAlta = () => {
    setErrorForm({ mensaje: '', campos: {} });
    setAlta('formulario');
  };

  const crear = async (v: ValoresUsuario) => {
    setGuardando(true);
    setErrorForm({ mensaje: '', campos: {} });
    const todos = v.rol === 'data_operator' && v.todos;
    const correo = v.email.trim();
    const entrada = {
      email: v.email, nombre: v.nombre, rol: v.rol,
      modulos: v.rol === 'admin' || todos ? [] : v.modulos, todosLosModulos: v.rol === 'admin' || todos
    };
    // Primero los errores de los campos (las mismas reglas que el servidor): sin confirmar ni pedir la
    // contraseña por algo que no se va a poder crear.
    try {
      validarUsuarioNuevo(entrada);
    } catch (e) {
      setErrorForm({ mensaje: mensajeErrorFormulario(e), campos: camposError(e) });
      setGuardando(false);
      return;
    }
    // Dar la administración o todos los módulos se confirma diciendo su consecuencia, como al editar.
    if (v.rol === 'admin' || todos) {
      const ok = await confirmar(v.rol === 'admin'
        ? {
            titulo: 'Crear una cuenta de administración',
            mensaje: `${correo} tendrá acceso total al panel, incluidos todos los módulos, «Usuarios» (cuentas y roles), la bitácora de auditoría y «Visitas». ¿Continuar?`,
            accion: 'Crear administración', peligro: true
          }
        : {
            titulo: 'Dar todos los módulos',
            mensaje: `${correo} podrá crear, editar y eliminar en TODOS los módulos de datos, incluidos los que se agreguen después. ¿Continuar?`,
            accion: 'Crear con todos los módulos', peligro: true
          });
      if (!ok) {
        setGuardando(false);
        return;
      }
    }
    if (!(await reautenticar(`Crear el usuario ${correo}`))) {
      setGuardando(false);
      return;
    }
    try {
      const r = await datos().crearUsuario(entrada);
      setAlta({ tipo: 'alta', email: r.email, indice: r.indice, enlace: r.enlace, correoEnviado: r.correoEnviado });
      recargar();
    } catch (e) {
      // Sin respuesta (500, conexión cortada) el alta pudo confirmarse: la lista se actualiza para que se vea.
      if (!(e instanceof ErrorDatos && (e.codigo === 'validacion' || e.codigo === 'reautenticar'))) recargar();
      setErrorForm({ mensaje: e instanceof ErrorDatos && e.codigo === 'reautenticar' ? `${e.message} Pulse «Crear usuario» de nuevo.` : mensajeErrorFormulario(e), campos: camposError(e) });
    } finally {
      setGuardando(false);
    }
  };

  const copiarEnlace = async (enlace: string) => {
    try {
      await navigator.clipboard.writeText(enlace);
      avisar('Enlace copiado. Péguelo solo en el mensaje para esa persona.', 'exito');
    } catch {
      avisar('No se pudo copiar: seleccione el enlace y cópielo con el teclado.', 'error');
    }
  };

  const cambiarEstado = async (u: UsuarioAdmin) => {
    const activar = u.estado !== 'active';
    const ok = await confirmar({
      titulo: activar ? 'Activar usuario' : 'Desactivar usuario',
      mensaje: activar
        ? `¿Activar a ${u.email}? Podrá volver a ingresar al panel.`
        : `¿Desactivar a ${u.email}? Se cerrará su sesión si la tiene abierta y no podrá volver a ingresar hasta que la active.`,
      accion: activar ? 'Activar' : 'Desactivar', peligro: !activar
    });
    if (!ok || !(await reautenticar(`${activar ? 'Activar' : 'Desactivar'} a ${u.email}`))) return;
    try {
      const r = await datos().actualizarUsuario(u.uid, { estado: activar ? 'active' : 'inactive' }, u.version);
      avisarResultado(r, `Usuario ${u.email} ${activar ? 'activado' : 'desactivado'}.`, { publico: false });
      recargar();
    } catch (e) {
      tratarConflicto(e);
    }
  };

  const restablecer = async (u: UsuarioAdmin) => {
    const conCorreo = sesion().correoDisponible() !== false;
    const ok = await confirmar({
      titulo: 'Restablecer contraseña',
      mensaje: `Se creará un enlace de un solo uso para que ${u.email} defina una contraseña nueva${conCorreo ? ' y se le enviará por correo' : '; este panel no envía correos, así que usted se lo entregará'}. Su contraseña actual sirve hasta que la cambie. ¿Continuar?`,
      accion: conCorreo ? 'Enviar enlace' : 'Crear enlace'
    });
    if (!ok || !(await reautenticar(`Restablecer la contraseña de ${u.email}`))) return;
    try {
      const { valor } = await datos().enviarRestablecimiento(u.uid);
      setAlta({ tipo: 'restablecer', email: u.email, ...valor });
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
  };

  const quitar = async (u: UsuarioAdmin, marcar: () => void) => {
    const ok = await confirmar({
      titulo: 'Quitar usuario del panel',
      mensaje: `¿Quitar a ${u.email} del panel? Pierde todo acceso y se borran su cuenta de ingreso y sus sesiones; lo que hizo sigue en la bitácora. Si solo quiere suspenderla, use «Desactivar».`,
      accion: 'Quitar', peligro: true
    });
    if (!ok || !(await reautenticar(`Quitar a ${u.email} del panel`))) return;
    marcar();
    try {
      const r = await datos().eliminarUsuario(u.uid, u.version);
      avisarResultado(r, `Usuario ${u.email} quitado del panel.`, { publico: false });
      recargar();
    } catch (e) {
      tratarConflicto(e);
    }
  };

  const q = filtro.trim();
  const visibles = (lista ?? []).filter((u) => coincideBusqueda(q, [
    u.nombre, u.email, ETIQUETAS_ROL[u.rol], modulosTexto(u), u.estado === 'active' ? 'Activo' : 'Inactivo'
  ]));

  const columnas: Columna<UsuarioAdmin>[] = [
    { titulo: 'Usuario', celda: (u) => <>{u.nombre || '—'}<br /><span className="tenue">{u.email}</span>{u.uid === uidPropio ? <span className="etiqueta"> (usted)</span> : null}</> },
    { titulo: 'Rol', celda: (u) => `${ETIQUETAS_ROL[u.rol]} · N.º ${u.indiceOperador}` },
    { titulo: 'Módulos', celda: modulosTexto },
    { titulo: 'Estado', celda: (u) => (u.estado === 'active' ? <Pastilla tono="verde">Activo</Pastilla> : <Pastilla tono="neutro">Inactivo</Pastilla>) },
    { titulo: 'Actualizado', celda: (u) => fecha(u.actualizado) }
  ];

  return (
    <section className="seccion">
      <EncabezadoPagina titulo="Usuarios" descripcion="Cuentas con acceso al panel: rol, módulos asignados y estado."
        principal={<button type="button" className="boton primario" onClick={abrirAlta} data-prueba="nuevo-usuario"><Icono nombre="mas" /> Nuevo usuario</button>} />
      <div className="filtros">
        <div className="campo">
          <label htmlFor="filtro-usuarios">Buscar por nombre, correo, rol, módulo o estado</label>
          <input id="filtro-usuarios" type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} maxLength={100} />
        </div>
      </div>
      <Tabla
        titulo="Usuarios del panel"
        columnas={columnas}
        filas={lista ? visibles : undefined}
        total={lista?.length}
        clave={(u) => u.uid}
        unidad="usuarios"
        error={error}
        vacio={{
          mensaje: q ? 'Ningún usuario coincide con la búsqueda.' : 'No hay usuarios registrados en el panel.',
          accion: q ? <button type="button" className="boton secundario" onClick={() => setFiltro('')}>Limpiar búsqueda</button> : undefined
        }}
        acciones={(u) => {
          const propio = u.uid === uidPropio;
          return (
            <>
              <BotonEditar etiqueta={`Editar ${u.email}`} onClick={() => abrir(u)} />
              <BotonFila icono="candado" texto="Restablecer contraseña" etiqueta={`Restablecer contraseña de ${u.email}`} onClick={() => { void restablecer(u); }} />
              {!propio ? (
                <>
                  <BotonFila icono={u.estado === 'active' ? 'ojoTachado' : 'ojo'} texto={u.estado === 'active' ? 'Desactivar' : 'Activar'} peligro={u.estado === 'active'}
                    etiqueta={`${u.estado === 'active' ? 'Desactivar' : 'Activar'} ${u.email}`} onClick={() => { void cambiarEstado(u); }} />
                  <BotonEliminar texto="Quitar" enCurso="Quitando" etiqueta={`Quitar ${u.email}`} onClick={(marcar) => quitar(u, marcar)} />
                </>
              ) : null}
            </>
          );
        }}
      />
      <Dialogo abierto={dialogo !== null} onCerrar={() => setDialogo(null)} tituloId={tituloId} className="dialogo-ancho" edicion={dialogo !== null}>
        {dialogo ? (
          <FormularioUsuario
            key={dialogo.usuario.uid}
            tituloId={tituloId}
            inicial={valoresDe(dialogo.usuario)}
            esPropio={dialogo.usuario.uid === uidPropio}
            error={errorForm.mensaje}
            campos={errorForm.campos}
            guardando={guardando}
            onGuardar={(v) => { void guardar(v); }}
            onCancelar={() => setDialogo(null)}
          />
        ) : null}
      </Dialogo>
      <Dialogo abierto={alta !== null} onCerrar={() => setAlta(null)} tituloId={tituloAltaId} className="dialogo-ancho" edicion={alta === 'formulario'}>
        {alta === 'formulario' ? (
          <FormularioUsuario
            tituloId={tituloAltaId}
            inicial={valoresNuevo()}
            esPropio={false}
            nuevo
            error={errorForm.mensaje}
            campos={errorForm.campos}
            guardando={guardando}
            onGuardar={(v) => { void crear(v); }}
            onCancelar={() => setAlta(null)}
          />
        ) : alta ? (
          <EnlaceEntregado entrega={alta} tituloId={tituloAltaId} onCopiar={(e) => { void copiarEnlace(e); }} onCerrar={() => setAlta(null)} />
        ) : null}
      </Dialogo>
    </section>
  );
}
