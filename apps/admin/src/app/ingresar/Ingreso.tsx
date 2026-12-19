'use client';
// Ingreso con correo y contraseña, y solicitud de restablecimiento. No hay registro: las cuentas las
// crea un administrador. Los mensajes de error son genéricos (no revelan si el correo existe).
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { ErrorFormulario, Campo } from '@/components/Campo';
import { useSesion } from '@/components/Sesion';
import { sesion } from '@/lib/datos';
import { mensajeError } from '@/lib/errores';

export function Ingreso() {
  const estado = useSesion();
  const router = useRouter();
  const [modo, setModo] = useState<'ingresar' | 'restablecer'>('ingresar');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (estado.tipo === 'activo') router.replace('/');
  }, [estado.tipo, router]);

  const motivo = estado.tipo === 'anonimo' ? estado.motivo : null;

  const ingresar = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setEnviando(true);
    try {
      await sesion().iniciar(correo, contrasena);
      setContrasena('');
    } catch (err) {
      setError(mensajeError(err));
      setContrasena('');
    } finally {
      setEnviando(false);
    }
  };

  const restablecer = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setEnviando(true);
    try {
      await sesion().restablecer(correo);
      setInfo('Si el correo corresponde a una cuenta del panel, recibirá un enlace para restablecer la contraseña.');
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main id="contenido" className="pagina-ingreso">
      <div className="tarjeta-ingreso">
        <h1>Panel de administración</h1>
        <p className="subtitulo">Portal de Integridad Activa · Comisión Nacional contra la Corrupción</p>
        {motivo && !error ? <p className="aviso-fijo aviso-info" role="status">{motivo}</p> : null}
        {modo === 'ingresar' ? (
          <form onSubmit={(e) => { void ingresar(e); }} noValidate aria-describedby="ingreso-ayuda">
            <h2>Ingresar</h2>
            <ErrorFormulario mensaje={error} />
            <Campo etiqueta="Correo institucional" type="email" autoComplete="username" value={correo} onChange={(e) => setCorreo(e.target.value)} obligatorio maxLength={254} />
            <Campo etiqueta="Contraseña" type="password" autoComplete="current-password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} obligatorio maxLength={128} />
            <button type="submit" className="boton primario ancho" disabled={enviando}>
              {enviando ? 'Ingresando…' : 'Ingresar'}
            </button>
            <p id="ingreso-ayuda" className="ayuda">La sesión dura mientras esta pestaña esté abierta y se cierra tras 30 minutos sin actividad.</p>
            <button type="button" className="enlace" onClick={() => { setModo('restablecer'); setError(''); setInfo(''); }}>¿Olvidó su contraseña?</button>
          </form>
        ) : (
          <form onSubmit={(e) => { void restablecer(e); }} noValidate>
            <h2>Restablecer contraseña</h2>
            <ErrorFormulario mensaje={error} />
            {info ? <p className="aviso-fijo aviso-exito" role="status">{info}</p> : null}
            <Campo etiqueta="Correo institucional" type="email" autoComplete="username" value={correo} onChange={(e) => setCorreo(e.target.value)} obligatorio maxLength={254} />
            <button type="submit" className="boton primario ancho" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar enlace'}</button>
            <button type="button" className="enlace" onClick={() => { setModo('ingresar'); setError(''); setInfo(''); }}>Volver a ingresar</button>
          </form>
        )}
      </div>
    </main>
  );
}
