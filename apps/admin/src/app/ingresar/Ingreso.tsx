'use client';
// Ingreso con correo y contraseña, y solicitud de restablecimiento. No hay registro: las cuentas las
// crea un administrador. Los mensajes de error son genéricos (no revelan si el correo existe).
import { HORAS_SESION, MENSAJES_SESION, MINUTOS_INACTIVIDAD } from '@pia/datos/admin';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { ErrorFormulario, Campo } from '@/components/Campo';
import { Icono } from '@/components/Icono';
import { MarcoIngreso } from '@/components/MarcoIngreso';
import { useSesion } from '@/components/Sesion';
import { sesion } from '@/lib/datos';
import { mensajeError } from '@/lib/errores';

/** Contraseña con botón «Mostrar» (aria-pressed; el nombre accesible no cambia). */
function CampoContrasena({ valor, onCambio }: { valor: string; onCambio: (v: string) => void }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="campo">
      <label htmlFor={id}>Contraseña<span className="obligatorio" aria-hidden="true"> *</span></label>
      <div className="campo-contrasena">
        <input id={id} type={visible ? 'text' : 'password'} autoComplete="current-password" value={valor}
          onChange={(e) => onCambio(e.target.value)} required maxLength={128} spellCheck={false} autoCapitalize="none" />
        <button type="button" className="boton-ver" aria-pressed={visible} onClick={() => setVisible((v) => !v)}>
          <Icono nombre={visible ? 'ojoTachado' : 'ojo'} />
          <span aria-hidden="true">{visible ? 'Ocultar' : 'Mostrar'}</span>
          <span className="solo-lectores">Mostrar contraseña</span>
        </button>
      </div>
    </div>
  );
}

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
      setInfo(MENSAJES_SESION.restablecer);
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <MarcoIngreso>
      {motivo && !error ? <p className="aviso-fijo aviso-info" role="status">{motivo}</p> : null}
      {modo === 'ingresar' ? (
        <form onSubmit={(e) => { void ingresar(e); }} noValidate aria-describedby="ingreso-ayuda">
          <h2>Ingresar</h2>
          <ErrorFormulario mensaje={error} />
          <Campo etiqueta="Correo institucional" type="email" autoComplete="username" value={correo} onChange={(e) => setCorreo(e.target.value)} obligatorio maxLength={254} />
          <CampoContrasena valor={contrasena} onCambio={setContrasena} />
          <button type="submit" className="boton primario ancho" disabled={enviando}>
            {enviando ? 'Ingresando…' : 'Ingresar'}
          </button>
          <p id="ingreso-ayuda" className="ayuda">La sesión vale para todas las pestañas de este navegador. Se cierra después de {MINUTOS_INACTIVIDAD} minutos sin actividad y, en cualquier caso, {HORAS_SESION} horas después de ingresar. En un equipo compartido, ciérrela desde «Mi cuenta» al terminar.</p>
          <button type="button" className="enlace" onClick={() => { setModo('restablecer'); setError(''); setInfo(''); }}>¿Olvidó su contraseña?</button>
        </form>
      ) : sesion().correoDisponible() === false ? (
        <section>
          <h2>Restablecer contraseña</h2>
          <p>Este panel no envía correos. Pida a un administrador del panel que genere un enlace para su cuenta («Usuarios», botón «Restablecer contraseña») y se lo entregue: con él define una contraseña nueva.</p>
          <button type="button" className="enlace" onClick={() => setModo('ingresar')}>Volver a ingresar</button>
        </section>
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
    </MarcoIngreso>
  );
}
