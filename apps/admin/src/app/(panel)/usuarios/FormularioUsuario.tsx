'use client';
// Alta y edición de usuarios del panel (solo administración): correo (solo al crear), nombre, rol y
// módulos. Con `nuevo`, el alta la hace la función del servidor `crearUsuario` (el registro público
// sigue cerrado; docs/alta-de-usuarios.md). Mismos campos y validación en los dos casos.
import { useId, useState, type FormEvent } from 'react';
import { ETIQUETAS_ROL, MODULOS_ASIGNABLES, type Rol, type UsuarioAdmin } from '@pia/datos/admin';
import { Campo, CampoSeleccion, ErrorFormulario } from '@/components/Campo';
import { PieFormulario } from '@/components/FormularioDialogo';

export interface ValoresUsuario {
  email: string;
  nombre: string;
  rol: Rol;
  modulos: string[];
  /** Operador con todos los módulos (se guarda como lista vacía; hay que elegirlo explícitamente). */
  todos: boolean;
  estado: 'active' | 'inactive';
}

/** Valores de un usuario nuevo: operador(a) de datos sin módulos (hay que elegirlos). */
export function valoresNuevo(): ValoresUsuario {
  return { email: '', nombre: '', rol: 'data_operator', modulos: [], todos: false, estado: 'active' };
}

export function valoresDe(u: UsuarioAdmin): ValoresUsuario {
  return { email: u.email, nombre: u.nombre, rol: u.rol, modulos: [...u.modulos], todos: u.rol === 'data_operator' && u.modulos.length === 0, estado: u.estado };
}

interface Props {
  tituloId: string;
  inicial: ValoresUsuario;
  esPropio: boolean;
  error: string;
  campos: Record<string, string>;
  guardando: boolean;
  /** Alta (correo editable, «Crear usuario») en lugar de edición. */
  nuevo?: boolean;
  onGuardar: (v: ValoresUsuario) => void;
  onCancelar: () => void;
}

export function FormularioUsuario({ tituloId, inicial, esPropio, error, campos, guardando, nuevo = false, onGuardar, onCancelar }: Props) {
  const [v, setV] = useState<ValoresUsuario>(inicial);
  const alternar = (m: string, activo: boolean) => setV((x) => ({ ...x, modulos: activo ? [...x.modulos, m] : x.modulos.filter((y) => y !== m) }));
  const enviar = (e: FormEvent) => { e.preventDefault(); onGuardar(v); };
  const idError = useId();

  return (
    <form className="dialogo-cuerpo" onSubmit={enviar} noValidate>
      <h2 id={tituloId}>{nuevo ? 'Nuevo usuario' : `Editar usuario ${inicial.email}`}</h2>
      <ErrorFormulario mensaje={error} />
      <div className="rejilla">
        {nuevo ? (
          <Campo etiqueta="Correo institucional" type="email" value={v.email} onChange={(e) => setV((x) => ({ ...x, email: e.target.value }))} obligatorio
            error={campos.email} maxLength={254} autoComplete="off" spellCheck={false}
            ayuda="Escríbalo con el teclado (no lo copie de un documento). La persona recibirá ahí un correo para definir su contraseña." />
        ) : (
          <Campo etiqueta="Correo" type="email" value={v.email} readOnly error={campos.email} maxLength={254} autoComplete="off" ayuda="El correo no se puede cambiar." />
        )}
        <Campo etiqueta="Nombre o dependencia" value={v.nombre} onChange={(e) => setV((x) => ({ ...x, nombre: e.target.value }))} obligatorio error={campos.nombre} maxLength={200} />
        <CampoSeleccion etiqueta="Rol" value={v.rol} onChange={(e) => setV((x) => ({ ...x, rol: e.target.value === 'admin' ? 'admin' : 'data_operator' }))} error={campos.rol}
          disabled={esPropio} ayuda={esPropio ? 'No puede cambiar su propio rol.' : undefined}>
          {(Object.keys(ETIQUETAS_ROL) as Rol[]).map((r) => <option key={r} value={r}>{ETIQUETAS_ROL[r]}</option>)}
        </CampoSeleccion>
      </div>
      {v.rol === 'data_operator' ? (
        <fieldset className="grupo">
          <legend>Módulos asignados</legend>
          <div className="opciones-modulos">
            <label className="casilla">
              <input type="radio" name="alcance-modulos" checked={!v.todos} onChange={() => setV((x) => ({ ...x, todos: false }))} />
              Solo los módulos que marque
            </label>
            <label className="casilla">
              <input type="radio" name="alcance-modulos" checked={v.todos} onChange={() => setV((x) => ({ ...x, todos: true }))} />
              Todos los módulos de datos
            </label>
          </div>
          {campos.modulos ? <p className="error-campo" id={idError}>{campos.modulos}</p> : null}
          {v.todos ? (
            <p className="ayuda">Podrá administrar todos los módulos de datos, incluidos los que se agreguen después.</p>
          ) : (
            <div className="casillas">
              {MODULOS_ASIGNABLES.map((m, i) => (
                <label key={m.clave} className="casilla">
                  <input type="checkbox" checked={v.modulos.includes(m.clave)} onChange={(e) => alternar(m.clave, e.target.checked)}
                    aria-invalid={i === 0 && campos.modulos ? true : undefined} aria-describedby={campos.modulos ? idError : undefined} />
                  {m.etiqueta}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      ) : <p className="ayuda">La administración tiene acceso a todos los módulos.</p>}
      <PieFormulario guardando={guardando} onCancelar={onCancelar} {...(nuevo ? { textoGuardar: 'Crear usuario' } : {})} />
    </form>
  );
}
