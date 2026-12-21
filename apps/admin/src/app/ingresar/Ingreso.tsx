'use client';
// Ingreso con correo y contraseña, y solicitud de restablecimiento. No hay registro: las cuentas las
// crea un administrador. Los mensajes de error son genéricos (no revelan si el correo existe).
// Diseño dividido: panel institucional (navy) a la izquierda y tarjeta del formulario a la derecha;
// una sola columna en pantallas angostas.
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { ErrorFormulario, Campo } from '@/components/Campo';
import { Icono } from '@/components/Icono';
import { useSesion } from '@/components/Sesion';
import { ETIQUETA_ENTORNO, sesion } from '@/lib/datos';
import { mensajeError } from '@/lib/errores';
import { urlSitioPublico } from '@/lib/sitioPublico';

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
  const portal = urlSitioPublico('es');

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
      <div className="ingreso-institucional">
        <img src="/img/L1.webp" alt="Gobierno de la República de Guatemala" width={240} height={96} />
        <img src="/img/logoPIA.webp" alt="PIA, Portal Integridad Activa" width={280} height={56} className="logo-pia" />
        <p className="ingreso-lema">Portal de Integridad Activa · Comisión Nacional contra la Corrupción</p>
        {ETIQUETA_ENTORNO ? <p className="pastilla-entorno">{ETIQUETA_ENTORNO}</p> : null}
      </div>
      <div className="ingreso-formulario">
        <div className="tarjeta-ingreso">
          <h1>Panel de administración</h1>
          <p className="subtitulo">Acceso para el personal que actualiza el portal.</p>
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
              <p id="ingreso-ayuda" className="ayuda">La sesión dura mientras esta pestaña esté abierta, se cierra tras 30 minutos sin actividad y, en cualquier caso, 12 horas después de ingresar.</p>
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
          <p className="aviso-acceso"><Icono nombre="candado" /> Uso exclusivo de personal autorizado. Los ingresos y cierres de sesión quedan registrados.</p>
          {portal ? <p className="volver-portal"><a href={portal}>Volver al portal público</a></p> : null}
        </div>
      </div>
    </main>
  );
}
