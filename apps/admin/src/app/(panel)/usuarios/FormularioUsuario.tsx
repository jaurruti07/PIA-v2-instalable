'use client';
// Alta y edición de usuarios del panel (solo administración). En el alta se define una contraseña
// inicial que la persona debe cambiar al primer ingreso.
import { useState, type FormEvent } from 'react';
import { ETIQUETAS_ROL, LARGO_MINIMO_CONTRASENA, MODULOS_ASIGNABLES, type Rol, type UsuarioAdmin } from '@pia/datos/admin';
import { Campo, CampoSeleccion, ErrorFormulario } from '@/components/Campo';

export interface ValoresUsuario {
  email: string;
  nombre: string;
  rol: Rol;
  modulos: string[];
  estado: 'active' | 'inactive';
  contrasena: string;
  confirmacion: string;
}

export function valoresDe(u: UsuarioAdmin | null): ValoresUsuario {
  return {
    email: u?.email ?? '', nombre: u?.nombre ?? '', rol: u?.rol ?? 'data_operator', modulos: [...(u?.modulos ?? [])],
    estado: u?.estado ?? 'active', contrasena: '', confirmacion: ''
  };
}

interface Props {
  tituloId: string;
  inicial: ValoresUsuario;
  editando: boolean;
  esPropio: boolean;
  error: string;
  campos: Record<string, string>;
  guardando: boolean;
  onGuardar: (v: ValoresUsuario) => void;
  onCancelar: () => void;
}

export function FormularioUsuario({ tituloId, inicial, editando, esPropio, error, campos, guardando, onGuardar, onCancelar }: Props) {
  const [v, setV] = useState<ValoresUsuario>(inicial);
  const alternar = (m: string, activo: boolean) => setV((x) => ({ ...x, modulos: activo ? [...x.modulos, m] : x.modulos.filter((y) => y !== m) }));
  const enviar = (e: FormEvent) => { e.preventDefault(); onGuardar(v); };

  return (
    <form className="dialogo-cuerpo" onSubmit={enviar} noValidate>
      <h2 id={tituloId}>{editando ? `Editar usuario ${inicial.email}` : 'Nuevo usuario'}</h2>
      <ErrorFormulario mensaje={error} />
      <div className="rejilla">
        <Campo etiqueta="Correo" type="email" value={v.email} onChange={(e) => setV((x) => ({ ...x, email: e.target.value }))} obligatorio error={campos.email}
          readOnly={editando} maxLength={254} autoComplete="off" ayuda={editando ? 'El correo no se puede cambiar.' : undefined} />
        <Campo etiqueta="Nombre o dependencia" value={v.nombre} onChange={(e) => setV((x) => ({ ...x, nombre: e.target.value }))} obligatorio error={campos.nombre} maxLength={200} />
        <CampoSeleccion etiqueta="Rol" value={v.rol} onChange={(e) => setV((x) => ({ ...x, rol: e.target.value === 'admin' ? 'admin' : 'data_operator' }))} error={campos.rol}
          disabled={esPropio} ayuda={esPropio ? 'No puede cambiar su propio rol.' : undefined}>
          {(Object.keys(ETIQUETAS_ROL) as Rol[]).map((r) => <option key={r} value={r}>{ETIQUETAS_ROL[r]}</option>)}
        </CampoSeleccion>
      </div>
      {v.rol === 'data_operator' ? (
        <fieldset className="grupo">
          <legend>Módulos asignados</legend>
          <p className="ayuda">Sin ninguno marcado, el operador puede administrar todos los módulos de datos.</p>
          {campos.modulos ? <p className="error-campo">{campos.modulos}</p> : null}
          <div className="casillas">
            {MODULOS_ASIGNABLES.map((m) => (
              <label key={m.clave} className="casilla">
                <input type="checkbox" checked={v.modulos.includes(m.clave)} onChange={(e) => alternar(m.clave, e.target.checked)} />
                {m.etiqueta}
              </label>
            ))}
          </div>
        </fieldset>
      ) : <p className="ayuda">La administración tiene acceso a todos los módulos.</p>}
      {!editando ? (
        <div className="rejilla">
          <Campo etiqueta="Contraseña inicial" type="password" value={v.contrasena} onChange={(e) => setV((x) => ({ ...x, contrasena: e.target.value }))} obligatorio
            error={campos.contrasena} autoComplete="new-password" maxLength={128}
            ayuda={`Al menos ${LARGO_MINIMO_CONTRASENA} caracteres con letras y números. Entréguela por un canal seguro: el sistema pedirá cambiarla al primer ingreso.`} />
          <Campo etiqueta="Confirmar contraseña" type="password" value={v.confirmacion} onChange={(e) => setV((x) => ({ ...x, confirmacion: e.target.value }))} obligatorio
            error={campos.confirmacion} autoComplete="new-password" maxLength={128} />
        </div>
      ) : null}
      <div className="acciones">
        <button type="button" className="boton secundario" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="boton primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </form>
  );
}
