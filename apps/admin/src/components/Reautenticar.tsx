'use client';
// Reautenticación para acciones sensibles (cuentas del panel, republicar todo, importar textos):
//
//   const reautenticar = useReautenticar();
//   if (!(await reautenticar('Cambiar el rol de Ana'))) return;
//
// Pide la contraseña de la cuenta y resuelve true si es correcta (false si se cancela). Si la
// contraseña se escribió hace menos de 4 minutos (ingreso o reautenticación anterior), resuelve true
// sin preguntar. Las reglas exigen además, para escribir pia_users_roles, que el token tenga
// `auth_time` de hace menos de 5 minutos (firestore.rules, autenticacionReciente()): esta pantalla es
// la comodidad; la barrera está en el servidor.
import { createContext, useCallback, useContext, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ErrorFormulario } from './Campo';
import { Dialogo } from './Dialogo';
import { sesion } from '@/lib/datos';
import { mensajeError } from '@/lib/errores';

/** Ventana en la que no se vuelve a pedir la contraseña (las reglas dan 5 minutos). */
const VIGENCIA_MS = 4 * 60 * 1000;

type Reautenticar = (accion: string) => Promise<boolean>;

const Contexto = createContext<Reautenticar>(() => Promise.resolve(false));

export function useReautenticar(): Reautenticar {
  return useContext(Contexto);
}

export function ProveedorReautenticar({ children }: { children: ReactNode }) {
  const [accion, setAccion] = useState<string | null>(null);
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const tituloId = useId();
  const campoId = useId();

  const reautenticar = useCallback<Reautenticar>(async (a) => {
    const hace = await sesion().autenticadoHace().catch(() => null);
    if (hace !== null && hace < VIGENCIA_MS) return true;
    resolver.current?.(false);
    setContrasena('');
    setError('');
    setAccion(a);
    return new Promise<boolean>((r) => { resolver.current = r; });
  }, []);

  const cerrar = (valor: boolean) => {
    resolver.current?.(valor);
    resolver.current = null;
    setContrasena('');
    setError('');
    setAccion(null);
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setError('');
    try {
      await sesion().reautenticar(contrasena);
      cerrar(true);
    } catch (err) {
      setError(mensajeError(err));
      setContrasena('');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Contexto.Provider value={reautenticar}>
      {children}
      <Dialogo abierto={accion !== null} onCerrar={() => cerrar(false)} tituloId={tituloId} className="dialogo-confirmar dialogo-reautenticar">
        {accion !== null ? (
          <form className="dialogo-cuerpo" onSubmit={(e) => { void enviar(e); }} noValidate>
            <h2 id={tituloId}>Confirme su contraseña</h2>
            <p>Por seguridad, escriba de nuevo su contraseña para continuar con: <strong>{accion}</strong>.</p>
            <ErrorFormulario mensaje={error} />
            <div className="campo">
              <label htmlFor={campoId}>Contraseña</label>
              <input
                id={campoId}
                type="password"
                autoComplete="current-password"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                required
                aria-invalid={error ? true : undefined}
                maxLength={128}
                data-fuera-de-huella=""
              />
            </div>
            <p className="ayuda">No se le volverá a pedir durante los próximos 4 minutos.</p>
            <div className="acciones">
              <button type="button" className="boton secundario" onClick={() => cerrar(false)} disabled={enviando}>Cancelar</button>
              <button type="submit" className="boton primario" disabled={enviando || !contrasena}>{enviando ? 'Verificando…' : 'Continuar'}</button>
            </div>
          </form>
        ) : null}
      </Dialogo>
    </Contexto.Provider>
  );
}
