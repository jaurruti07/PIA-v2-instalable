'use client';
// Usuarios del panel (solo administración): alta, edición de rol y módulos, activar/desactivar,
// restablecimiento de contraseña y quitar del panel. No se puede bloquear la propia cuenta.
import { useCallback, useId, useState } from 'react';
import { ETIQUETAS_ROL, MODULOS_ASIGNABLES, type UsuarioAdmin } from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo } from '@/components/Dialogo';
import { useSesion } from '@/components/Sesion';
import { datos } from '@/lib/datos';
import { camposError, esConflicto, mensajeError } from '@/lib/errores';
import { fecha } from '@/lib/formato';
import { avisoResultado } from '@/lib/resultado';
import { useCarga } from '@/lib/useCarga';
import { FormularioUsuario, valoresDe, type ValoresUsuario } from './FormularioUsuario';

const NOMBRE_MODULO = new Map(MODULOS_ASIGNABLES.map((m) => [m.clave as string, m.etiqueta]));

function modulosTexto(u: UsuarioAdmin): string {
  if (u.rol === 'admin' || u.modulos.length === 0) return 'Todos';
  return u.modulos.map((m) => NOMBRE_MODULO.get(m) ?? m).join(', ');
}

export function Usuarios() {
  const sesionActual = useSesion();
  const avisar = useAvisos();
  const confirmar = useConfirmar();
  const tituloId = useId();
  const uidPropio = sesionActual.tipo === 'activo' ? sesionActual.perfil.uid : '';
  const { valor: lista, error, recargar } = useCarga<UsuarioAdmin[]>(useCallback(() => datos().listarUsuarios(), []));
  const [dialogo, setDialogo] = useState<{ usuario: UsuarioAdmin | null; clave: number } | null>(null);
  const [errorForm, setErrorForm] = useState({ mensaje: '', campos: {} as Record<string, string> });
  const [guardando, setGuardando] = useState(false);

  const abrir = (usuario: UsuarioAdmin | null) => {
    setErrorForm({ mensaje: '', campos: {} });
    setDialogo({ usuario, clave: Date.now() });
  };

  const tratarConflicto = async (e: unknown) => {
    avisar(mensajeError(e), 'error');
    recargar();
  };

  const guardar = async (v: ValoresUsuario) => {
    if (!dialogo) return;
    setGuardando(true);
    setErrorForm({ mensaje: '', campos: {} });
    const actual = dialogo.usuario;
    try {
      const r = actual
        ? await datos().actualizarUsuario(actual.uid, { nombre: v.nombre, rol: v.rol, modulos: v.rol === 'admin' ? [] : v.modulos }, actual.version)
        : await datos().crearUsuario({ email: v.email, nombre: v.nombre, rol: v.rol, modulos: v.rol === 'admin' ? [] : v.modulos, contrasena: v.contrasena, confirmacion: v.confirmacion });
      const [texto, tipo] = avisoResultado(r, actual ? `Usuario ${r.valor.email} actualizado.` : `Usuario ${r.valor.email} creado.`, { publico: false });
      avisar(texto, tipo);
      setDialogo(null);
      recargar();
    } catch (e) {
      if (esConflicto(e)) {
        setDialogo(null);
        await tratarConflicto(e);
      } else {
        setErrorForm({ mensaje: mensajeError(e), campos: camposError(e) });
      }
    } finally {
      setGuardando(false);
    }
  };

  const cambiarEstado = async (u: UsuarioAdmin) => {
    const activar = u.estado !== 'active';
    const ok = await confirmar({
      titulo: activar ? 'Activar usuario' : 'Desactivar usuario',
      mensaje: activar
        ? `¿Activar a ${u.email}? Podrá volver a ingresar al panel.`
        : `¿Desactivar a ${u.email}? No podrá leer ni modificar datos (las reglas de Firestore lo rechazan) aunque tenga una sesión abierta.`,
      accion: activar ? 'Activar' : 'Desactivar', peligro: !activar
    });
    if (!ok) return;
    try {
      const r = await datos().actualizarUsuario(u.uid, { estado: activar ? 'active' : 'inactive' }, u.version);
      const [texto, tipo] = avisoResultado(r, `Usuario ${u.email} ${activar ? 'activado' : 'desactivado'}.`, { publico: false });
      avisar(texto, tipo);
      recargar();
    } catch (e) {
      await tratarConflicto(e);
    }
  };

  const restablecer = async (u: UsuarioAdmin) => {
    const ok = await confirmar({ titulo: 'Enviar restablecimiento', mensaje: `¿Enviar a ${u.email} un correo para restablecer su contraseña?`, accion: 'Enviar' });
    if (!ok) return;
    try {
      const r = await datos().enviarRestablecimiento(u.uid);
      const [texto, tipo] = avisoResultado(r, `Correo de restablecimiento enviado a ${u.email}.`, { publico: false });
      avisar(texto, tipo);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    }
  };

  const quitar = async (u: UsuarioAdmin) => {
    const ok = await confirmar({
      titulo: 'Quitar usuario del panel',
      mensaje: `¿Quitar a ${u.email} del panel? Pierde todo acceso. La cuenta de inicio de sesión de Firebase sigue existiendo: para borrarla use la consola de Firebase. Si solo quiere suspenderla, use «Desactivar».`,
      accion: 'Quitar', peligro: true
    });
    if (!ok) return;
    try {
      const r = await datos().eliminarUsuario(u.uid, u.version);
      const [texto, tipo] = avisoResultado(r, `Usuario ${u.email} quitado del panel.`, { publico: false });
      avisar(texto, tipo);
      recargar();
    } catch (e) {
      await tratarConflicto(e);
    }
  };

  return (
    <section className="seccion">
      <div className="titulo-seccion">
        <h1>Usuarios</h1>
        <button type="button" className="boton primario" onClick={() => abrir(null)}>Nuevo usuario</button>
      </div>
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!lista ? (error ? null : <p role="status">Cargando…</p>) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <caption className="solo-lectores">Usuarios del panel</caption>
            <thead>
              <tr>
                <th scope="col">Usuario</th><th scope="col">Rol</th><th scope="col">Módulos</th><th scope="col">Estado</th>
                <th scope="col">Actualizado</th><th scope="col"><span className="solo-lectores">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {lista.map((u) => {
                const propio = u.uid === uidPropio;
                return (
                  <tr key={u.uid}>
                    <th scope="row">
                      {u.nombre || '—'}<br /><span className="tenue">{u.email}</span>{propio ? <span className="etiqueta"> (usted)</span> : null}
                    </th>
                    <td>{ETIQUETAS_ROL[u.rol]} · N.º {u.indiceOperador}</td>
                    <td>{modulosTexto(u)}</td>
                    <td><span className={`estado estado-${u.estado}`}>{u.estado === 'active' ? 'Activo' : 'Inactivo'}</span></td>
                    <td>{fecha(u.actualizado)}</td>
                    <td className="celda-acciones">
                      <button type="button" className="boton pequeno" onClick={() => abrir(u)} aria-label={`Editar ${u.email}`}>Editar</button>
                      <button type="button" className="boton pequeno" onClick={() => { void restablecer(u); }} aria-label={`Enviar restablecimiento a ${u.email}`}>Restablecer contraseña</button>
                      {!propio ? (
                        <>
                          <button type="button" className={`boton pequeno${u.estado === 'active' ? ' peligro' : ''}`} onClick={() => { void cambiarEstado(u); }}
                            aria-label={`${u.estado === 'active' ? 'Desactivar' : 'Activar'} ${u.email}`}>
                            {u.estado === 'active' ? 'Desactivar' : 'Activar'}
                          </button>
                          <button type="button" className="boton pequeno peligro" onClick={() => { void quitar(u); }} aria-label={`Quitar ${u.email}`}>Quitar</button>
                        </>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Dialogo abierto={dialogo !== null} onCerrar={() => setDialogo(null)} tituloId={tituloId} className="dialogo-ancho">
        {dialogo ? (
          <FormularioUsuario
            key={dialogo.clave}
            tituloId={tituloId}
            inicial={valoresDe(dialogo.usuario)}
            editando={dialogo.usuario !== null}
            esPropio={dialogo.usuario?.uid === uidPropio}
            error={errorForm.mensaje}
            campos={errorForm.campos}
            guardando={guardando}
            onGuardar={(v) => { void guardar(v); }}
            onCancelar={() => setDialogo(null)}
          />
        ) : null}
      </Dialogo>
    </section>
  );
}
